import { phaseOf, seedTalks, type ExpertTalk, type TalkBoard } from './expertTalks';
import { isLocalTalk, readLocalTalks, updateLocalTalks } from './localTalks';
import { demoMode } from './demoAccounts';
import { readTextRuns } from './postText';

// Demo invitations are browser-local. Never send them as server credentials.
type Invite = {code:string; revision?:string; volume?:number; id:string; end:number; sample?:ExpertTalk};
const key='town-demo-invites-v1';
export const isDemoCode=(code:string)=>code.startsWith('DEMO-');
// Never let a browser-only rehearsal stand in for a shared, host-created session.
export const canInviteLocally=(id:string)=>isLocalTalk(id) || (demoMode && (id==='reading-club' || id==='first-prototype'));
function currentInvites():Invite[] {
  try {
    const data=JSON.parse(localStorage.getItem(key) ?? '[]');
    return Array.isArray(data)?data.filter(i=>i?.end>Date.now() && typeof i.id==='string' && canInviteLocally(i.id) && typeof i.code==='string' && isDemoCode(i.code)):[];
  } catch { return []; }
}

export function demoInviteFor(talk:ExpertTalk) {
  return currentInvites().find(i=>i.id===talk.id && i.end===talk.end);
}

export function inviteDemoGuest(talk:ExpertTalk,volume?:number) {
  if (!canInviteLocally(talk.id) || talk.end<=Date.now()) throw new Error('仅可邀请未结束的演示场次。');
  const code='DEMO-'+crypto.randomUUID().slice(0,8).toUpperCase();
  const invite:Invite={code,volume,revision:crypto.randomUUID(),id:talk.id,end:talk.end,sample:isLocalTalk(talk.id)?undefined:{...talk,invitationVersion:undefined}};
  localStorage.setItem(key,JSON.stringify([...currentInvites().filter(i=>i.id!==talk.id),invite]));
  return code;
}

// Resolve free-form input once on entry. Polls and replies stay bound to that
// exact invitation, even when an administrator later resets or removes it.
export function demoEntryCode(input:string) {
  if (!demoMode || !input.trim()) return input;
  const invites=currentInvites();
  const match=invites.find(i=>i.code===input);
  if (match && (match.sample || readLocalTalks().some(t=>t.id===match.id && t.end===match.end))) return match.code;
  const now=Date.now();
  const active=invites.find(i=>i.sample && phaseOf(i.sample,now)==='live');
  if (active) return active.code;
  const sample=seedTalks(now).find(t=>phaseOf(t,now)==='live' && canInviteLocally(t.id));
  if (!sample) throw new Error('暂时没有进行中的示例场次。');
  return inviteDemoGuest(sample);
}

// Show demo replies on matching sample questions without replacing newer live data.
export function withDemoAnswers(talks:ExpertTalk[],localAdmin=false,host=false) {
  const invites=currentInvites();
  return talks.map(t=>{
    if (host && !isLocalTalk(t.id)) return t;
    const invite=invites.find(i=>i.id===t.id && i.end===t.end);
    if (!invite) return t;
    const sample=invite.sample;
    const row=localAdmin?{...t,invitationVersion:invite.revision || 'saved'}:t;
    if (!sample) return row;
    return {...row,questions:t.questions.map(q=>{
      const saved=sample.questions.find(row=>row.id===q.id);
      return !q.answer && saved?.answer ? saved : q;
    })};
  });
}

export function demoGuestBoard(code:string,action?:Record<string,unknown>):TalkBoard {
  const invites=currentInvites();
  const invite=invites.find(i=>i.code===code);
  const invalid=()=>Object.assign(new Error('邀请码无效或场次已结束。'),{status:401});
  if (!invite) throw invalid();
  let talk=invite.sample ?? readLocalTalks().find(t=>t.id===invite.id);
  const now=Date.now();
  if (!talk || talk.end!==invite.end || now>=talk.end) throw invalid();
  if (action) {
    if (action.talk!==talk.id || now<talk.start || !['answer','feature','like'].includes(String(action.type)))
      throw new Error('仅可在受邀场次的互动时段参与问答。');
    if (isLocalTalk(talk.id)) {
      talk=updateLocalTalks(action,true,now).find(t=>t.id===invite.id)!;
    } else {
      const question=talk.questions.find(q=>q.id===action.question);
      if (!question) throw new Error('未找到问题。');
      const text=String(action.text??'').trim();
      if (action.type==='answer' && !question.answer && text && text.length<=1200) {
        question.answer=text;
        question.answerRuns=readTextRuns(action.textRuns,text);
      } else if (action.type==='feature' && question.answer) {
        question.featured=!!action.on;
      } else if (action.type==='like') {
        question.likes+=Number(!!action.on)-Number(!!question.liked);
        question.liked=!!action.on;
      } else throw new Error('当前问题暂时无法操作，请刷新后再试。');
      localStorage.setItem(key,JSON.stringify(invites));
    }
  }
  let guestVolume=invite.volume;
  if (!guestVolume) {
    const editions=[...readLocalTalks(),...seedTalks(now)];
    const index=editions.findIndex(t=>t.id===invite.id);
    if (index!==-1) guestVolume=editions.length-index;
  }
  return {talks:[talk],now,host:false,guestTalk:talk.id,guestVolume};
}
