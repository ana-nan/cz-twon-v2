import {createContext, useContext, useEffect, useState, type ReactNode} from 'react';
import type {Person} from '../data/communityRoles';
import {activityInfo, activitySlots, publishedActivity} from '../data/activity';
import type {Post} from '../data/town';

export type Registration = {
  id:string; person:Person; postId:string; name:string; number:string; phone:string;
  answers:Record<string,string>; createdAt:number; waiting:boolean; checkedAt?:number; verifiedAt?:number;
  feedback?:{rating:number;text:string;answers:Record<string,string>};
};
type Action =
  | ({type:'join'} & Pick<Registration,'name'|'number'|'phone'|'answers'|'waiting'>)
  | {type:'cancel'}
  | {type:'verify'}
  | {type:'checkin'; code?:string}
  | {type:'feedback'; feedback:NonNullable<Registration['feedback']>};
type Data = {records:Registration[]; moods:Partial<Record<Person,string>>};
export type FeishuAction = '发起活动'|'报名'|'加入候补'|'取消报名'|'退出候补';
type Account = {person:Person;previewFeishu:(action:FeishuAction)=>void;onCheckedIn?:()=>void};
type Activities = Account & {
  records:Registration[]; joined:string[]; now:number; saveError:boolean;
  mood:string; setMood:(value:string)=>void;
  participate:(post:Post, action:Action)=>string;
};
const Context = createContext<Activities|null>(null);
const key = 'chuangzhi-activity-registrations-v1';

function read():Data {
  const empty:Data = {records:[],moods:{}};
  try {
    const raw = localStorage.getItem(key);
    if (raw!==null) {
      const data = JSON.parse(raw);
      if (!Array.isArray(data?.records)) return empty;
      return {records:data.records.filter((r:Registration)=>r && typeof r.id==='string' &&
        typeof r.postId==='string' && typeof r.name==='string' && typeof r.waiting==='boolean' &&
        Number.isFinite(r.createdAt)), moods:data.moods??{}};
    }
    // The original unscoped demo belonged to the default student, not every account.
    const old = JSON.parse(localStorage.getItem('chuangzhi-activities') ?? '{}');
    if (typeof old?.mood==='string') empty.moods.student=old.mood;
    if (Array.isArray(old?.joined)) for (const postId of new Set(old.joined)) {
      if (typeof postId==='string' && postId) empty.records.push({
        id:'legacy-'+postId, person:'student', postId, name:'原报名用户',number:'',phone:'',
        answers:{},createdAt:0,waiting:false,
      });
    }
  } catch { /* Keep the demo usable when local storage is unavailable. */ }
  return empty;
}

export function checkinWindow(post:Post,now:number) {
  const m=post.meeting;
  const slots=activitySlots(m);
  if (!slots.length || !m?.start || !m.end) return;
  // Repeat the configured offset for each session. One check-in covers the activity.
  const startOffset=m.checkinStart==null ? -30*60_000 : m.checkinStart-m.start;
  const endOffset=m.checkinEnd==null ? 15*60_000 : m.checkinEnd-m.end;
  const windows=slots.map(slot=>({
    start:slot.start+startOffset,
    end:slot.end+endOffset,
  }));
  return windows.find(slot=>slot.end>now) ?? windows.at(-1);
}

export function canCancel(post:Post, record:Registration, now:number) {
  const first=activitySlots(post.meeting)[0];
  return !record.verifiedAt && !record.checkedAt && (!first || now<first.start);
}

export function ActivitiesProvider({person,previewFeishu,onCheckedIn,children,removed=[]}: Account & {children:ReactNode;removed?:string[]}) {
  const [data,setData]=useState(read);
  const [saveError,setSaveError]=useState(false);
  const [now,setNow]=useState(Date.now);
  useEffect(()=>{
    let timer:number;
    function refresh() {
      window.clearTimeout(timer);
      const time=Date.now();
      setNow(time);
      timer=window.setTimeout(refresh,60000-time%60000);
    }
    function sync(event:StorageEvent) {
      if (event.key===key || event.key===null) {
        setData(read());
        setSaveError(false);
      }
    }
    refresh();
    window.addEventListener('focus',refresh);
    document.addEventListener('visibilitychange',refresh);
    window.addEventListener('storage',sync);
    return ()=>{
      window.clearTimeout(timer);
      window.removeEventListener('focus',refresh);
      document.removeEventListener('visibilitychange',refresh);
      window.removeEventListener('storage',sync);
    };
  },[]);

  function save(next:Data) {
    setData(next);
    try {localStorage.setItem(key,JSON.stringify(next));setSaveError(false);}
    catch {setSaveError(true);}
  }
  // Registrations also contain tickets, questionnaire answers and check-in records.
  useEffect(()=>{
    if (!data.records.some(r=>removed.includes(r.postId))) return;
    const latest=saveError?data:read();
    const records=latest.records.filter(r=>!removed.includes(r.postId));
    save({...latest,records});
  },[removed,data,saveError]);
  function setMood(value:string) {
    if (person==='guest') return;
    const latest=saveError?data:read();
    save({...latest,moods:{...latest.moods,[person]:value}});
  }
  function participate(post:Post,action:Action) {
    if (person==='guest'||removed.includes(post.id)||!publishedActivity(post)) return '当前无法参加此活动。';
    const latest=saveError?data:read();
    const {records}=latest;
    const current=records.find(r=>r.postId===post.id && r.person===person);
    const time=Date.now();
    setNow(time);
    const info=activityInfo(post,time,records);
    let next:Registration[];
    if (action.type==='join') {
      if (current) return '你已经提交过报名。';
      if (info.signup!=='可报名' && info.signup!=='可候补') return '当前状态为「'+info.signup+'」。';
      const {name,number,phone,answers,waiting}=action;
      if (waiting!==(info.signup==='可候补')) return '名额刚刚发生变化，请重新确认。';
      next=[...records,{id:crypto.randomUUID(),postId:post.id,person,name,number,phone,answers,waiting,createdAt:time}];
    } else if (!current) return '未找到你的报名记录。';
    else if (action.type==='cancel') {
      if (!canCancel(post,current,time)) return '活动已开始或已签到，无法取消。';
      next=records.filter(r=>r.id!==current.id);
      if (!current.waiting) {
        const first=next.filter(r=>r.postId===post.id && r.waiting).sort((a,b)=>a.createdAt-b.createdAt)[0];
        if (first) next=next.map(r=>r===first?{...r,waiting:false}:r);
      }
    } else if (current.waiting) return '候补成功后才能参与。';
    else if (action.type==='verify') {
      if (!post.meeting?.ticket || current.verifiedAt) return '这张电子票无法重复核验。';
      const slot=checkinWindow(post,time);
      if (!slot || time<slot.start || time>=slot.end) return '当前不在验票时间内。';
      next=records.map(r=>r===current?{...r,verifiedAt:time}:r);
    } else if (action.type==='checkin') {
      const slot=checkinWindow(post,time);
      if (!slot || time<slot.start || time>=slot.end) return '当前不在签到时间内。';
      if (current.checkedAt) return '你已经签到。';
      if (post.meeting?.checkin==='other'&&!action.code) return '请按发起人说明签到。';
      if ((post.meeting?.checkin==='qr'||action.code!==undefined)&&action.code!==post.id) return '活动 ID 不匹配，请核对后再试。';
      next=records.map(r=>r===current?{...r,checkedAt:time}:r);
    } else {
      if (!current.checkedAt || current.feedback || !post.meeting?.feedback || info.phase!=='已结束') return '当前无法提交反馈。';
      next=records.map(r=>r===current?{...r,feedback:action.feedback}:r);
    }
    save({...latest,records:next});
    return '';
  }

  const joined=data.records.filter(r=>r.person===person).map(r=>r.postId);
  return <Context.Provider value={{person,previewFeishu,onCheckedIn,records:data.records,joined,now,saveError,
    mood:data.moods[person]??'',setMood,participate}}>{children}</Context.Provider>;
}

export function useActivities() {
  const activities=useContext(Context);
  if (!activities) throw new Error('useActivities requires an ActivitiesProvider');
  return activities;
}
