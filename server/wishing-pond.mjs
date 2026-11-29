import { randomUUID } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const uuid = /^[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12}$/i;
function required(value, limit) {
  if (typeof value !== 'string' || !value.trim() || value.length > limit) throw new RangeError('invalid text');
  return value.trim();
}

export function wishingPond(seeds, directory = resolve('.town-data'), readTextRuns) {
  const file = resolve(directory, 'pond.json');
  function read() {
    if (existsSync(file)) return JSON.parse(readFileSync(file, 'utf8'));
    return seeds.map(({ plusByMe, ...wish }) => ({ ...wish, supporters: [] }));
  }
  function save(boats) {
    mkdirSync(directory, { recursive: true });
    const temp = file + '.' + randomUUID();
    writeFileSync(temp, JSON.stringify(boats), { mode: 0o600 });
    renameSync(temp, file);
  }
  function install(server) {
    server.middlewares.use(async (req, res, next) => {
      if (!req.url?.split('?')[0].endsWith('/api/wishing-pond')) return next();
      const send = (code, data) => {
        res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
        res.end(JSON.stringify(data));
      };
      try {
        const cookie = req.headers.cookie?.split('; ').find(item => item.startsWith('town_pond_guest='))?.slice(16);
        const guest = cookie && uuid.test(cookie) ? cookie : randomUUID();
        if (guest !== cookie) res.setHeader('Set-Cookie', 'town_pond_guest=' + guest + '; Path=/; HttpOnly; SameSite=Lax; Max-Age=31536000');
        let action;
        if (req.method === 'POST') {
          if (req.headers.origin && new URL(req.headers.origin).host !== req.headers.host) return send(403, {});
          if (!req.headers['content-type']?.startsWith('application/json')) return send(415, {});
          const chunks = [];
          let size = 0;
          for await (const chunk of req) {
            size += chunk.length;
            if (size > 96 * 1024) return send(413, {});
            chunks.push(chunk);
          }
          action = JSON.parse(Buffer.concat(chunks).toString());
          if (!action || typeof action !== 'object') return send(400, {});
        } else if (req.method !== 'GET') return send(405, {});

        const boats = read();
        if (action) {
          const { type, id } = action;
          const boat = boats.find(item => item.id === id);
          const author = action.name === '我' ? '小镇旅人·' + guest.slice(0, 4) : required(action.name, 20);
          if (type === 'launch') {
            if (!uuid.test(id) || typeof action.detail !== 'string' || action.detail.length > 500) return send(400, {});
            if (!boat) boats.unshift({ id, title: required(action.title, 60), detail: action.detail.trim(), textRuns:readTextRuns?.(action.textRuns,action.detail.trim()), author, createdAt: Date.now(), time: '刚刚', category: 'misc', expect: 'anytime', status: 'proposed', plusOnes: 0, comments: [], supporters: [] });
          } else if (!boat) return send(404, {});
          else if (type === 'support' && typeof action.on === 'boolean' && boat.status !== 'fulfilled') {
            const present = boat.supporters.includes(guest);
            if (present !== action.on) {
              boat.supporters = action.on ? [...boat.supporters, guest] : boat.supporters.filter(person => person !== guest);
              boat.plusOnes += action.on ? 1 : -1;
            }
          } else if (type === 'reply' && uuid.test(action.replyId)) {
            if (!boat.comments.some(comment => comment.id === action.replyId)) boat.comments.push({ id: action.replyId, text: required(action.text, 400), textRuns:readTextRuns?.(action.textRuns,action.text.trim()), author });
          } else return send(400, {});
          save(boats);
        }
        send(200, boats.map(({ supporters, ...wish }) => ({ ...wish, plusByMe: supporters.includes(guest) })));
      } catch (error) {
        send(error instanceof RangeError || error instanceof SyntaxError ? 400 : 500, { error: '池面暂时没有收到这次操作。' });
      }
    });
  }
  return { name: 'shared-wishing-pond', configureServer: install, configurePreviewServer: install };
}
