import { randomBytes, createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';

// Demo only. Replace the browser key with the authenticated campus account ID at sign-in.
export function accountPermissions() {
  function register(server) {
    server.middlewares.use('/api/me/permissions', async (req,res) => {
      res.setHeader('Cache-Control','private, no-store');
      res.setHeader('Content-Type','application/json');
      if(req.method!=='GET'){res.statusCode=405;res.end('{}');return;}
      const existing=req.headers.cookie?.match(/(?:^|;\s*)town_account=([a-f0-9]{64})(?:;|$)/)?.[1];
      const token=existing ?? randomBytes(32).toString('hex');
      if(!existing)res.setHeader('Set-Cookie','town_account='+token+'; Path=/api/me; HttpOnly; SameSite=Strict; Max-Age=31536000');
      const account=createHash('sha256').update(token).digest('hex').slice(0,24);
      if(!existing)server.config.logger.info("新演示浏览器编号 "+account);
      let grants={};
      try {
        const accounts=JSON.parse(await readFile('.town-data/permissions.json','utf8'));
        grants=accounts[account] ?? {};
      } catch(error) {
        if(error.code!=='ENOENT')server.config.logger.error('权限配置读取失败，已停用管理权限');
      }
      res.end(JSON.stringify({account,grants}));
    });
  }
  return {name:'town-account-permissions',configureServer:register,configurePreviewServer:register};
}
