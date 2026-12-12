import { randomUUID } from 'node:crypto';
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';

export function plaza(root = resolve('.town-data')) {
  const file = resolve(root, 'plaza.json');
  let history;
  let pending = Promise.resolve();
  async function load() {
    try { return JSON.parse(await readFile(file, 'utf8')); }
    catch (error) {
      if (error.code === 'ENOENT') return [];
      throw error;
    }
  }
  function install(server) {
    server.middlewares.use(async (req, res, next) => {
      if (req.url?.split('?')[0] !== '/api/plaza') return next();
      const send = (status, body = {}) => {
        res.writeHead(status, {'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});
        res.end(JSON.stringify(body));
      };
      try {
        const origin = (req.socket.encrypted ? 'https://' : 'http://') + req.headers.host;
        if (req.headers.origin && req.headers.origin !== origin) return send(403);
        history ??= load();
        if (req.method === 'GET') return send(200, await history);
        if (req.method !== 'POST') return send(405);
        if (req.headers['content-type']?.split(';')[0] !== 'application/json') return send(415);
        const chunks = [];
        let size = 0;
        for await (const chunk of req) {
          size += chunk.length;
          if (size > 2048) return send(413);
          chunks.push(chunk);
        }
        const {author, kind, text} = JSON.parse(Buffer.concat(chunks).toString()) ?? {};
        if (typeof author !== 'string' || !author.trim() || author.length > 40 ||
            typeof text !== 'string' || !text.trim() || text.length > 60 ||
            !['message','emote'].includes(kind)) return send(400);
        // Serialize simultaneous sends so both writers retain the other's message.
        const save = pending.then(async () => {
          const row = {id:randomUUID(), createdAt:Date.now(), author:author.trim(), kind, text:text.trim()};
          const rows = [row, ...await history].slice(0,100);
          await mkdir(root,{recursive:true});
          await writeFile(file+'.tmp', JSON.stringify(rows), {mode:0o600});
          await rename(file+'.tmp', file);
          history = Promise.resolve(rows);
          return row;
        });
        pending = save.catch(()=>{});
        return send(201, await save);
      } catch (error) { return send(error instanceof SyntaxError ? 400 : 500); }
    });
  }
  return {name:'plaza',configureServer:install,configurePreviewServer:install};
}
