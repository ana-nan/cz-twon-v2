import { asset, type Post, type ActivityMeeting, type ActivitySlot } from './town';
import { beijingInputValue, beijingTime } from './townTime';
import { accounts, localAccountId } from './demoAccounts';

export const activityKinds = ['学术科研','文化','生活','运动','社会实践','创新创业','心情驿站','SII共创','院长面对面','其他活动'];
const hour = 3600000;
const day = 24 * hour;
const covers: Record<string,string> = {
  'town-life-01': 'editorial/lake-walk.webp',
  'town-life-05': 'seasonal/birthday-912-rich.png',
  'post-3': 'plaza-island-pool-night.jpg',
  'post-6': 'landmarks/wishing-water.jpg',
  'island-lab': 'editorial/workshop-evening.webp',
  'island-books': 'editorial/reading-desk.webp',
  'island-cycle': 'editorial/lakeside-ride.webp',
};
export const activitySamples: Post[] = [
  {id:'island-lab', title:'从草图到原型 · 创客工坊开放夜', author:'创客互动小组', avatar:'explorer',
    body:'选一件每天都在用的小东西，带着它来工坊。我们会拆开一盏台灯，观察转轴和灯罩，再用纸板、夹子和木条做出第一版样品。材料已备好，欢迎第一次做模型的同学。'},
  {id:'island-books',title:'共读一小时 · 非虚构写作',author:'学习小组', avatar:'kitty',
    body:'从你最近在读的非虚构作品里选一小段，带来分享。前半小时安静阅读，后半小时围桌聊聊作者为什么选了这个细节。每场独立选书，可以参加其中任意一场。'},
  {id:'island-cycle', title:'沿湖骑行 · 春秋绿道初体验',author:'骑行社',avatar:'campus',
    body:'在体育馆门前集合，沿湖骑到水杉林，往返约八公里。全程有领骑和收队同学，请自备自行车、头盔和饮用水。'},
].map(item=>({...item, category:'heart', time:'活动岛', owned:false, replies:0, comments:[]} as Post))
  .concat(sampleApplications());

// Seed the review queue once. Treat subsequent edits and decisions like real submissions.
function sampleApplications():Post[] {
  const today=beijingTime(activityDate(Date.now())+'T00:00');
  function application(id:string, owner:'student'|'teacher'|'manager', title:string, body:string, cover:string,
    days:number, startHour:number, duration:number, settings:Omit<ActivityMeeting,'when'|'owner'>):Post {
    const {realName,avatar}=accounts[owner];
    const start=today+days*day+startHour*hour;
    const slot={start,end:start+duration*hour};
    return {
      id,title,body,author:realName,avatar,authorId:localAccountId(owner),category:'heart',owned:true,
      images:[asset(cover)],time:'活动岛',replies:0,comments:[],
      meeting:{...slot,when:slotLabel(slot),owner,calendar:true,checkin:'button',...settings},
    };
  }
  return [
    application('island-photo-walk','student','校园光影散步 · 拍下日落前的一小时',
      '从湖畔凉亭出发，沿绿道找三种不同的光。手机就能参加，结束时大家各选一张照片，聊聊按下快门的那一刻。',
      'editorial/lake-walk.webp',4,16,1,
      {review:'pending',kind:'文化',where:'湖畔凉亭',capacity:15,waitlist:true}),
    application('island-research-figures','teacher','科研绘图工作坊 · 带一张图来改',
      '带一张准备放进论文或汇报的图。前半场一起看坐标、配色和图例，后半场两人一组，试着让同伴一眼读懂你的发现。',
      'editorial/workshop-evening.webp',6,14,2,
      {review:'pending',kind:'学术科研',where:'教学楼 302',capacity:24,checkin:'qr',feedback:true,
        questions:[{id:'figure',label:'你最想解决哪个绘图问题？',type:'text',required:false}]}),
    application('island-outdoor-cinema','student','草坪放映夜 · 校园短片专场',
      '带一块野餐垫来草坪，看三部同学们拍摄的校园短片。放映后，导演会到场聊聊镜头背后的故事。',
      'plaza-island-clean-night.png',8,19,2,
      {review:'rejected',reason:'请补充雨天备用场地，并在活动简介中注明放映结束后的离场安排。',kind:'文化',where:'图书馆南草坪',capacity:60}),
    application('island-book-swap','student','旧书交换 · 把读完的书传给下一位',
      '带一本愿意交换的书，在扉页夹一张推荐便签。到场后按兴趣选书，也可以坐下来和原来的读者聊几句。',
      'editorial/reading-desk.webp',3,15,2,
      {review:'approved',kind:'生活',where:'图书馆一楼共享区',capacity:20,waitlist:true}),
    application('island-town-tour','manager','新居民见面会 · 沿湖认识校园',
      '我们从活动岛出发，一起走过图书馆、创客工坊和学生基地。最后回到湖边，交换各自喜欢的校园角落。',
      'plaza-island-clean-day.png',-2,14,1,
      {review:'approved',kind:'SII共创',where:'活动岛入口',capacity:30,feedback:true}),
  ];
}

export function activityDate(time: number) {
  return beijingInputValue(time).slice(0,10);
}
export function slotLabel({start,end}: ActivitySlot) {
  const a=beijingInputValue(start), b=beijingInputValue(end);
  const weekday='日一二三四五六'[new Date(start+8*hour).getUTCDay()];
  const date=a.slice(5,10).replace('-','/')+' 周'+weekday;
  if(a.endsWith('T00:00') && end-start===day) return date+' 全天';
  return date+' '+a.slice(11)+'–'+
    (a.slice(0,10)===b.slice(0,10)?'':b.slice(5,10).replace('-','/')+' ')+b.slice(11);
}

// Relative dates keep the built-in tour usable. Never reschedule an actual application.
export function seedActivity(post:Post, now=Date.now()):Post {
  if(post.category!=='heart' || post.owned || !Object.hasOwn(covers,post.id)) return post;
  const midnight=beijingTime(activityDate(now)+'T00:00');
  const slot=(days:number, h:number, minutes:number, duration:number)=>{
    const start=midnight + days*day + h*hour + minutes*60000;
    return {start,end:start+duration*60000};
  };
  const samples:Record<string,ActivitySlot & Omit<ActivityMeeting,'when'>>={
    'town-life-01':{...slot(1,18,20,30),kind:'运动',where:'驿站旁的长椅',capacity:12,waitlist:true,checkin:'button'},
    'town-life-05':{...slot(3,15,0,120),kind:'SII共创',where:'创智龙广场',capacity:30,checkin:'button'},
    'post-3':{...slot(4,18,30,60),kind:'生活',where:'活动岛凉亭',capacity:10,checkin:'qr'},
    'post-6':{...slot(0,0,0,1440),kind:'心情驿站',where:'线上 · 活动岛',signupEnd:midnight+day,checkin:'button',feedback:true},
    'island-lab':{...slot(1,19,0,120),kind:'创新创业',where:'创客工坊 · 101',capacity:20,waitlist:true,checkin:'qr',ticket:true,calendar:true,feedback:true,questions:[{id:'project',label:'你想动手做什么？',type:'text'}]},
    'island-books':{...slot(2,14,0,60),extraSlots:[slot(9,14,0,60)],kind:'学术科研',where:'图书馆 · 二楼阅览室',capacity:16,checkin:'button',internalOnly:true},
    'island-cycle':{...slot(-2,8,0,120),kind:'运动',where:'体育馆南门',checkin:'button',feedback:true},
  };
  const meeting=samples[post.id];
  return {...post,meeting:{...meeting,when:slotLabel(meeting),review:'approved'}};
}

export function activitySlots(meeting?:ActivityMeeting):ActivitySlot[] {
  if(!meeting?.start || !meeting.end) return [];
  return [{start:meeting.start,end:meeting.end},...meeting.extraSlots??[]].sort((a,b)=>a.start-b.start);
}
export function publishedActivity(post:Post) {
  return post.category==='heart' && (!post.meeting?.review || post.meeting.review==='approved');
}
export function ownsActivity(post:Post,person:string) {
  return post.category==='heart' && post.owned && (post.meeting?.owner ?? 'student')===person;
}
export function activityInfo(post:Post, now:number, records:readonly {postId:string;waiting:boolean}[], date='') {
  const m=post.meeting;
  const slots=activitySlots(m);
  const current=slots.find(s=>date && activityDate(s.start)<=date && activityDate(s.end-1)>=date) ??
    slots.find(s=>s.end>now) ?? slots.at(-1);
  const start=current?.start, end=current?.end;
  const phase=!current ? '时间待定' : now>=current.end ? '已结束' : now>=current.start ? '进行中' : '即将开始';
  const total=records.filter(r=>r.postId===post.id && !r.waiting).length;
  const remaining=m?.capacity ? Math.max(0,m.capacity-total) : undefined;
  const deadline=m?.signupEnd ?? m?.start;
  const signup=slots.length && now>=slots[slots.length-1].end ? '已结束'
    : m?.signupStart && now<m.signupStart ? '报名未开始'
    : deadline && now>=deadline ? '报名截止'
    : remaining===0 ? m?.waitlist ? '可候补' : '已满员' : '可报名';
  const cover=post.images?.[0] || asset(covers[post.id] ?? 'plaza-island-pool-day.jpg');
  return { phase, signup, remaining, start, end, total, cover, slots, kind:m?.kind||'其他活动',
    when:current?slotLabel(current):m?.when||'时间待定', where:m?.where||'地点待定' } as const;
}
