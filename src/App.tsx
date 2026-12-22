import { BannerManager } from './components/BannerManager';
import { useBanners } from './hooks/useBanners';
import { characterArt } from './data/characterArt';
import { boardOf, editorialBoards } from './data/editorial';
import { visibleBoard, readPerson, type LocalRole, type Person } from './data/communityRoles';
import { demoMode } from './data/demoAccounts';
import { Moderation, useModeration } from './components/Moderation';
import { useAnonymousIdentity } from './hooks/useAnonymousIdentity';
import { avatarSource, usePublicIdentity } from './hooks/usePublicIdentity';
import { HonorCelebration } from './components/HonorCelebration';
import { HonorWall } from './components/HonorWall';
import { useHonors } from './hooks/useHonors';
import { lazy, Suspense, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { flushSync } from 'react-dom';
import { circleTheme } from './data/circleTheme';
import { asset, outfits, getPlace, loadCustomDragon, saveCustomDragon, type Outfit, type Place, type Post } from './data/town';
import { startBgm, stopBgm } from './audio/bgm';
import { useBookmarks } from './hooks/useBookmarks';
import type { TextRun } from './data/postText';
import { usePosts } from './hooks/usePosts';
import { usePostLink } from './hooks/usePostLink';
import { useUnread } from './hooks/useUnread';
import { useWishes } from './hooks/useWishes';
import { PlazaHistory, usePlazaBroadcast } from './hooks/usePlazaBroadcast';
import { ActivityIsland } from './components/ActivityIsland';
import { DailyBriefing, type CirclePosition } from './components/DailyBriefing';
import { DragonPainter } from './components/DragonPainter';
import { GameScene } from './components/GameScene';
import { BulletinBoard } from './components/BulletinBoard';
import { animateOutfitChange } from './components/outfitMotion';
import { PlayerDock } from './components/PlayerDock';
import { Icon } from './components/Icon';
import { Modal } from './components/Modal';
import { PostComposer } from './components/PostComposer';
import { PostDiscussion } from './components/PostDiscussion';
import { SceneSettings } from './components/SceneSettings';
import { TownMap } from './components/TownMap';
import { TownPageCorner } from './components/TownPageCorner';
import { TownCommunityCorner } from './components/TownCommunityCorner';
import { PlaceExperience } from './components/PlaceExperience';

import { ActivitiesProvider, type FeishuAction } from './hooks/useActivities';
import { ownsActivity, publishedActivity } from './data/activity';

const ActivityComposer = lazy(()=>import('./components/ActivityComposer').then(m=>({default:m.ActivityComposer})));
const ActivityDetail = lazy(()=>import('./components/ActivityDetail').then(m=>({default:m.ActivityDetail})));

type Dialog = null | { type:'banners'; id?:string } | { type: 'honors' | 'wardrobe' | 'painter' | 'map' | 'settings' | 'help' | 'board' } | { type: 'compose'; editId?:string; fromBriefing?: boolean } | { type: 'post'; id: string; fromIsland?: boolean } | { type: 'place'; place: Place };
function initialOutfit(): Outfit {
  try {
    const saved = localStorage.getItem('chuangzhi-outfit');
    if (saved === 'custom') return loadCustomDragon() ? 'custom' : 'player';
    if (outfits.some(item => item.id === saved)) return saved as Outfit;
  } catch { /* use the default outfit */ }
  return 'player';
}

const GuestTalkPage = lazy(()=>import('./components/GuestTalkPage').then(m=>({default:m.GuestTalkPage})));
function GuestEntrance({onBack}:{onBack?:()=>void}) {
  return <Suspense fallback={<p role="status">正在打开大咖面对面…</p>}><GuestTalkPage onBack={onBack}/></Suspense>;
}

export default function App() {
  // Invitation links never mount the plaza, feed, or the browser's signed-in demo account.
  return new URLSearchParams(window.location.search).get('guest')==='1' ? <GuestEntrance/> : <TownApp/>;
}

function TownApp() {
  const [birthdayVisible, setBirthdayVisible] = useState(() => { try { return localStorage.getItem('chuangzhi-birthday-visible') !== 'false'; } catch { return true; } });
  const [night, setNight] = useState(() => { try { return localStorage.getItem('chuangzhi-light-mode') === 'night'; } catch { return false; } });
  const [musicOn, setMusicOn] = useState(() => { try { return localStorage.getItem('chuangzhi-music') !== 'false'; } catch { return true; } });
  const [zoom, setZoom] = useState(1);
  const [outfit, setOutfit] = useState<Outfit>(initialOutfit);
  const [customDragon, setCustomDragon] = useState<string | null>(loadCustomDragon);
  const [selected, setSelected] = useState<Place | null>(null);
  const [travel] = useState<{ place: Place; sequence: number } | null>(null);
  const [person,setPerson]=useState(readPerson);
  function switchPerson(next:Person) {
    if(!demoMode || next===person)return;
    try { sessionStorage.setItem('town-demo-person',next); } catch { /* Tab only. */ }
    setPerson(next);
    setRole('resident');
  }
  const [anonymousEnabled,setAnonymousEnabled]=useState(()=>{
    try { return localStorage.getItem('town-wall-anonymous-enabled')==='true'; }
    catch { return false; }
  });
  const [selectedRole,setRole] = useState<LocalRole>('resident');
  function toggleAnonymous() {
    const next=!anonymousEnabled;
    if (!next && selectedRole==='anonymous') setRole('resident');
    setAnonymousEnabled(next);
    try { localStorage.setItem('town-wall-anonymous-enabled',String(next)); }
    catch { notify('无法保存偏好，设置仅在本次打开期间生效。'); }
  }
  const pageTurn = useRef<ViewTransition | null>(null);
  const [communitySession, setCommunitySession] = useState(0);
  const [dialog, setDialog] = useState<Dialog>(null);
  const circlePosition = useRef<CirclePosition | null>(null);
  const [dailyBoard, setDailyBoard] = useState('home');
  const [postFromBriefing, setPostFromBriefing] = useState(false);
  const [message, setMessage] = useState('');
  const [toast, setToast] = useState('');
  const messageTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const notify = (text: string) => { setToast(text); if (toastTimer.current) clearTimeout(toastTimer.current); toastTimer.current = setTimeout(() => setToast(''), 2800); };
  const mod=useModeration(selectedRole,notify,person,anonymousEnabled);
  const {role,guest,canUseAnonymous,canReadVoice,banners:canEditBanners}=mod.access;
  const anonymous = useAnonymousIdentity(canUseAnonymous);
  const publicIdentity = usePublicIdentity(person);
  const resident = publicIdentity.identity;
  const profile = role==='anonymous' ? {name:anonymous.identity.name,avatar:'player' as const,anonymousIdentity:anonymous.identity} : resident;
  const saved = useBookmarks();
  const broadcast = usePlazaBroadcast();
  const { posts:allPosts, submitActivity, reviewActivity, removed, removePost, importSharedPost, createPost, setCuration, replyToPost, voteOnPost, toggleLike, storageError } = usePosts(profile,role,!!mod.blocked,mod.access);
  const posts = useMemo(()=>guest ? [] : allPosts.filter(post=>
    (canReadVoice || boardOf(post)!=='voice') &&
    (post.category!=='heart' || publishedActivity(post) || ownsActivity(post,person) || mod.access.manageActivities)
  ),[allPosts,guest,person,mod.access.manageActivities,canReadVoice]);
  const postLink = usePostLink(allPosts, importSharedPost,removed,guest,canReadVoice);
  const [surface, setSurface] = useState<'community' | 'town'>(postLink.active ? 'community' : 'town');
  const localPond = useWishes(profile,canUseAnonymous);
  const honors = useHonors();
  const banners = useBanners();
  const vote = (id: string, option: number) => { const post = posts.find(item=>item.id===id); if(post?.poll && post.poll.selected===undefined && post.poll.options[option]) {voteOnPost(id,option); honors.record('vote',id);} };
  const { unread, markRead } = useUnread(posts);
  const activePost = dialog?.type === 'post' ? posts.find(post => post.id === dialog.id) : null;
  const composeBoard = dialog?.type==='compose' && dialog.fromBriefing
    ? editorialBoards.find(board=>board.id===visibleBoard(dailyBoard,guest,canReadVoice) && board.id!=='voice' && board.id!=='heart')
    : undefined;
  const manageBanners = (id?:string) => { if (canEditBanners && surface === 'community') setDialog({ type: 'banners', id }); };

  useEffect(() => { try { localStorage.setItem('chuangzhi-light-mode', night ? 'night' : 'day'); } catch { /* Session remains usable. */ } }, [night]);
  useEffect(() => { try { localStorage.setItem('chuangzhi-outfit', outfit); } catch { /* keep the current session usable */ } }, [outfit]);
  useEffect(() => { try { localStorage.setItem('chuangzhi-birthday-visible', String(birthdayVisible)); } catch { /* Keep the switch usable without storage. */ } }, [birthdayVisible]);
  useEffect(() => {
    try { localStorage.setItem('chuangzhi-music', String(musicOn)); } catch { /* Keep the switch usable without storage. */ }
    if (musicOn) startBgm(); else stopBgm();
  }, [musicOn]);
  // Browsers block audio until a gesture; the first tap or keypress anywhere unlocks the loop.
  useEffect(() => {
    if (!musicOn) return;
    const unlock = () => startBgm();
    document.addEventListener('pointerdown', unlock);
    document.addEventListener('keydown', unlock);
    return () => { document.removeEventListener('pointerdown', unlock); document.removeEventListener('keydown', unlock); };
  }, [musicOn]);
  useEffect(() => () => { if (messageTimer.current) clearTimeout(messageTimer.current); if (toastTimer.current) clearTimeout(toastTimer.current); }, []);

  function wearOutfit(next: Outfit, message?: string) {
    setOutfit(next);
    if (message || next !== outfit) notify(message ?? `已换上${outfits.find(item => item.id === next)?.name}`);
  }

  const speak = (text: string) => { broadcast.publish({ author: publicIdentity.identity.name, kind:'message', text }); setMessage(text); if (messageTimer.current) clearTimeout(messageTimer.current); messageTimer.current = setTimeout(() => setMessage(''), 4200); };
  const changeSurface = (next: 'community' | 'town', update: () => void) => {
    if (surface === next || !document.startViewTransition || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      update();
      return;
    }
    pageTurn.current?.skipTransition();
    document.documentElement.dataset.townPageTurn = next;
    const transition = document.startViewTransition(() => flushSync(update));
    pageTurn.current = transition;
    const finish = () => {
      if (pageTurn.current !== transition) return;
      pageTurn.current = null;
      delete document.documentElement.dataset.townPageTurn;
    };
    void transition.finished.then(finish, finish);
  };
  const openCommunity = (board = 'home') => changeSurface('community', () => {
    postLink.clear();
    circlePosition.current = null;
    setDailyBoard(visibleBoard(board,guest,canReadVoice));
    setSurface('community');
    setCommunitySession(value => value + 1);
    setDialog(null);
    if (!guest && (board === 'heart' || board === 'wish')) honors.record('island');
  });
  const enterTown = () => changeSurface('town', () => { postLink.clear(); setDialog(null); setSurface('town'); });
  const visit = (place: Place) => {
    if(guest && place.id!=='notice')return;
    setSelected(place);
    if (place.id === 'wish') openCommunity('wish');
    else openCommunity(place.id === 'heart' ? 'heart' : place.id === 'voice' ? 'voice' : 'home');

    (document.activeElement as HTMLElement)?.blur();
  };
  const read = (post: Post) => { honors.record('read',post.id); markRead([post]); };
  const reply = (id:string, text:string, textRuns?:TextRun[]) => {
    replyToPost(id, text, undefined, textRuns);
    honors.record('reply',id);
  };
  const openPost = (post: Post, fromBriefing = false, fromIsland = false) => { read(post); setPostFromBriefing(fromBriefing); setDialog({ type: 'post', id: post.id, fromIsland }); };
  const previewFeishu = (action:FeishuAction) => {
    if (guest) return;
    if (action==='发起活动' && (mod.blocked || !mod.access.activity)) {
      notify(mod.blocked || '请先在「我的身份」中切换为居民。');
      return;
    }
    notify('将前往飞书'+action+'（仅演示）');
  };
  const closeDialog = () => {
    if (dialog?.type==='post' && postLink.post?.category==='heart' && postLink.post.id===dialog.id) postLink.clear();
    if ((dialog?.type === 'post' && postFromBriefing) || (dialog?.type === 'compose' && dialog.fromBriefing)) setDialog(null);
    else if (dialog?.type === 'painter') setDialog({type:'wardrobe'});
    else if ((dialog?.type === 'post' && dialog.fromIsland) || (dialog?.type === 'compose' && selected?.id === 'heart')) setDialog({ type: 'place', place: getPlace('heart') });
    else setDialog(null);
  };

  const islandDialog=activePost?.category==='heart' || (dialog?.type==='place' && dialog.place.id==='heart');
  const toastMessage=<div className={`toast ${toast ? 'show' : ''}`} role="status">{toast && <><Icon name="sparkle" size={17}/>{toast}</>}</div>;
  if (guest && surface==='community') return <GuestEntrance onBack={enterTown}/>;
  return <ActivitiesProvider person={person} previewFeishu={previewFeishu} removed={removed} onCheckedIn={()=>openCommunity('joined')}>
    <Moderation.Provider value={{...mod,setCuration,remove:(post,comment)=>{
    if(!removePost(post.id,comment?.id))return;
    if(!comment){
      if(saved.bookmarks.includes(post.id))saved.toggle(post.id);
      if(activePost?.id===post.id)closeDialog();
      else if(postLink.post?.id===post.id)postLink.clear();
    }
    notify(comment?'评论已删除':post.category==='heart'?'活动已删除':'已从本机删除');
  }}}><PlazaHistory.Provider value={broadcast.messages}><div className={`town-app immersive-app style-classic ${night ? 'is-night' : 'is-day'}`} data-surface={surface}>
    <header className="app-header" inert={surface === 'community'} style={circleTheme as CSSProperties}>
      <a className="brand" href="#" onClick={event => { event.preventDefault(); closeDialog(); }}><img className="brand-logo" src={asset('ui/chuangzhi-town-logo.png')} alt="创智小镇"/></a>
      <div className="header-tools"><button className="scene-settings-button honor-entry" aria-label="荣誉墙" title="荣誉墙" onClick={()=>setDialog({type:'honors'})}><Icon name="medal" size={22}/></button><button className="scene-settings-button" aria-label="场景设置" title="场景设置" onClick={() => setDialog({ type: 'settings' })}><Icon name="settings" size={22}/></button><button className="header-map-button" aria-label="小镇地图" onClick={() => setDialog({ type: 'map' })}><Icon name="map" size={22}/><span>小镇地图</span></button><button className="icon-button help-button" aria-label="操作说明" onClick={() => setDialog({ type: 'help' })}><Icon name="help" size={20}/></button></div>
    </header>

    <main className="game-world" inert={surface === 'community'} aria-hidden={surface === 'community'}>
      <GameScene canUseAnonymous={canUseAnonymous} guest={guest} zoom={zoom} night={night} outfit={outfit} disabled={surface === 'community' || !!dialog} travel={travel} selected={selected} message={message} birthdayVisible={birthdayVisible} onVisit={visit} onInteract={visit} onBroadcast={event => (event.author!=='我'||!mod.blocked) && broadcast.publish({...event, author:event.author === '我' ? resident.name : event.author}, event.author !== '我')}/>
    </main>
    <PlayerDock outfit={outfit} onWardrobe={() => setDialog({ type: 'wardrobe' })} onMessage={speak}/>
    {surface === 'town' && !dialog && <TownCommunityCorner guest={guest} onEnter={() => openCommunity('home')}/>}

    {dialog?.type === 'honors' && <Modal wide title="荣誉墙" onClose={closeDialog}><HonorWall canUseAnonymous={canUseAnonymous} progress={honors.progress} saveError={honors.saveError}/></Modal>}
    {surface === 'community' && <main className="town-dialog circle-dialog daily-drawer community-page" style={circleTheme as CSSProperties} aria-labelledby="community-title"><div className="dialog-heading"><h2 id="community-title">小镇社区</h2><TownPageCorner night={night} onEnter={enterTown}/></div><div className="daily-sheet-body"><DailyBriefing key={communitySession} identity={{access:mod.access,role, setRole, profile:resident, onSave:publicIdentity.save, onSaveAvatar:publicIdentity.saveAvatar}} manageBanners={manageBanners} position={circlePosition} saved={saved} publicName={profile.name} banners={banners.active} onVote={vote}
      postLink={postLink} onRead={read} onReply={reply} onLike={toggleLike}
      initialBoard={dailyBoard} onCompose={() => {
        setSelected(getPlace(dailyBoard === 'voice' ? 'voice' : 'notice'));
        setDialog({ type: 'compose', fromBriefing:true });
      }} onBoard={board => { setDailyBoard(board); if (board === 'heart' || board === 'wish') honors.record('island'); }} posts={posts} unread={unread} onPost={post => openPost(post, true)} onDismiss={enterTown} onMarkAll={() => markRead(posts)} wishes={localPond} onLaunchWish={id => honors.record('wish', id)}/></div></main>}
    {dialog?.type === 'board' && <Modal circle wide title="小镇消息墙" kicker="LITTLE NOTES, BIG CONNECTIONS" onClose={closeDialog}><BulletinBoard canUseAnonymous={canUseAnonymous} posts={posts} onPost={openPost} onCompose={() => setDialog({ type: 'compose' })}/></Modal>}
    {dialog?.type === 'compose' && <Modal circle wide={selected?.id==='heart'} title={selected?.id === 'heart' ? (dialog.editId?'修改申报':'发起活动') : '发布动态'} onClose={closeDialog}>{guest? <p>当前身份无法在此板块发布。</p> : mod.blocked || (selected?.id==='heart'&&!mod.access.activity) ? <p role="status">{mod.blocked||'发起活动需要公开身份，请在「我的身份」中切换为居民。'}</p> :
      selected?.id==='heart' ? <Suspense fallback={<p>加载申报表…</p>}>
        {dialog.editId && removed.includes(dialog.editId) ? <p role="status">该活动已删除，无法继续修改。</p> : <ActivityComposer key={dialog.editId??'new'} publicName={resident.name}
          initial={dialog.editId?posts.find(post=>post.id===dialog.editId):undefined}
          onCancel={closeDialog} onSubmit={post=>{
            if(submitActivity(post)){
              openCommunity('organized');
              notify('申报已提交，可在「我发起的」查看审核进度。');
            }else return false;
          }}/>}
      </Suspense> : <PostComposer boardName={composeBoard?.name} guest={guest} canUseAnonymous={canUseAnonymous} anonymousMode={role==='anonymous'} publicName={profile.name} publicAvatar={avatarSource(profile)} initialCategory={selected && selected.id !== 'wish' ? selected.id : 'notice'} onSubmit={(title, body, category, noticeType, images, poll, anonymousName, identity, textRuns) => { createPost(title, body, category, noticeType, images, poll, anonymousName, identity, textRuns, composeBoard?.id); honors.record('publish',crypto.randomUUID()); setSelected(getPlace(category)); openCommunity(category === 'voice' ? 'voice' : composeBoard?.id ?? 'home'); notify(category === 'voice' ? '已用匿名身份发出。' : `已分享到「${getPlace(category).name}」`); }}/> }</Modal>}
    {dialog?.type === 'post' && activePost && <Modal circle wide={activePost.category==='heart'} drawer={postFromBriefing && activePost.category!=='heart'} title={activePost.title} kicker={getPlace(activePost.category).name} onClose={closeDialog}>
      {activePost.category==='heart' ? <Suspense fallback={<p>加载活动…</p>}>
        <ActivityDetail key={activePost.id} post={activePost}
          onEdit={()=>{setSelected(getPlace('heart'));setDialog({type:'compose',fromBriefing:true,editId:activePost.id});}}
          onReview={(approved,reason)=>{
            reviewActivity(activePost.id,approved,reason);
            closeDialog();
            notify(approved?'审核通过，活动已发布。':'已退回发起人修改。');
          }}
          onReply={(text,runs)=>reply(activePost.id,text,runs)}
          onVote={option=>vote(activePost.id,option)}/>
        {toastMessage}
      </Suspense> : <PostDiscussion key={activePost.id} bookmarked={saved.bookmarks.includes(activePost.id)} onBookmark={activePost.category === 'notice' || activePost.category === 'voice' ? () => saved.toggle(activePost.id) : undefined} onVote={option=>vote(activePost.id,option)} post={activePost} onReply={(text, textRuns) => reply(activePost.id,text,textRuns)}/>}
    </Modal>}
    {!guest && dialog?.type === 'place' && (dialog.place.id === 'heart'
      ? <Modal circle wide title="活动岛" kicker="广场 · 活动集会" onClose={closeDialog}>
          <ActivityIsland posts={posts} onPost={post => openPost(post, false, true)} onWish={() => openCommunity('wish')}/>
          {toastMessage}
        </Modal>
      : <Modal circle title={dialog.place.name} kicker={dialog.place.subtitle} onClose={closeDialog}>
          <PlaceExperience place={dialog.place} posts={posts} onPost={openPost} onCompose={() => { setSelected(dialog.place); setDialog({ type: 'compose' }); }}/>
        </Modal>)}
    {dialog?.type === 'wardrobe' && <Modal wide title="今天，穿哪一套？" kicker="YOUR LITTLE WARDROBE" onClose={closeDialog}><p className="dialog-intro">每一种样子，都是你。</p><div className="outfit-grid">{outfits.map(item => item.id === 'custom' ? <button key={item.id} className={`outfit-card outfit-card-draw ${outfit === item.id ? 'selected' : ''}`} aria-pressed={outfit === item.id} onClick={() => setDialog({ type: 'painter' })}>{customDragon ? <img src={customDragon} alt=""/> : <span className="draw-slot"><Icon name="plus" size={40}/></span>}<strong>{item.name}</strong><span>{item.description}</span><small>{outfit === item.id ? '✓ 正在穿' : customDragon ? '重新画一只' : '打开画板'}</small></button> : <button key={item.id} className={`outfit-card ${outfit === item.id ? 'selected' : ''}`} aria-pressed={outfit === item.id} onClick={event => {
      if (outfit === item.id) return;
      animateOutfitChange(event.currentTarget.querySelector('img'));
      wearOutfit(item.id);
    }}><img src={characterArt(item.id)} alt=""/><strong>{item.name}</strong><span>{item.description}</span><small>{outfit === item.id ? '✓ 正在穿' : '试试看'}</small></button>)}</div></Modal>}
    {dialog?.type === 'painter' && <Modal title="自己画一只小龙" kicker="DRAW YOUR DRAGON" onClose={closeDialog}><DragonPainter saved={customDragon} onSave={url => { saveCustomDragon(url); setCustomDragon(url); wearOutfit('custom', '你的手绘小龙上线啦'); setDialog(null); }} onWear={() => { wearOutfit('custom', '已换上自己画的小龙'); setDialog(null); }}/></Modal>}
    {dialog?.type === 'map' && <Modal wide title="小镇地图" kicker="CHUANGZHI TOWN · 世界导览" onClose={closeDialog}><TownMap guest={guest} onEnter={() => setDialog(null)}/></Modal>}
    {!guest && dialog?.type === 'banners' && canEditBanners && surface === 'community' && <BannerManager
      initialId={dialog.id} items={banners.items} now={banners.now} ready={banners.ready} error={banners.error}
      update={banners.update} onClose={() => setDialog(null)}/>}
    {dialog?.type === 'settings' && <Modal title="小镇设置" onClose={closeDialog}><SceneSettings anonymousEnabled={anonymousEnabled} onAnonymous={guest || mod.access.canManage ? undefined : toggleAnonymous} boards={mod.boards} setBoards={mod.setBoards} person={person} switchPerson={switchPerson} night={night} onNight={setNight} birthday={birthdayVisible} onBirthday={() => setBirthdayVisible(v => !v)} music={musicOn} onMusic={() => setMusicOn(v => !v)} zoom={zoom} onZoom={setZoom}/></Modal>}
    {dialog?.type === 'help' && <Modal title="在小镇里，慢慢逛" kicker="MAKE YOURSELF AT HOME" onClose={closeDialog}><div className="help-steps"><p><b>01</b><span><strong>走到想去的地方</strong>点击广场地面，或按 WASD / 方向键移动。</span></p><p><b>02</b><span><strong>推开一扇门</strong>点建筑查看动态，靠近后按 E 进入讨论。</span></p><p><b>03</b><span><strong>和小伙伴碰个面</strong>点击小龙，或按空格打开表情轮盘；底部可以聊天和换装。</span></p><p><b>04</b><span><strong>留下你的小故事</strong>{guest?'使用嘉宾邀请码进入「大咖面对面」。':'到创智圈发帖、回复，分享今天的新鲜事。'}</span></p></div></Modal>}
    {(storageError || saved.storageError || localPond.storageError) && <div className="post-storage-warning" role="alert">浏览器存储空间不足，新内容仅在本次打开期间保留。请减少上传图片大小。</div>}
    <HonorCelebration honor={honors.celebration} onDismiss={honors.dismissCelebration} surface={surface + ':' + (dialog?.type ?? 'page')}/>
    {!islandDialog && toastMessage}
  </div></PlazaHistory.Provider></Moderation.Provider></ActivitiesProvider>;
}
