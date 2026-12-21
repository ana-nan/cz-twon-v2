import { phaseOf, type ExpertTalk } from './expertTalks';
import { readTextRuns } from './postText';

const key='town-local-talks-v1';
export const isLocalTalk=(id:string)=>id.startsWith('demo-');
export function readLocalTalks():ExpertTalk[] {
  try {
    const rows=JSON.parse(localStorage.getItem(key) || '[]');
    return Array.isArray(rows)?rows.filter(t=>typeof t?.id==='string' && isLocalTalk(t.id) && Array.isArray(t.questions)):[];
  } catch {return [];}
}

// Local rehearsals never send invitations or write to the shared programme.
export function updateLocalTalks(action:Record<string,unknown>,admin:boolean,now:number) {
  const rows=readLocalTalks();
  if(action.type==='createLocal' && admin) {
    const {start,end}=action;
    if(typeof start!=='number'||typeof end!=='number'||!Number.isFinite(start)||!Number.isFinite(end)||end<=start||end<=now)
      throw new Error('请设置有效的互动时段。');
    const value=(key:string)=>{
      const text=String(action[key]??'').trim();
      if(!text) throw new Error('请填写完整的场次信息。');
      return text;
    };
    rows.unshift({id:'demo-'+crypto.randomUUID(),title:value('title'),guest:value('guest'),affiliation:value('affiliation'),
      guestBio:value('guestBio'),summary:value('summary'),questions:[],start,end,
      cover:typeof action.cover==='string'?action.cover:undefined,
      guestAvatar:typeof action.guestAvatar==='string'?action.guestAvatar:undefined});
  } else {
    const talk=rows.find(t=>t.id===action.talk);
    if(!talk)throw new Error('未找到本机场次。');
    if(action.type==='removeLocal' && admin) rows.splice(rows.indexOf(talk),1);
    else {
      if(phaseOf(talk,now)!=='live')throw new Error('本场当前未开放互动。');
      const question=talk.questions.find(q=>q.id===action.question);
      const text=String(action.text??'').trim();
      if(action.type==='ask' && text && !question) {
        talk.questions.unshift({id:String(action.question),author:String(action.author),text,textRuns:readTextRuns(action.textRuns,text),likes:0});
      } else if(action.type==='like' && question) {
        const liked=!!action.on;
        question.likes+=Number(liked)-Number(!!question.liked);
        question.liked=liked;
      } else if(action.type==='answer' && admin && question && !question.answer && text) {
        question.answer=text;
        question.answerRuns=readTextRuns(action.textRuns,text);
      } else if(action.type==='feature' && admin && question?.answer) question.featured=!!action.on;
      else throw new Error('当前身份无法执行此操作。');
    }
  }
  try { localStorage.setItem(key,JSON.stringify(rows)); }
  catch { throw new Error('场次保存失败，请检查浏览器存储空间。'); }
  return rows;
}
