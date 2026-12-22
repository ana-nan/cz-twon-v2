import { useState } from 'react';
import { honors } from '../data/honors';
import { asset } from '../data/town';
import type { HonorProgress } from '../hooks/useHonors';
import './honor-wall.css';

type Honor = typeof honors[number];
const filters = [
  { id: 'all', text: '全部' },
  { id: 'earned', text: '已获得' },
  { id: 'locked', text: '待解锁' },
] as const;

export function HonorStamp({ honor, earned }: { honor: Honor; earned: boolean }) {
  return <span aria-hidden="true" className={'honor-stamp tint-' + honor.tint + (earned ? '' : ' unearned')}>
    <img src={asset(honor.art)} alt="" draggable={false}/>
  </span>;
}

export function HonorWall({ progress, saveError, canUseAnonymous }: { progress: HonorProgress; saveError: boolean; canUseAnonymous: boolean }) {
  const [filter, setFilter] = useState<typeof filters[number]['id']>('all');
  const collection = honors.map(honor => {
    const value = Math.min(honor.goal, progress[honor.event].length);
    return { honor, value, earned: value === honor.goal };
  });
  const count = collection.filter(item => item.earned).length;
  const visible = collection.filter(item => filter === 'all' || (filter === 'earned') === item.earned);
  const next = collection.filter(item => !item.earned).sort((a, b) =>
    (a.honor.goal - a.value) - (b.honor.goal - b.value) || b.value / b.honor.goal - a.value / a.honor.goal
  )[0];

  return <div className="honor-album">
    <div className="honor-summary">
      <p><strong>{count}</strong> / {collection.length} 枚已获得</p>
      {next ? <p>下一枚 <b>{next.honor.name}</b><span>{next.honor.description}（{next.value}/{next.honor.goal}）</span></p>
        : <p>九枚小镇徽章已集齐。</p>}
    </div>
    <nav className="honor-tabs" aria-label="徽章筛选">
      {filters.map(tab => <button key={tab.id} type="button" aria-pressed={filter === tab.id}
        onClick={() => setFilter(tab.id)}>{tab.text}</button>)}
    </nav>
    <ul className="honor-collection" aria-label="徽章收藏">
      {visible.map(({ honor, earned, value }) => <li key={honor.id}>
        <HonorStamp honor={honor} earned={earned}/>
        <div className="honor-caption">
          <h3>{honor.name}</h3>
          <p>{honor.description}</p>
          <span className={'honor-status' + (earned ? ' collected' : '')}>
            {earned ? '✓ 已获得' : value ? '进行中' : '待解锁'}
            {!earned && <b>{value} / {honor.goal}</b>}
          </span>
        </div>
      </li>)}
    </ul>
    {!visible.length && <p role="status" className="honor-empty">
      {filter === 'earned' ? '还没有获得徽章。' : '所有徽章都已获得。'}
      <button onClick={() => setFilter('all')}>查看全部</button>
    </p>}
    <footer className="honor-footnote" role={saveError ? 'alert' : undefined}>
      {saveError ? '当前进度暂时无法保存，关闭后可能丢失。' : '进度从荣誉墙上线时开始记录，保存在此浏览器。'}
      {!saveError && canUseAnonymous && '匿名发言仅计入个人进度。'}
    </footer>
  </div>;
}
