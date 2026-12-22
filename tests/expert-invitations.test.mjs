import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Readable } from 'node:stream';
import test from 'node:test';
import { expertTalks } from '../server/expert-talks.mjs';

function fixture(t) {
  const directory=mkdtempSync(join(tmpdir(),'town-invites-'));
  t.after(()=>rmSync(directory,{recursive:true,force:true}));
  const now=Date.now();
  const seed=['sample','legacy','past'].map(id=>({
    id, start:now-60000, end:id==='past'?now-1:now+60000, questions:[],
    invitation:id==='legacy'?createHash('sha256').update('old-code').digest('hex'):undefined,
  }));
  const read=name=>readFileSync(join(directory,name),'utf8');
  async function request(status,token,action) {
    // Recreate the middleware between requests to check persistence across restarts.
    let handler,actual,reply;
    expertTalks((_,saved)=>saved??seed,q=>q,directory)
      .configureServer({middlewares:{use:fn=>handler=fn}});
    const req=Readable.from(action?[Buffer.from(JSON.stringify(action))]:[]);
    const headers={'content-type':'application/json'};
    if (token) headers.authorization='Bearer '+token;
    Object.assign(req,{url:'/api/expert-talks',method:action?'POST':'GET',headers});
    await handler(req,{setHeader(){},writeHead:code=>actual=code,end:body=>reply=JSON.parse(body)});
    assert.equal(actual,status,reply.error);
    return reply;
  }
  return {request,read};
}

test('a host can retrieve a code after creation without rotating it or exposing it on the board',async t=>{
  const {request,read}=fixture(t);
  await request(200);
  const host=read('expert-host.key').trim();
  const existing={type:'viewInvite',talk:'sample'};
  await request(403,undefined,existing);
  const sample=(await request(200,host,existing)).invitation;
  assert.ok(sample);
  assert.equal((await request(200,host,existing)).invitation,sample);
  assert.equal((await request(200,sample)).guestTalk,'sample');
  const created=await request(200,host,{type:'create',title:'共读',guest:'苏言',affiliation:'编辑',
    start:Date.now()-1000,end:Date.now()+60000});
  const code=created.invitation;
  const talk=created.talks[0].id;
  const view={type:'viewInvite',talk};
  assert.ok(code);
  assert.ok(!read('expert-talks.json').includes(code));
  for (const token of [undefined,host,code]) {
    const board=await request(200,token);
    assert.ok(!JSON.stringify(board).includes(code));
    if (token!==host) assert.ok(board.talks.every(row=>!row.invitationVersion));
  }
  await request(403,undefined,view);
  await request(403,code,view);
  await request(403,host,{...view,talk:'past'});
  assert.equal((await request(200,host,view)).invitation,code);
  const guest=await request(200,code);
  assert.deepEqual(guest.talks.map(row=>row.id),[talk]);
  assert.equal(guest.guestVolume,created.talks.length);
  const rotate={type:'invite',talk,revision:created.talks[0].invitationVersion};
  const next=(await request(200,host,rotate)).invitation;
  assert.notEqual(next,code);
  await request(401,code);
  await request(409,host,rotate);
  assert.equal((await request(200,host,view)).invitation,next);
  await request(200,next);
});

test('viewing a pre-upgrade invitation never invalidates the existing guest code',async t=>{
  const {request,read}=fixture(t);
  await request(200,'old-code');
  const host=read('expert-host.key').trim();
  await request(409,host,{type:'viewInvite',talk:'legacy'});
  await request(200,'old-code');
  const next=await request(200,host,{type:'invite',talk:'legacy',revision:'legacy'});
  await request(401,'old-code');
  await request(200,next.invitation);
});
