import { expectWhenOf, wishCategoryOf, wishStatusMeta, type Wish } from '../data/wishes';

// The Feishu message card that would land in the department group chat.
// Purely a front-end simulation: nothing is actually sent from the demo.
export function WishPushCard({ wish }: { wish: Wish }) {
  if (!wish.push) return null;
  const category = wishCategoryOf(wish.category);
  return <figure className="wish-push-card" aria-label="飞书推送卡片（演示预览）">
    <figcaption><span className="wish-push-bot" aria-hidden="true">🤖</span><span><strong>创智许愿池机器人</strong><small>飞书消息卡片 · 演示预览</small></span><b className={`wish-card-status is-${wish.status}`}>{wishStatusMeta[wish.status].name}</b></figcaption>
    <div className="wish-push-body"><strong>{wish.title}</strong><p>{wish.detail}</p></div>
    <dl>
      <div><dt>愿望类别</dt><dd><i style={{ background: category.color }} aria-hidden="true"/>{category.name}</dd></div>
      <div><dt>期望时间</dt><dd>{expectWhenOf(wish.expect).name}</dd></div>
      <div><dt>许愿人</dt><dd>{wish.anonymousIdentity ? `${wish.author}（匿名）` : wish.author}</dd></div>
    </dl>
    <footer>已送达：{wish.push.department} · {wish.push.contact} · {wish.push.sentAt}</footer>
  </figure>;
}
