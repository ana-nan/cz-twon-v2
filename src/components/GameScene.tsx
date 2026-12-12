import { WorldEnvironment } from '../world/WorldEnvironment';
import { OriginalSceneLayers } from '../world/OriginalSceneLayers';
import { useOriginalSceneAssets } from '../world/originalSceneAssets';
import type { WorldRuntimeInput } from '../world/types';
import { CircleNoticeboard } from './CircleNoticeboard';
import { SceneWordmark } from './SceneWordmark';
import { KnowledgeGuardian } from './KnowledgeGuardian';
import { GuardianSpeech } from './GuardianSpeech';
import { guardianPlacement as guardian } from '../world/guardian';
import { type CSSProperties, Fragment, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { WORLD, asset, scenePlaces, getPlace, type Outfit, type Place } from '../data/town';
import { SCENE_CHARACTER_HEIGHT, SCENE_CHARACTER_WIDTH_RATIO } from '../data/characterScale';
import './scene-residents.css';
import { WishingPoolScene } from './WishingPoolScene';
import { useNpcLife } from '../hooks/useNpcLife';
import type { PlazaBroadcastInput } from '../hooks/usePlazaBroadcast';
import { usePlayerMovement } from '../hooks/usePlayerMovement';
import { Character } from './Character';
import { EmoteGlyph, type EmoteName } from './EmoteGlyph';

type Props = { zoom: number; night: boolean; outfit: Outfit; disabled: boolean; travel: { place: Place; sequence: number } | null; selected: Place | null; message: string; birthdayVisible: boolean; onVisit: (place: Place) => void; onInteract: (place: Place) => void; onBroadcast?: (event: PlazaBroadcastInput) => void };
const EMOTES: EmoteName[] = ['happy', 'love', 'wow', 'angry', 'tear', 'shy'];
const EMOTE_LABELS: Record<EmoteName, string> = { happy: '开心', love: '喜欢', wow: '惊讶', angry: '生气', tear: '难过', shy: '害羞' };
export function GameScene({ zoom, night, outfit, disabled, travel, message, birthdayVisible, onVisit, onInteract, onBroadcast }: Props) {
  const originalScene = useOriginalSceneAssets();
  const viewport = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ width: WORLD.width, height: WORLD.height });
  const [nearest, setNearest] = useState<Place | null>(null);
  const [wheelOpen, setWheelOpen] = useState(false);
  const [guardianOpen, setGuardianOpen] = useState(false);
  const [emote, setEmote] = useState<{ glyph: EmoteName; sequence: number } | null>(null);
  const emoteTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastNpcBubbles = useRef(new Map<string, string>());
  const movement = usePlayerMovement(disabled || guardianOpen, () => { if (nearest) onInteract(nearest); }, () => setWheelOpen(value => !value));
  const worldRuntime = useRef<WorldRuntimeInput>({night,player:movement.position,impulses:[]});
  worldRuntime.current.night = night;
  worldRuntime.current.player = movement.position;
  const scale = Math.max(size.width / WORLD.width, size.height / WORLD.height) * zoom;
  const cameraX = Math.max(size.width - WORLD.width * scale, Math.min(0, size.width / 2 - movement.position.x * scale));
  const cameraY = Math.max(size.height - WORLD.height * scale, Math.min(0, size.height / 2 - movement.position.y * scale));

  const view = {
    left:-cameraX/scale, right:(size.width-cameraX)/scale,
    top:(60-cameraY)/scale, bottom:(size.height-cameraY)/scale,
  };
  const townLife = useNpcLife(disabled || guardianOpen, birthdayVisible, movement.position, view);

  useLayoutEffect(() => {
    const element = viewport.current!;
    const resize = () => setSize({ width: element.clientWidth, height: element.clientHeight });
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  useEffect(() => { if (travel) movement.walkTo(travel.place.approach); }, [travel, movement.walkTo]);
  useEffect(() => { if (disabled) { setWheelOpen(false); setGuardianOpen(false); } }, [disabled]);
  useEffect(() => () => { if (emoteTimer.current) clearTimeout(emoteTimer.current); }, []);
  useEffect(() => {
    // NPC positions update every frame; only a new speech bubble is an event.
    for (const person of townLife.characters) {
      const bubble = person.bubble?.trim() ?? '';
      if (bubble && bubble !== lastNpcBubbles.current.get(person.name)) {
        onBroadcast?.({ author: person.name, kind: 'message', text: bubble });
      }
      lastNpcBubbles.current.set(person.name, bubble);
    }
  }, [townLife.characters, onBroadcast]);
  useEffect(() => {
    const distance = (place: Place) => {
      const point = place.approach;
      return Math.hypot(point.x - movement.position.x, point.y - movement.position.y);
    };
    const close = [...scenePlaces].sort((a, b) => distance(a) - distance(b))[0];
    setNearest(distance(close) < 110 ? close : null);
  }, [movement.position]);
  const pickEmote = (glyph: EmoteName) => {
    setWheelOpen(false);
    setEmote(current => ({ glyph, sequence: (current?.sequence ?? 0) + 1 }));
    onBroadcast?.({ author: '我', kind: 'emote', text: EMOTE_LABELS[glyph] });
    if (emoteTimer.current) clearTimeout(emoteTimer.current);
    emoteTimer.current = setTimeout(() => setEmote(null), 3200);
  };
  const anchorX = movement.position.x;
  const anchorY = movement.position.y - 50;
  const guardianNearby = Math.hypot(movement.position.x - guardian.approach.x, movement.position.y - guardian.approach.y) < 125;
  return <section className="scene-shell" aria-label="可漫游的创智龙广场">
    <div className="scene-viewport" ref={viewport}>
      <div className={`scene-canvas ${movement.position.x > 275 && movement.position.x < 505 && movement.position.y > 330 && movement.position.y < 440 ? 'on-stepping-stones' : ''}`} ref={canvas} style={{
        '--scene-label-size': Math.max(16, 15 / (scale || 1)) + 'px',
        transform: `translate3d(${cameraX}px, ${cameraY}px, 0) scale(${scale})`
      } as CSSProperties} onPointerDown={event => {
        if (disabled || event.button !== 0 || (event.target as HTMLElement).closest('button')) return;
        setWheelOpen(false);
        const rect = canvas.current!.getBoundingClientRect();
        const point = { x: (event.clientX - rect.left) / scale, y: (event.clientY - rect.top) / scale };
        if(worldRuntime.current.isWater?.(point)) {
          worldRuntime.current.impulses.push({kind:'water',point});
          return;
        }
        movement.walkTo(point);
        (document.activeElement as HTMLElement)?.blur();
      }}>
        <WorldEnvironment night={night} runtime={worldRuntime} registeredCutouts layeredScene={originalScene}/>
        <OriginalSceneLayers night={night} scene={originalScene}/>
        <KnowledgeGuardian bubble={townLife.guardianBubble} nearby={guardianNearby} speaking={guardianOpen} disabled={disabled} onOpen={() => { setWheelOpen(false); setGuardianOpen(open => !open); }}/>
        {scenePlaces.filter(place => place.id === 'heart').map(place => <Fragment key={place.id}>
          <button type="button" className="destination-hotspot" aria-label="进入活动岛" style={{ left: place.position.x, top: place.position.y, width: place.width, height: place.height }} onClick={() => onVisit(place)}><span className="destination-halo"/></button>
        </Fragment>)}
        <button className="destination-hotspot" aria-label="创智圈：打开创智圈" title="看看小镇的新动态" style={{left:235,top:730,width:330,height:160}} onClick={()=>onVisit(getPlace('notice'))}><span className="destination-halo"/></button>
        <button className="venue-ui-card island-ui-card" aria-label="活动岛" onClick={()=>onVisit(getPlace('heart'))}><SceneWordmark text="活动岛"/></button>
        <CircleNoticeboard onOpen={()=>onVisit(getPlace('notice'))}/>
        <div className="circle-residents" aria-label="围坐交流的小龙">
          {[{id:'player',x:146,y:657,label:'晴天小龙',anonymous:false},{id:'mushroom',x:250,y:647,label:'蘑菇小龙',anonymous:false},{id:'player',x:345,y:673,label:'匿名龙',anonymous:true}].map(person=><button key={person.label} className={'circle-resident '+(person.anonymous?'anonymous-resident':'')} style={{left:person.x,top:person.y,zIndex:person.y,width:SCENE_CHARACTER_HEIGHT * SCENE_CHARACTER_WIDTH_RATIO,height:SCENE_CHARACTER_HEIGHT}} aria-label={person.label+'：加入创智圈讨论'} onClick={()=>onVisit(getPlace(person.anonymous?'voice':'notice'))}><span className="resident-body"><img src={asset('characters/'+person.id+'.png')} alt="" draggable={false}/></span></button>)}
        </div>
        <WishingPoolScene onVisit={onVisit}/>
        {birthdayVisible && <div className="birthday-installation" role="img" aria-label="9·12 生日布置：大横幅、气球簇、蛋糕、礼物堆与生日祝福板"><img src={asset('seasonal/birthday-912-rich.png')} alt="" draggable={false}/></div>}
        {birthdayVisible && townLife.celebrating && <div className="birthday-confetti" aria-hidden="true">{Array.from({ length: 18 }, (_, index) => <i key={index} style={{ left: `${(index * 37) % 100}%`, animationDelay: `${index * .13}s`, background: ['#df97ab','#dfc87f','#91c9d1','#baacdb'][index % 4] }}/>)}</div>}
        {movement.target && <span className="walk-target" style={{ left: movement.target.x, top: movement.target.y }} />}
        {townLife.characters.map(person => <Character key={person.name} {...person} bubbleOffset={Math.max(view.left + 94 - person.position.x, Math.min(0,view.right - 94 - person.position.x))} onClick={() => townLife.greet(person.name)} />)}
        {wheelOpen && <div className="emote-wheel" style={{ left: anchorX, top: anchorY, zIndex: Math.round(movement.position.y) + 60 }} role="menu" aria-label="表情轮盘">{EMOTES.map((name, index) => { const angle = (-170 + index * 32) * Math.PI / 180; return <button key={name} role="menuitem" aria-label={`表情 ${EMOTE_LABELS[name]}`} style={{ left: Math.cos(angle) * 92, top: Math.sin(angle) * 92, animationDelay: `${index * 45}ms` }} onClick={() => pickEmote(name)}><EmoteGlyph name={name}/></button>; })}</div>}
        {emote && <span key={emote.sequence} className="emote-pop" style={{ left: anchorX, top: anchorY - 82, zIndex: Math.round(movement.position.y) + 61 }}><EmoteGlyph name={emote.glyph}/></span>}
        <Character name="我" player outfit={outfit} position={movement.position} walking={movement.moving} left={movement.left} bubble={message} onClick={() => setWheelOpen(value => !value)} />
      </div>
      {guardianOpen && !disabled && <GuardianSpeech viewport={size} anchor={{ x: cameraX + (guardian.anchor.x - guardian.size * .42) * scale, y: cameraY + (guardian.anchor.y - guardian.size * .55) * scale }} onClose={() => setGuardianOpen(false)}/>}
    </div>
  </section>;
}
