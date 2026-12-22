import { earlierEditions, scheduledEditions } from './expertEditions';
import type { TextRun } from './postText';
export type TalkQuestion = { textRuns?:TextRun[]; answerRuns?:TextRun[]; id:string; author:string; text:string; likes:number; liked?:boolean; answer?:string; featured?:boolean };
export type ExpertTalk = { id:string; invitationVersion?:string; title:string; guest:string; affiliation:string; guestBio?:string; summary?:string; cover?:string; guestAvatar?:string; start:number; end:number; questions:TalkQuestion[] };
export type TalkBoard = { talks:ExpertTalk[]; host:boolean; guestTalk:string|null; guestVolume?:number; now:number };
export const phaseLabels = { live:'进行中', upcoming:'未开始', ended:'已结束' };
export const phaseOf = (talk:ExpertTalk, now:number) => now < talk.start ? 'upcoming' : now < talk.end ? 'live' : 'ended';

export function seedTalks(now:number, saved?:ExpertTalk[]):ExpertTalk[] {
  const hour = 3600000;
  const start = Math.floor(now/hour)*hour;
  const originals:ExpertTalk[] = [
    {id:'first-research', title:'第一次做研究，怎样问出好问题？', guest:'林澈', affiliation:'人机交互研究者', start:start-24*hour, end:start-22*hour,
      guestBio:'林澈研究人们怎样使用校园里的公共设施，尤其关心行动不便的同学在陌生环境里怎样找路。他常邀请同学带路，自己跟着从食堂走到图书馆。地图上相隔几步的两扇门，坐轮椅过去有时却要沿着花坛绕上半圈。这样的差别，是他和学生讨论研究选题时最常用的例子。',
      summary:'第一次做研究，选了“校园无障碍”，接下来该去哪里看，找谁聊？林澈用一段从食堂到图书馆的路线，示范怎样把大题目缩小到一个人、一个路口和一次求助。再对照两段访谈记录，听一听，同样聊到那个路口，怎样追问能让对方想起上一次在那里遇到的具体困难。',
      questions:[
      {id:'research-small', author:'小满', text:'我关注校园无障碍，但题目太大。第一步怎么缩小范围？', likes:12, featured:true, answer:'先选一位使用者、一段路线和一个具体时刻。比如观察同学从食堂到图书馆时，在哪一处需要别人帮忙。把那一处写清楚，就有了可以验证的小问题。'},
      {id:'research-interview', author:'阿柚', text:'访谈时，怎么判断对方说的是实际经历，还是对我设想的附和？', likes:7}
    ]},
    {id:'field-notes', title:'把一次田野观察写成设计笔记', guest:'许知遥', affiliation:'设计研究者', start:start-8*24*hour, end:start-8*24*hour+2*hour,
      guestBio:'许知遥做公共空间设计研究，常带一本方格本去食堂、车站和广场。翻开她的本子，左页画着桌椅、台阶和人走过的路线，右页记着时间和几句简短的对话。她喜欢隔几天回到同一个位置，换个时段坐一会儿，用另一种颜色的笔补上头一回漏看的细节，或是前后两次的差别。',
      summary:'午休时，连续三个人绕开了同一张空桌。要把这一幕写进设计笔记，你会先画桌子的位置，还是先记下他们手里拿着什么？许知遥摊开当天的速写和整理后的两页笔记，演示怎样把亲眼所见与自己的猜测分开写，再从草图上没画清楚的地方找出下一次走访要核实的问题。',
      questions:[
      {id:'field-observe', author:'云云', text:'现场来不及记录每个细节，哪些东西值得先记下来？', likes:19, featured:true, answer:'先记你亲眼看到的动作，再另起一行写自己的解释。例如先写“三个人都绕开了这张桌子”，稍后再追问原因。这样复盘时还能分清事实和推测。'},
      {id:'field-return', author:'小蓝子', text:'观察笔记什么时候整理比较好？', likes:11, featured:true, answer:'尽量在当天整理。圈出一条最意外的发现，写下你下次到现场还要确认什么。第二次再去，比一次记得很满更有用。'}
    ]}
  ];
  // Extend only archives containing the original demo. Never replace a saved
  // talk (including its invitations, featured answers or votes).
  const talks = saved ?? originals;
  const anchor = talks.find(t => t.id==='field-notes');
  if (!anchor) return talks;
  const archive = earlierEditions(anchor.start);
  const schedule = scheduledEditions(start);
  const builtins = new Map([...originals,...archive,...schedule].map(t => [t.id, t]));
  const demoOnly = talks.every(t=>builtins.has(t.id));
  const restored = talks.map(t => {
    const demo = builtins.get(t.id);
    if (!demo) return t;
    const restoredTalk = {guestBio:demo.guestBio, summary:demo.summary, ...t};
    // Refresh only the two demo slots. Never renew a previous guest credential.
    if (demoOnly && schedule.some(slot=>slot.id===t.id) &&
        phaseOf(t,now)!==phaseOf(demo,now)) {
      return {...restoredTalk,start:demo.start,end:demo.end,invitation:undefined};
    }
    return restoredTalk;
  });
  const missing = (t:ExpertTalk) => !talks.some(old => old.id===t.id);
  // Add current examples only to a demo board, never to a host's programme.
  const examples = demoOnly ? schedule.filter(missing) : [];
  return [...examples, ...restored, ...archive.filter(missing)];
}

export function archiveQuestions(questions:TalkQuestion[]) {
  const answered = questions.filter(q=>q.answer);
  const selected = answered.filter(q=>q.featured);
  return selected.length ? selected : [...answered].sort((a,b)=>b.likes-a.likes).slice(0,3);
}
