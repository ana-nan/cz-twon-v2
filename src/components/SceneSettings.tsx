import { editorialBoards, type EditorialBoard } from '../data/editorial';
import { demoPeople, type Person } from '../data/communityRoles';
import { demoMode } from '../data/demoAccounts';
type Props = {anonymousEnabled:boolean;onAnonymous?:()=>void;boards:EditorialBoard[]|null;setBoards:(value:EditorialBoard[]|null)=>void;person:Person;switchPerson:(value:Person)=>void;night: boolean; onNight: (value: boolean) => void; birthday: boolean; onBirthday: () => void; music: boolean; onMusic: () => void; zoom: number; onZoom: (value: number) => void };
export function SceneSettings({ anonymousEnabled,onAnonymous,boards,setBoards,person,switchPerson,night, onNight, birthday, onBirthday, music, onMusic, zoom, onZoom }: Props) {
  return <div className="scene-preferences">
    {demoMode && <fieldset className="person-picker">
      <legend>演示身份</legend>
      <div>{(Object.keys(demoPeople) as Person[]).map(key=>
        <button key={key} type="button" aria-pressed={person===key} onClick={()=>switchPerson(key)}>{demoPeople[key][0]}</button>
      )}</div>
      <small>{demoPeople[person][1]}。仅在本标签页模拟。</small>
    </fieldset>}
    {demoMode && person==='manager' && <fieldset className="demo-scope">
      <legend>管理范围</legend>
      <div className="scope-selector">
        <button type="button" aria-pressed={boards===null} onClick={()=>setBoards(null)}>全站管理</button>
        <button type="button" aria-pressed={boards!==null} onClick={()=>setBoards(boards??['learning'])}>按板块管理</button>
      </div>
      {boards!==null && <>
        <div className="scope-options">{editorialBoards.filter(b=>anonymousEnabled || b.id!=='voice').map(({id,name})=>
          <button key={id} type="button" aria-pressed={boards.includes(id)}
            onClick={()=>setBoards(boards.includes(id)?boards.filter(b=>b!==id):[...boards,id])}>{id==='heart'?'活动评论':name}</button>)}
        </div>
        <small>{boards.some(id=>anonymousEnabled || id!=='voice')?'仅能管理所选板块的帖子和评论。':'未选择板块，暂无管理权限。'}</small>
      </>}
    </fieldset>}
    {onAnonymous && <div className="preference-row identity-preference">
      <div><strong>信息墙悄悄龙</strong><small>开启后可匿名发言，并显示「匿名开麦」</small></div>
      <button className="preference-switch" type="button" role="switch" aria-label="信息墙悄悄龙" aria-checked={anonymousEnabled} onClick={onAnonymous}><i/></button>
    </div>}
    <div className="lighting-options" aria-label="选择昼夜"><button className={!night ? 'chosen' : ''} aria-pressed={!night} onClick={() => onNight(false)}><span>☀</span><strong>晴日漫游</strong><small>阳光、微风与湖面</small></button><button className={night ? 'chosen' : ''} aria-pressed={night} onClick={() => onNight(true)}><span>☾</span><strong>星夜小聚</strong><small>星光与湖岸暖灯</small></button></div>
    <div className="preference-row"><div><strong>节日布置</strong><small>9·12 生日横幅与蛋糕</small></div><button className="preference-switch" role="switch" aria-label="节日布置" aria-checked={birthday} onClick={onBirthday}><i/></button></div>
    <div className="preference-row"><div><strong>小镇音乐</strong><small>散步时的轻柔背景音乐</small></div><button className="preference-switch" role="switch" aria-label="小镇音乐" aria-checked={music} onClick={onMusic}><i/></button></div>
    <div className="preference-row"><div><strong>地图视角</strong><small>拉近一点，看看身边的小事</small></div><div className="settings-zoom"><button disabled={zoom <= 1} aria-label="拉远视角" onClick={() => onZoom(Math.max(1, +(zoom-.15).toFixed(2)))}>−</button><button onClick={() => onZoom(1)} aria-label="恢复默认视角">{zoom.toFixed(1)}×</button><button disabled={zoom >= 1.6} aria-label="拉近视角" onClick={() => onZoom(Math.min(1.6, +(zoom+.15).toFixed(2)))}>+</button></div></div>
  </div>;
}
