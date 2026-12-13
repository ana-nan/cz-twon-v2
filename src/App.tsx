import { BannerManager } from './components/BannerManager';
import { useBanners } from './hooks/useBanners';
import { isHttps, type Banner } from './data/banners';
import { characterArt } from './data/characterArt';
import type { LocalRole } from './data/communityRoles';
import { Moderation, useModeration } from './components/Moderation';
import { useAnonymousIdentity } from './hooks/useAnonymousIdentity';
import { usePublicIdentity } from './hooks/usePublicIdentity';
import { HonorCelebration } from './components/HonorCelebration';
import { HonorWall } from './components/HonorWall';
import { useHonors } from './hooks/useHonors';
import { useEffect, useRef, useState, type CSSProperties } from 'react';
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

type Dialog = null | { type: 'banners' | 'honors' | 'wardrobe' | 'painter' | 'map' | 'settings' | 'help' | 'board' } | { type: 'compose'; fromBriefing?: boolean } | { type: 'post'; id: string; fromIsland?: boolean } | { type: 'place'; place: Place };
function initialOutfit(): Outfit {
  try {
    const saved = localStorage.getItem('chuangzhi-outfit');
    if (saved === 'custom') return loadCustomDragon() ? 'custom' : 'player';
    if (outfits.some(item => item.id === saved)) return saved as Outfit;
  } catch { /* use the default outfit */ }
  return 'player';
}

export default function App() {
  const [birthdayVisible, setBirthdayVisible] = useState(() => { try { return localStorage.getItem('chuangzhi-birthday-visible') !== 'false'; } catch { return true; } });
  const [night, setNight] = useState(() => { try { return localStorage.getItem('chuangzhi-light-mode') === 'night'; } catch { return false; } });
  const [musicOn, setMusicOn] = useState(() => { try { return localStorage.getItem('chuangzhi-music') !== 'false'; } catch { return true; } });
  const [zoom, setZoom] = useState(1);
  const [outfit, setOutfit] = useState<Outfit>(initialOutfit);
  const publicIdentity = usePublicIdentity(outfit);
  const [customDragon, setCustomDragon] = useState<string | null>(loadCustomDragon);
  const [selected, setSelected] = useState<Place | null>(null);
  const [travel] = useState<{ place: Place; sequence: number } | null>(null);
  const [role,setRole] = useState<LocalRole>('resident');
  const anonymous = useAnonymousIdentity();
  const profile = role==='anonymous' ? anonymous.identity : publicIdentity.identity;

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
  const mod=useModeration(role,notify);
  const {moderate:canPin,banners:canEditBanners}=mod.access;
  const saved = useBookmarks();
  const broadcast = usePlazaBroadcast();
  const { posts, removed, removePost, importSharedPost, createPost, pinReply, replyToPost, voteOnPost, toggleLike, storageError } = usePosts({name:profile.name,avatar:(profile.avatar??'player') as Outfit,customAvatar:profile.image},role,!!mod.blocked);
  const postLink = usePostLink(posts, importSharedPost,removed);
  const [surface, setSurface] = useState<'community' | 'town'>(postLink.active ? 'community' : 'town');
  const localPond = useWishes({name:profile.name,avatar:(profile.avatar??'player') as Outfit,customAvatar:profile.image});
  const honors = useHonors();
  const banners = useBanners();
  const vote = (id: string, option: number) => { const post = posts.find(item=>item.id===id); if(post?.poll && post.poll.selected===undefined && post.poll.options[option]) {voteOnPost(id,option); honors.record('vote',id);} };
  const { unread, markRead } = useUnread(posts);
  const activePost = dialog?.type === 'post' ? posts.find(post => post.id === dialog.id) : null;
  const toggleCommunityView = () => {
    setRole('resident');
    if (dialog?.type === 'banners') setDialog(null);
  };
  const manageBanners = () => { if (canEditBanners && surface === 'community') setDialog({ type: 'banners' }); };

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

  const speak = (text: string) => { broadcast.publish({ author: profile.name, kind:'message', text }); setMessage(text); if (messageTimer.current) clearTimeout(messageTimer.current); messageTimer.current = setTimeout(() => setMessage(''), 4200); };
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
    setDailyBoard(board);
    setSurface('community');
    setCommunitySession(value => value + 1);
    setDialog(null);
    if (board === 'heart' || board === 'wish') honors.record('island');
  });
  const enterTown = () => changeSurface('town', () => { postLink.clear(); setDialog(null); setSurface('town'); });
  const visit = (place: Place) => {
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
  const openBanner = (banner: Banner) => {
    if (banner.target === 'url') {
      if (isHttps(banner.link)) window.open(banner.link, '_blank', 'noopener,noreferrer');
      return;
    }
    const post = posts.find(item => item.id === banner.link);
    if (post) openPost(post, true);
    else notify('这条内容暂时无法打开。');
  };
  const closeDialog = () => {
    if ((dialog?.type === 'post' && postFromBriefing) || (dialog?.type === 'compose' && dialog.fromBriefing)) setDialog(null);
    else if (dialog?.type === 'painter') setDialog({type:'wardrobe'});
    else if ((dialog?.type === 'post' && dialog.fromIsland) || (dialog?.type === 'compose' && selected?.id === 'heart')) setDialog({ type: 'place', place: getPlace('heart') });
    else setDialog(null);
  };

  return <Moderation.Provider value={{...mod,remove:(post,comment)=>{
    if(!canPin)return;
    removePost(post.id,comment?.id);
    if(!comment){
      if(saved.bookmarks.includes(post.id))saved.toggle(post.id);
      if(activePost?.id===post.id)setDialog(null);
      if(postLink.post?.id===post.id)postLink.clear();
    }
    notify(comment?'评论已删除':'已从本机删除');
  }}}><PlazaHistory.Provider value={broadcast.messages}><div className={`town-app immersive-app style-classic ${night ? 'is-night' : 'is-day'}`} data-surface={surface}>
    <header className="app-header" inert={surface === 'community'} style={circleTheme as CSSProperties}>
      <a className="brand" href="#" onClick={event => { event.preventDefault(); closeDialog(); }}><img className="brand-logo" src={asset('ui/chuangzhi-town-logo.png')} alt="创智小镇"/></a>
      <div className="header-tools"><button className="scene-settings-button honor-entry" aria-label="荣誉墙" title="荣誉墙" onClick={()=>setDialog({type:'honors'})}><Icon name="medal" size={22}/></button><button className="scene-settings-button" aria-label="场景设置" title="场景设置" onClick={() => setDialog({ type: 'settings' })}><Icon name="settings" size={22}/></button><button className="header-map-button" aria-label="小镇地图" onClick={() => setDialog({ type: 'map' })}><Icon name="map" size={22}/><span>小镇地图</span></button><button className="icon-button help-button" aria-label="操作说明" onClick={() => setDialog({ type: 'help' })}><Icon name="help" size={20}/></button></div>
    </header>

    <main className="game-world" inert={surface === 'community'} aria-hidden={surface === 'community'}>
      <GameScene zoom={zoom} night={night} outfit={outfit} disabled={surface === 'community' || !!dialog} travel={travel} selected={selected} message={message} birthdayVisible={birthdayVisible} onVisit={visit} onInteract={visit} onBroadcast={event => (event.author!=='我'||!mod.blocked) && broadcast.publish({...event, author:event.author === '我' ? profile.name : event.author}, event.author !== '我')}/>
    </main>
    <PlayerDock outfit={outfit} onWardrobe={() => setDialog({ type: 'wardrobe' })} onMessage={speak}/>
    {surface === 'town' && !dialog && <TownCommunityCorner onEnter={() => openCommunity('home')}/>}

    {dialog?.type === 'honors' && <Modal wide title="荣誉墙" onClose={closeDialog}><HonorWall progress={honors.progress} saveError={honors.saveError}/></Modal>}
    {surface === 'community' && <main className="town-dialog circle-dialog daily-drawer community-page" style={circleTheme as CSSProperties} aria-labelledby="community-title"><div className="dialog-heading"><h2 id="community-title">小镇社区</h2><TownPageCorner night={night} onEnter={enterTown}/></div><div className="daily-sheet-body"><DailyBriefing key={communitySession} identity={{role, setRole, profile:publicIdentity.identity, onSave:publicIdentity.save, manageBanners}} position={circlePosition} saved={saved} publicName={profile.name} banners={banners.active} onBanner={openBanner} onVote={vote}
      postLink={postLink} onRead={read} onReply={reply} onLike={toggleLike}
      onPin={canPin ? (postId,replyId) => pinReply(postId, replyId) : undefined}
      initialBoard={dailyBoard} onCompose={activity => { setSelected(getPlace(activity || dailyBoard === 'heart' || dailyBoard === 'wish' ? 'heart' : dailyBoard === 'voice' ? 'voice' : 'notice')); setDialog({ type: 'compose', fromBriefing:true }); }} onBoard={board => { setDailyBoard(board); if (board === 'heart' || board === 'wish') honors.record('island'); }} posts={posts} unread={unread} onPost={post => openPost(post, true)} onDismiss={enterTown} onMarkAll={() => markRead(posts)} wishes={localPond} onLaunchWish={id => honors.record('wish', id)}/></div></main>}
    {dialog?.type === 'board' && <Modal circle wide title="小镇消息墙" kicker="LITTLE NOTES, BIG CONNECTIONS" onClose={closeDialog}><BulletinBoard posts={posts} onPost={openPost} onCompose={() => setDialog({ type: 'compose' })}/></Modal>}
    {dialog?.type === 'compose' && <Modal circle title={selected?.id === 'heart' ? '发起活动' : '发布动态'} onClose={closeDialog}>{mod.blocked || (selected?.id==='heart'&&!mod.access.activity) ? <p role="status">{mod.blocked||'发起活动需要公开身份，请在「我的身份」中切换为居民。'}</p> : <PostComposer anonymousMode={role==='anonymous'} publicName={profile.name} publicAvatar={profile.image??asset(`characters/${profile.avatar??'player'}.png`)} initialCategory={selected && selected.id !== 'wish' ? selected.id : 'notice'} onSubmit={(title, body, category, noticeType, images, poll, anonymousName, identity, meeting, textRuns) => { createPost(title, body, category, noticeType, images, poll, anonymousName, identity, meeting, textRuns); honors.record('publish',crypto.randomUUID()); setSelected(getPlace(category)); openCommunity(category === 'heart' ? 'heart' : category === 'voice' ? 'voice' : 'home'); notify(category === 'voice' ? '已用匿名身份发出。' : `已分享到「${getPlace(category).name}」`); }}/> }</Modal>}
    {dialog?.type === 'post' && activePost && <Modal circle drawer={postFromBriefing} title={activePost.title} kicker={getPlace(activePost.category).name} onClose={closeDialog}><PostDiscussion key={activePost.id} bookmarked={saved.bookmarks.includes(activePost.id)} onBookmark={activePost.category === 'notice' || activePost.category === 'voice' ? () => saved.toggle(activePost.id) : undefined} onPin={canPin ? id => pinReply(activePost.id, id) : undefined} onVote={option=>vote(activePost.id,option)} post={activePost} onReply={(text, textRuns) => reply(activePost.id,text,textRuns)}/></Modal>}
    {dialog?.type === 'place' && (dialog.place.id === 'heart'
      ? <Modal circle wide title="活动岛" kicker="广场 · 活动集会" onClose={closeDialog}>
          <ActivityIsland posts={posts} onPost={post => openPost(post, false, true)} onCompose={() => { setSelected(getPlace('heart')); setDialog({ type: 'compose' }); }} onWish={() => openCommunity('wish')}/>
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
    {dialog?.type === 'map' && <Modal wide title="小镇地图" kicker="CHUANGZHI TOWN · 世界导览" onClose={closeDialog}><TownMap onEnter={() => setDialog(null)}/></Modal>}
    {dialog?.type === 'banners' && canEditBanners && surface === 'community' && <Modal circle wide title="首页 Banner 管理" onClose={() => setDialog(null)}><div className="banner-admin-context"><span><Icon name="settings" size={18}/>首页轮播管理</span><button onClick={toggleCommunityView}>切换为居民</button></div><BannerManager items={banners.items} now={banners.now} update={change => { if (canEditBanners) banners.update(change); }} posts={posts}/></Modal>}
    {dialog?.type === 'settings' && <Modal title="小镇氛围" kicker="按你的节奏，慢慢逛" onClose={closeDialog}><SceneSettings night={night} onNight={setNight} birthday={birthdayVisible} onBirthday={() => setBirthdayVisible(v => !v)} music={musicOn} onMusic={() => setMusicOn(v => !v)} zoom={zoom} onZoom={setZoom}/></Modal>}
    {dialog?.type === 'help' && <Modal title="在小镇里，慢慢逛" kicker="MAKE YOURSELF AT HOME" onClose={closeDialog}><div className="help-steps"><p><b>01</b><span><strong>走到想去的地方</strong>点击广场地面，或按 WASD / 方向键移动。</span></p><p><b>02</b><span><strong>推开一扇门</strong>点建筑查看动态，靠近后按 E 进入讨论。</span></p><p><b>03</b><span><strong>和小伙伴碰个面</strong>点击小龙，或按空格打开表情轮盘；底部可以聊天和换装。</span></p><p><b>04</b><span><strong>留下你的小故事</strong>到创智圈发帖、回复，分享今天的新鲜事。</span></p></div></Modal>}
    {(storageError || saved.storageError || localPond.storageError) && <div className="post-storage-warning" role="alert">浏览器存储空间不足，新内容仅在本次打开期间保留。请减少上传图片大小。</div>}
    <HonorCelebration honor={honors.celebration} onDismiss={honors.dismissCelebration} surface={surface + ':' + (dialog?.type ?? 'page')}/>
    <div className={`toast ${toast ? 'show' : ''}`} role="status">{toast && <><Icon name="sparkle" size={17}/>{toast}</>}</div>
  </div></PlazaHistory.Provider></Moderation.Provider>;
}
