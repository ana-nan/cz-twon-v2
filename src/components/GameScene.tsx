import { WorldEnvironment } from '../world/WorldEnvironment';
import { OriginalSceneLayers } from '../world/OriginalSceneLayers';
import { useOriginalSceneAssets } from '../world/originalSceneAssets';
import type { WorldRuntimeInput } from '../world/types';
import { CircleNoticeboard } from './CircleNoticeboard';
import { SceneWordmark } from './SceneWordmark';
import { KnowledgeGuardian } from './KnowledgeGuardian';
import { GuardianSpeech } from './GuardianSpeech';
import { guardianPlacement as guardian } from '../world/guardian';
import { type CSSProperties, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { WORLD, asset, scenePlaces, getPlace, type Outfit, type Place } from '../data/town';
import { SCENE_CHARACTER_HEIGHT, SCENE_CHARACTER_WIDTH_RATIO } from '../data/characterScale';
import './scene-residents.css';
import { WishingPoolScene } from './WishingPoolScene';
import { useNpcLife } from '../hooks/useNpcLife';
import type { PlazaBroadcastInput } from '../hooks/usePlazaBroadcast';
import { birthdayNavigation, classicNavigation } from '../hooks/walkableWorld';
import { usePlayerMovement } from '../hooks/usePlayerMovement';
import { BirthdayScene } from './BirthdayScene';
import { Character } from './Character';
import { EmoteGlyph, type EmoteName } from './EmoteGlyph';

type Props = { guest?: boolean; canUseAnonymous:boolean; zoom: number; night: boolean; outfit: Outfit; disabled: boolean; travel: { place: Place; sequence: number } | null; selected: Place | null; message: string; birthdayVisible: boolean; onVisit: (place: Place) => void; onInteract: (place: Place) => void; onBroadcast?: (event: PlazaBroadcastInput) => void };
const EMOTES: EmoteName[] = ['happy', 'love', 'wow', 'angry', 'tear', 'shy'];
const EMOTE_LABELS: Record<EmoteName, string> = { happy: '开心', love: '喜欢', wow: '惊讶', angry: '生气', tear: '难过', shy: '害羞' };
export function GameScene({ guest = false, canUseAnonymous, zoom, night, outfit, disabled, travel, message, birthdayVisible, onVisit, onInteract, onBroadcast }: Props) {
  const originalScene = useOriginalSceneAssets();
  const viewport = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ width: WORLD.width, height: WORLD.height });
  const island = getPlace('heart');
  const [wheelOpen, setWheelOpen] = useState(false);
  const [guardianOpen, setGuardianOpen] = useState(false);
  const [emote, setEmote] = useState<{ glyph: EmoteName; sequence: number } | null>(null);
  const emoteTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastNpcBubbles = useRef(new Map<string, string>());
  const movement = usePlayerMovement(disabled || guardianOpen, interactNearby, () => setWheelOpen(value => !value), birthdayVisible ? birthdayNavigation : classicNavigation);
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
    for (const person of [...townLife.characters, {name:'创智小龙',bubble:townLife.guardianBubble}]) {
      const bubble = person.bubble?.trim() ?? '';
      if (bubble && bubble !== lastNpcBubbles.current.get(person.name)) {
        onBroadcast?.({ author: person.name, kind: 'message', text: bubble });
      }
      lastNpcBubbles.current.set(person.name, bubble);
    }
  }, [townLife.characters, townLife.guardianBubble, onBroadcast]);
  function interactNearby() {
    const { x, y } = movement.position;
    const distance = (place: Place) => Math.hypot(place.approach.x - x, place.approach.y - y);
    const nearest = scenePlaces.filter(place => !guest || place.id === 'notice').sort((a, b) => distance(a) - distance(b))[0];
    if (nearest && distance(nearest) < 110) onInteract(nearest);
  }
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
        {!guest && <>
          <button type="button" className="destination-hotspot" aria-label="进入活动岛" style={{ left: island.position.x, top: island.position.y, width: island.width, height: island.height }} onClick={() => onVisit(island)}><span className="destination-halo"/></button>
          <button className="venue-ui-card island-ui-card" aria-label="活动岛" onClick={()=>onVisit(island)}><SceneWordmark text="活动岛"/></button>
          <WishingPoolScene onVisit={onVisit}/>
        </>}
        <button className="destination-hotspot" aria-label={guest?'进入大咖面对面':'创智圈：打开创智圈'} title={guest?'查看大咖面对面场次':'看看小镇的新动态'} style={{left:235,top:730,width:330,height:160}} onClick={()=>onVisit(getPlace('notice'))}><span className="destination-halo"/></button>
        <CircleNoticeboard guest={guest} onOpen={()=>onVisit(getPlace('notice'))}/>
        <div className="circle-residents" aria-label="围坐交流的小龙">
          {[{id:'player',x:146,y:657,label:'晴天小龙',anonymous:false},{id:'mushroom',x:250,y:647,label:'蘑菇小龙',anonymous:false},{id:'player',x:345,y:673,label:'匿名龙',anonymous:true}].filter(person=>!person.anonymous||(!guest&&canUseAnonymous)).map(person=><button key={person.label} className={'circle-resident '+(person.anonymous?'anonymous-resident':'')} style={{left:person.x,top:person.y,zIndex:person.y,width:SCENE_CHARACTER_HEIGHT * SCENE_CHARACTER_WIDTH_RATIO,height:SCENE_CHARACTER_HEIGHT}} aria-label={person.label+(guest?'：进入大咖面对面':'：加入创智圈讨论')} onClick={()=>onVisit(getPlace(person.anonymous?'voice':'notice'))}><span className="resident-body"><img src={asset('characters/'+person.id+'.png')} alt="" draggable={false}/></span></button>)}
        </div>
        {birthdayVisible && <BirthdayScene celebrating={townLife.celebrating}/>}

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
