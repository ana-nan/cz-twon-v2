import { PostText } from './PostText';
import { useState } from 'react';
import { asset, type Post } from '../data/town';
import { Icon } from './Icon';
import './island-panels.css';

type Choices = { joined: string[]; mood: string };
function readChoices(): Choices {
  try {
    const data = JSON.parse(localStorage.getItem('chuangzhi-activities') ?? '{}');
    return { joined: Array.isArray(data.joined) ? data.joined.filter((id: unknown) => typeof id === 'string') : [], mood: typeof data.mood === 'string' ? data.mood : '' };
  } catch { return { joined: [], mood: '' }; }
}

export function ActivityIsland({ posts, onPost, onCompose, onWish, embedded = false, query = '', mine: controlledMine, onMine }: {
  posts: Post[]; onPost: (post: Post) => void; onCompose: () => void; onWish: () => void; embedded?: boolean; query?: string; mine?: boolean; onMine?: (mine: boolean) => void;
}) {
  const [choices, setChoices] = useState(readChoices);
  const [localMine, updateMine] = useState(false);
  const mine = controlledMine ?? localMine;
  const setMine = (value: boolean) => { updateMine(value); onMine?.(value); };
  const [saveError, setSaveError] = useState(false);
  const activities = posts.filter(post => post.category === 'heart');
  const joined = activities.filter(post => choices.joined.includes(post.id));
  const words = query.trim().toLocaleLowerCase().split(/\s+/).filter(Boolean);
  const shown = (mine ? joined : activities).filter(post => words.every(word =>
    [post.title, post.body, post.author, post.meeting?.when, post.meeting?.where].join(' ').toLocaleLowerCase().includes(word)));
  function save(next: Choices) {
    setChoices(next);
    try { localStorage.setItem('chuangzhi-activities', JSON.stringify(next)); setSaveError(false); }
    catch { setSaveError(true); }
  }
  return <>
  <section className={embedded ? 'community-activities' : 'island-panel'} aria-label="活动列表">
    {!embedded && <div className="island-toolbar"><div className="island-tabs" role="group" aria-label="查看活动">
      <button aria-pressed={!mine} onClick={() => setMine(false)}>全部活动</button>
      <button aria-pressed={mine} onClick={() => setMine(true)}>我参加的 · {joined.length}</button>
    </div><button className="island-action" onClick={onCompose}><Icon name="plus" size={15}/>发起活动</button></div>}
    <ul className="island-events">{shown.map(post => {
      const attending = choices.joined.includes(post.id);
      return <li key={post.id}>
        <button className="island-event-copy" onClick={() => onPost(post)}>
          <strong>{post.title}</strong>
          {post.meeting && <small className="island-meeting">{post.meeting.when} · {post.meeting.where}</small>}
          {post.body && <span><PostText post={post}/></span>}
          <small><img src={post.customAvatar ?? asset('characters/' + post.avatar + '.png')} alt=""/>{post.author} 发起</small>
        </button>
        <button className="island-join" aria-pressed={attending} aria-label={(attending ? '取消报名：' : '报名：') + post.title}
          onClick={() => save({ ...choices, joined: attending ? choices.joined.filter(id => id !== post.id) : [...choices.joined, post.id] })}>
          {attending ? '取消报名' : '报名参加'}
        </button>
        {post.id === 'post-6' && <details className="island-mood"><summary>{choices.mood ? '今日心情 · ' + choices.mood : '给今天的心情选个颜色'}</summary>
          <div>{['晴朗','平静','有点累','想抱抱'].map(mood => <button key={mood} aria-pressed={choices.mood === mood} onClick={() => save({ ...choices, mood })}>{mood}</button>)}</div>
        </details>}
      </li>;
    })}</ul>
    {!shown.length && <p className="island-empty">{words.length ? '没有找到匹配的活动。' : mine ? '还没有报名活动。' : '岛上正等着第一场活动。'}{mine && <button onClick={() => setMine(false)}>看看全部活动 ›</button>}</p>}
    {saveError && <p role="status">这次选择仅在当前窗口保留。</p>}
  </section>
  <button type="button" className={embedded ? 'activity-wish-link' : 'island-pond-tab'} onClick={onWish}>
    <Icon name="send" size={18}/><span>去许愿池</span>
  </button>
  </>;
}
