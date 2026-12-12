import { randomUUID } from 'node:crypto';
import { link, mkdir, readFile, unlink, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';

export function sharedPosts({ publicPost, isSharedPostId }, root = resolve('.town-data')) {
  const directory = resolve(root, 'shared-posts');
  const file = id => resolve(directory, id + '.json');

  // Publish the complete file atomically. Sharing a link again cannot replace its contents.
  async function publish(post) {
    await mkdir(directory, { recursive: true });
    const temp = resolve(directory, randomUUID() + '.tmp');
    const data = JSON.stringify(post);
    await writeFile(temp, data, { flag: 'wx', mode: 0o600 });
    try {
      await link(temp, file(post.id));
      return true;
    } catch (error) {
      if (error.code !== 'EEXIST') throw error;
      return await readFile(file(post.id), 'utf8') === data;
    } finally {
      await unlink(temp);
    }
  }

  function install(server) {
    server.middlewares.use(async (req, res, next) => {
      const path = req.url?.split('?')[0] ?? '';
      const route = path.match(/^\/api\/shared-posts(?:\/(.*))?$/);
      if (!route) return next();
      const send = (status, body = {}) => {
        res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
        res.end(JSON.stringify(body));
      };
      try {
        const origin = (req.socket.encrypted ? 'https://' : 'http://') + req.headers.host;
        if (req.headers.origin && req.headers.origin !== origin) return send(403);
        if (req.method === 'GET') {
          const id = route[1];
          if (!isSharedPostId(id)) return send(404);
          const post = publicPost(JSON.parse(await readFile(file(id), 'utf8')));
          return post?.id === id ? send(200, post) : send(404);
        }
        if (req.method !== 'POST' || route[1] !== undefined) return send(405);
        if (req.headers['content-type']?.split(';')[0].trim() !== 'application/json') return send(415);
        const chunks = [];
        let size = 0;
        for await (const chunk of req) {
          size += chunk.length;
          // The composer allows three 800 KiB images, base64 encoded, plus rich text.
          if (size > 4 * 1024 * 1024) return send(413);
          chunks.push(chunk);
        }
        const post = publicPost(JSON.parse(Buffer.concat(chunks).toString()));
        if (!post) return send(400);
        return await publish(post) ? send(200, { id: post.id }) : send(409);
      } catch (error) {
        if (error.code === 'ENOENT') return send(404);
        send(error instanceof SyntaxError ? 400 : 500);
      }
    });
  }
  return { name: 'shared-posts', configureServer: install, configurePreviewServer: install };
}
