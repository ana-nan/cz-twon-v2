import type { TextRun } from './postText';
export type TalkQuestion = { textRuns?:TextRun[]; answerRuns?:TextRun[]; id:string; author:string; text:string; likes:number; liked?:boolean; answer?:string; featured?:boolean };
export type ExpertTalk = { id:string; title:string; guest:string; affiliation:string; start:number; end:number; questions:TalkQuestion[] };
export type TalkBoard = { talks:ExpertTalk[]; host:boolean; guestTalk:string|null; now:number };
export const phaseOf = (talk:ExpertTalk, now:number) => now < talk.start ? 'upcoming' : now < talk.end ? 'live' : 'ended';

export function seedTalks(now:number):ExpertTalk[] {
  const hour = 3600000;
  const start = Math.floor(now/hour)*hour;
  return [
    {id:'first-research', title:'第一次做研究，怎样问出好问题？', guest:'林澈', affiliation:'人机交互研究者', start:start-hour, end:start+5*hour, questions:[
      {id:'research-small', author:'小满', text:'我关注校园无障碍，但题目太大。第一步怎么缩小范围？', likes:12, featured:true, answer:'先选一位使用者、一段路线和一个具体时刻。比如观察同学从食堂到图书馆时，在哪一处需要别人帮忙。把那一处写清楚，就有了可以验证的小问题。'},
      {id:'research-interview', author:'阿柚', text:'访谈时，怎么判断对方说的是实际经历，还是对我设想的附和？', likes:7}
    ]},
    {id:'field-notes', title:'把一次田野观察写成设计笔记', guest:'许知遥', affiliation:'设计研究者', start:start-8*24*hour, end:start-8*24*hour+2*hour, questions:[
      {id:'field-observe', author:'云云', text:'现场来不及记录每个细节，哪些东西值得先记下来？', likes:19, featured:true, answer:'先记你亲眼看到的动作，再另起一行写自己的解释。例如先写“三个人都绕开了这张桌子”，稍后再追问原因。这样复盘时还能分清事实和推测。'},
      {id:'field-return', author:'小蓝子', text:'观察笔记什么时候整理比较好？', likes:11, featured:true, answer:'尽量在当天整理。圈出一条最意外的发现，写下你下次到现场还要确认什么。第二次再去，比一次记得很满更有用。'}
    ]}
  ];
}

export function archiveQuestions(questions:TalkQuestion[]) {
  const answered = questions.filter(q=>q.answer);
  const selected = answered.filter(q=>q.featured);
  return selected.length ? selected : [...answered].sort((a,b)=>b.likes-a.likes).slice(0,3);
}
