import { talkImageLimits, talkIntroLimit } from '../src/data/talkLimits.mjs';
import { accountGrants } from './permissions.mjs';
import { randomBytes, randomUUID, createHash, createHmac } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync, renameSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';

const digest = token => createHash('sha256').update(token).digest('hex');
const newCode = () => randomBytes(18).toString('base64url');
function reject(status, message) { throw Object.assign(new Error(message), {status}); }
function field(value, limit) {
  if (typeof value !== 'string' || !value.trim() || value.length > limit) reject(400,'请检查填写内容和字数。');
  return value.trim();
}

// Keep image bytes out of the six-second board polling response.
function decodeImage(value, limit) {
  if (value == null) return;
  const prefix = 'data:image/jpeg;base64,';
  if (typeof value !== 'string' || value.length>limit || !value.startsWith(prefix))
    reject(400,'请重新上传场次图片。');
  const jpeg = Buffer.from(value.slice(prefix.length),'base64');
  if (jpeg.length<12 || jpeg.readUIntBE(0,3)!==0xffd8ff || jpeg.readUInt16BE(jpeg.length-2)!==0xffd9)
    reject(400,'场次图片格式无效。');
  return jpeg;
}

export function expertTalks(loadTalks, archive, directory = resolve('.town-data'), readTextRuns) {
  const file = resolve(directory,'expert-talks.json');
  const keyFile = resolve(directory,'expert-host.key');
  // Each session has an independent revision. Only an explicit host request
  // reconstructs the current code. The programme file contains no bearer codes.
  const inviteKey = resolve(directory,'expert-invites.key');
  function codeFor(talk,revision) {
    if (!existsSync(inviteKey)) writeFileSync(inviteKey,randomBytes(32),{mode:0o600,flag:'wx'});
    return 'T-'+createHmac('sha256',readFileSync(inviteKey))
      .update(JSON.stringify([talk.id,talk.end,revision])).digest('base64url').slice(0,24);
  }
  function issue(talk) {
    const revision=randomUUID();
    const code=codeFor(talk,revision);
    talk.invitation={revision,hash:digest(code)};
    return code;
  }
  // Older sessions contain only a hash. They remain valid until explicitly reset.
  const revisionOf=invite=>invite?.revision ?? (invite?'legacy':'');
  function write(data) {
    const tmp = file + '.' + randomUUID();
    writeFileSync(tmp,JSON.stringify(data),{mode:0o600});
    renameSync(tmp,file);
  }
  function install(server) {
    server.middlewares.use(async (req,res,next) => {
      const path=req.url?.split('?')[0];
      const image=path?.match(/\/api\/expert-talks\/([0-9a-f-]{36}-(?:cover|guestAvatar)\.jpg)$/);
      if (req.method==='GET' && image) {
        let data;
        try { data=readFileSync(resolve(directory,image[1])); }
        catch(e) { res.writeHead(e.code==='ENOENT'?404:500); res.end(); return; }
        res.writeHead(200,{'Content-Type':'image/jpeg','X-Content-Type-Options':'nosniff','Cache-Control':'private, max-age=86400'});
        res.end(data);
        return;
      }
      // Only the account endpoint receives the HttpOnly cookie scoped to /api/me.
      const accountHost = path === '/api/me/expert-talks';
      if (!accountHost && !path?.endsWith('/api/expert-talks')) return next();
      const send = (status,data) => { res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'}); res.end(JSON.stringify(data)); };
      try {
        let action;
        if (req.method === 'POST') {
          if (req.headers.origin && new URL(req.headers.origin).host !== req.headers.host) reject(403,'请求来源无效。');
          if (!req.headers['content-type']?.startsWith('application/json')) reject(415,'请求格式无效。');
          const chunks=[]; let bytes=0;
          for await (const chunk of req) {
            bytes+=chunk.length; if (bytes>192*1024+talkImageLimits.cover+talkImageLimits.guestAvatar) reject(413,'内容太长了。');
            chunks.push(chunk);
          }
          try { action=JSON.parse(Buffer.concat(chunks).toString()); } catch { reject(400,'请求格式无效。'); }
          if (!action || typeof action!=='object') reject(400,'请求格式无效。');
        } else if (req.method !== 'GET') reject(405,'不支持此操作。');

        if (accountHost) {
          const account=req.headers.cookie?.match(/(?:^|;\s*)town_account=([a-f0-9]{64})(?:;|$)/)?.[1];
          if ((await accountGrants(account))['guest.session.host']!==true) reject(403,'当前账号没有场次管理权限。');
        }
        mkdirSync(directory,{recursive:true});
        if (!existsSync(keyFile)) writeFileSync(keyFile,newCode()+'\n',{mode:0o600,flag:'wx'});
        const now=Date.now();
        const saved=existsSync(file) ? JSON.parse(readFileSync(file,'utf8')) : undefined;
        const talks=loadTalks(now,saved);
        // Persist added and rescheduled slots once, keeping times stable between polls.
        if (!saved || talks.length!==saved.length || talks.some((t,i)=>t.start!==saved[i].start || t.end!==saved[i].end)) write(talks);
        const token=req.headers.authorization?.replace(/^Bearer /,'') || '';
        const host=accountHost || (token!=='' && digest(token)===digest(readFileSync(keyFile,'utf8').trim()));
        const tokenHash=token && digest(token);
        const guest=token && talks.find(t=>now<t.end && (t.invitation?.hash ?? t.invitation)===tokenHash);
        if (req.headers['x-town-guest']==='1' && (!guest || host)) reject(401,'邀请码无效或场次已结束。');
        if (token && !host && !guest) reject(401,'凭证无效或已到期，请重新进入。');
        const visitorCookie=req.headers.cookie?.match(/(?:^|;\s*)town_talk_visitor=([\da-f-]{36})(?:;|$)/i);
        const visitor=visitorCookie?.[1] ?? randomUUID();
        if (!visitorCookie) res.setHeader('Set-Cookie','town_talk_visitor='+visitor+'; Path=/; HttpOnly; SameSite=Lax; Max-Age=31536000');
        let invitation;
        if (action) {
          const talk=talks.find(t=>t.id===action.talk);
          if (guest && (guest.id!==action.talk || !['answer','feature','like'].includes(action.type))) reject(403,'仅可参与受邀场次的问答。');
          if (action.type==='create') {
            if (!host) reject(403,'仅主持人可开设话题。');
            const {start,end}=action;
            if (!Number.isSafeInteger(start)||!Number.isSafeInteger(end)||!Number.isFinite(new Date(start).getTime())||!Number.isFinite(new Date(end).getTime())||end<=start||end<=now) reject(400,'请设置有效的互动时段。');
            const created={
              id:randomUUID(), title:field(action.title,80), guest:field(action.guest,30),
              affiliation:field(action.affiliation,80),
              guestBio:action.guestBio == null ? undefined : field(action.guestBio,talkIntroLimit),
              summary:action.summary == null ? undefined : field(action.summary,talkIntroLimit),
              start,end,questions:[]
            };
            const media=Object.entries(talkImageLimits).map(([key,limit])=>[key,decodeImage(action[key],limit)]);
            for (const [key,data] of media) {
              if (!data) continue;
              const filename=created.id+'-'+key+'.jpg';
              writeFileSync(resolve(directory,filename),data,{mode:0o600,flag:'wx'});
              created[key]='./api/expert-talks/'+filename;
            }
            invitation=issue(created);
            talks.unshift(created);
          } else {
            if (!talk) reject(404,'找不到这场活动。');
            const question=talk.questions.find(q=>q.id===action.question);
            if (action.type==='invite' || action.type==='viewInvite') {
              if (!host || now>=talk.end) reject(403,'仅授权管理员可管理未结束场次的邀请码。');
              if (action.type==='viewInvite' && talk.invitation) {
                const current=talk.invitation;
                if (!current.revision) reject(409,'旧版邀请码无法回查，如有需要请重置。');
                invitation=codeFor(talk,current.revision);
                if (digest(invitation)!==current.hash) reject(409,'原邀请码已无法查看，请重置。');
              } else {
                if (action.type==='invite' && action.revision!==undefined && action.revision!==revisionOf(talk.invitation))
                  reject(409,'邀请码已有变更，请重新查看。');
                invitation=issue(talk);
                if (action.type==='viewInvite') write(talks);
              }
            } else if (action.type==='feature') {
              if (!(host || (guest?.id===talk.id && now>=talk.start)) || !question?.answer) reject(403,'只能精选已回复的问题。');
              question.featured=action.on===true;
            } else {
              if (now<talk.start || now>=talk.end) reject(409,'本场当前未开放互动。');
              if (action.type==='ask') {
                const id=field(action.question,64);
                if (!talk.questions.some(q=>q.id===id)) talk.questions.unshift({id,author:field(action.author,30),text:field(action.text,300),textRuns:readTextRuns?.(action.textRuns,action.text.trim()),likes:0});
              } else if (!question) reject(404,'问题已不存在。');
              else if (action.type==='like') {
                const voters=question.voters??=[];
                const liked=voters.includes(visitor);
                if (liked!==Boolean(action.on)) {
                  question.voters=liked?voters.filter(v=>v!==visitor):[...voters,visitor];
                  question.likes+=liked?-1:1;
                }
              } else if (action.type==='answer') {
                if (guest?.id!==talk.id) reject(403,'请使用本场认证嘉宾的凭证。');
                if (question.answer) reject(409,'这个问题已经有回复了。');
                question.answer=field(action.text,1200);
                question.answerRuns=readTextRuns?.(action.textRuns,question.answer);
              } else reject(400,'未知操作。');
            }
          }
          if (action.type!=='viewInvite') write(talks);
        }
        send(200,{ now,host,guestTalk:guest?.id??null,guestVolume:guest?talks.length-talks.indexOf(guest):undefined,
          invitation,talks:(guest?[guest]:talks).map(({invitation:secret,questions,...talk})=>({
          ...talk,invitationVersion:host && now<talk.end ? revisionOf(secret) : undefined,
          questions:(now>=talk.end && !host?archive(questions):questions).map(({voters,...question})=>({...question,liked:voters?.includes(visitor)??false}))
        })) });
      } catch (e) { send(e.status??500,{error:e.status?e.message:'暂时无法读取问答，请稍后重试。'}); }
    });
  }
  return {name:'expert-talks',configureServer:install,configurePreviewServer:install};
}
