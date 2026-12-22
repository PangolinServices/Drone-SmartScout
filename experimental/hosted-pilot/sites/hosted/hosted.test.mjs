import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {createHostedWorker} from './gate.mjs';
const origin='https://owner-pilot.example.workers.dev';
const clock=Date.UTC(2026,11,20,20);
const cuser=197400001;
const digest=async s=>Buffer.from(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s))).toString('base64url');
function kit(overrides={}){
  const sqlite=new DatabaseSync(':memory:');sqlite.exec(readFileSync(new URL('./test-fixtures/schema.sql',import.meta.url),'utf8'));
  const db={prepare:q=>({bind:(...args)=>({first:async()=>sqlite.prepare(q).get(...args),run:async()=>sqlite.prepare(q).run(...args)})})};
  const seen=[], assets=[], forwarded=[];let now=clock,who=cuser,scopes='',until,expiring;
  const env={HOSTED_FREE_CONFIRMED:'true',HOSTED_ACTIVATE:'true',HOSTED_ORIGIN:origin,GITHUB_OWNER_ID:String(cuser),GITHUB_CLIENT_ID:'synthetic-client',GITHUB_CLIENT_SECRET:'synthetic-client-secret',SCOUT_PILOT_END:new Date(clock+3_600_000).toISOString(),SCOUT_DB:db,ASSETS:{fetch:async r=>{assets.push([r.url,r.method,[...r.headers]]);return new Response(r.method==='HEAD'?null:'mock-gated-asset',{headers:{'content-type':r.url.endsWith('.html')?'text/html':'text/javascript','cache-control':'public,max-age=604800'}})}}};
  const transport=async (target,init)=>{
    assert(init.signal instanceof AbortSignal);
    assert.equal(init.redirect,'manual');
    const u=String(target);seen.push([u,init]);
    if(u==='https://github.com/login/oauth/access_token')return Response.json({access_token:'synthetic-ephemeral-token',token_type:'bearer',scope:scopes,...(expiring!==undefined?{expires_in:28800,refresh_token:expiring,refresh_token_expires_in:15724800}:{})});
    if(u==='https://api.github.com/user')return Response.json({id:who,login:'ignore-me'});
    if(u==='https://api-eu.geoapify.com/v1/geocode/search')return Response.json({results:[]});
    throw Error('unapproved synthetic egress');
  };
  const gate=createHostedWorker({clock:()=>now,fetch:overrides.fetch??transport,
    scout:async (r,e,out)=>{forwarded.push([r,e]);if(until)await until;await out('https://api-eu.geoapify.com/v1/geocode/search',{redirect:'error'});return Response.json({ok:true});}});
  const call=(path='/',method='GET',headers={},body)=>gate.fetch(new Request(origin+path,{method,headers,body}),env);
  const jar=(res,prefix)=>res.headers.getSetCookie().find(c=>c.startsWith(prefix+'=')).split(';')[0];
  const login=async()=>{
    const a=await call('/auth/start','POST',{origin});const u=new URL(a.headers.get('location'));
    return {start:a,u,state:u.searchParams.get('state'),tx:jar(a,'__Host-scout-oauth')};
  };
  const callback=({state,tx},headers={},query='')=>call('/auth/callback?code=synthetic-code&iss=https%3A%2F%2Fgithub.com%2Flogin%2Foauth&state='+state+query,'GET',{cookie:tx,...headers});
  const enable=async()=>{const l=await login();const a=await callback(l);assert.equal(a.status,303);return {a,l,cookie:jar(a,'__Host-scout-session')};};
  return {env,gate,call,jar,sqlite,seen,assets,forwarded,login,callback,enable,clock,transport,
    advance:n=>{now+=n;}, who:x=>{who=x;}, scopes:x=>{scopes=x;},expiring:x=>{expiring=x;},pause:p=>{until=p;}};
}

test('closed by default, denies unauthenticated assets/API/HEAD/aliases and pins HTTPS origin',async()=>{
  const a=kit();a.env.HOSTED_ACTIVATE='false';
  assert.equal((await a.call('/signin')).status,503);
  assert.equal((await a.call('/')).status,503);
  a.env.HOSTED_ACTIVATE='true';
  assert.equal((await a.call('/signin')).status,200);
  assert.equal((await a.call('/')).status,303);
  for(const p of ['/index.html','/world','/world/','/world.html','/_app/immutable/x.js','/manifest.webmanifest','/service-worker.js','/CREDITS.md','/api/scout/v1','/api/other']){
    for(const m of ['GET','HEAD']) {
      const r=await a.call(p,m);assert.equal(r.status,403,p);assert.match(r.headers.get('cache-control'),/no-store/);
    }
  }
  assert.equal((await a.call('/api/scout/v1','POST',{origin,'oai-authenticated-user-id':'github:'+cuser},'{}')).status,403);
  for(const u of ['http://owner-pilot.example.workers.dev/','https://alternate.example.workers.dev/'])assert.equal((await a.gate.fetch(new Request(u),a.env)).status,403);
  assert.equal((await a.call('/signin','GET',{host:'spoof.invalid'})).status,403);
  assert.deepEqual(a.seen,[]);assert.deepEqual(a.assets,[]);
});

test('state and S256 exact callback, numeric GitHub owner only, no token/cookie identity leakage',async()=>{
  const a=kit();const {a:r,l,cookie}=await a.enable();
  assert.equal(l.u.origin,'https://github.com');assert.equal(l.u.pathname,'/login/oauth/authorize');
  assert.equal(l.u.searchParams.get('redirect_uri'),origin+'/auth/callback');assert.equal(l.u.searchParams.get('scope'),'');
  assert.equal(l.u.searchParams.get('code_challenge_method'),'S256');assert.equal(l.u.searchParams.get('response_type'),'code');
  assert.match(l.start.headers.get('set-cookie'),/Secure; HttpOnly; SameSite=Lax; Path=\//);
  const exchange=a.seen[0][1];const post=new URLSearchParams(exchange.body);
  assert.equal(await digest(post.get('code_verifier')),l.u.searchParams.get('code_challenge'));
  assert.equal(post.get('redirect_uri'),origin+'/auth/callback');
  assert.equal(a.seen[1][1].headers.authorization,'Bearer synthetic-ephemeral-token');
  assert.equal(a.seen[1][1].headers['x-github-api-version'],'2026-03-10');
  assert.equal(r.headers.get('location'),'/');assert.doesNotMatch(r.headers.get('set-cookie'),/synthetic|github|\b197400001\b/);
  assert.equal((await a.callback(l)).status,403);
  const tx=a.sqlite.prepare('select count(*) n from hosted_oauth_tx').get();assert.equal(tx.n,0);
  for(const row of a.sqlite.prepare('select * from hosted_owner_session').all())assert.doesNotMatch(JSON.stringify(row),/synthetic|scout-session=/);
  const asset=await a.call('/world?lang=pl','GET',{cookie});assert.equal(asset.status,200);assert.match(asset.headers.get('cache-control'),/no-store/);
  assert.deepEqual(a.assets,[['https://owner-pilot.example.workers.dev/world.html','GET',[]]]);
  assert.equal((await a.call('/service-worker.js','GET',{cookie})).status,403);
  assert.equal((await a.call('/','GET',{cookie:'__Host-scout-session=not-valid; '+cookie})).status,403);
  assert.equal((await a.call('/api/scout/v1','POST',{origin:'https://outside.invalid',cookie},'{}')).status,403);
  const okay=await a.call('/api/scout/v1','POST',{origin,cookie,'content-type':'application/json'},'{}');assert.equal(okay.status,200);
  assert.equal(a.forwarded[0][0].headers.get('cookie'),null);
  assert.equal(a.forwarded[0][0].headers.get('oai-authenticated-user-id'),'github:'+cuser);
  assert.equal(a.forwarded[0][1].SCOUT_OWNER_ID,'github:'+cuser);
  assert.equal(Date.parse(a.forwarded[0][1].SCOUT_PILOT_END),clock+1_800_000);
});

test('wrong account/string ID, elevated grant, bad state/duplicates and replay never receive a session',async()=>{
  const a=kit();assert.equal((await a.call('/auth/start','GET')).status,403);
  assert.equal((await a.call('/auth/start','POST',{origin:'https://outside.invalid'})).status,403);
  let l=await a.login();assert.equal((await a.callback({...l,state:'x'.repeat(43)})).status,403);
  assert.equal((await a.callback(l,{},'&state='+l.state)).status,403);assert.equal(a.seen.length,0);
  a.who(String(cuser));assert.equal((await a.callback(l)).status,403);
  assert.equal((await a.callback(l)).status,403);assert.equal(a.seen.length,2);
  l=await a.login();a.who(cuser+1);assert.equal((await a.callback(l)).status,403);
  l=await a.login();a.who(cuser);a.scopes('repo');assert.equal((await a.callback(l)).status,403);assert.equal(a.seen.length,5);
  assert.equal(a.sqlite.prepare('select count(*) n from hosted_owner_session').get().n,0);
});

test('absolute expiry and same-origin logout revoke future assets and provider egress',async()=>{
  const a=kit();const {cookie}=await a.enable();let release; a.pause(new Promise(r=>{release=r;}));
  const q=a.call('/api/scout/v1','POST',{origin,cookie,'content-type':'application/json'},'{}');
  while(!a.forwarded.length)await new Promise(r=>setTimeout(r,1));
  assert.equal((await a.call('/auth/logout','POST',{origin:'https://outside.invalid',cookie})).status,403);
  const out=await a.call('/auth/logout','POST',{origin,cookie});assert.equal(out.status,303);
  assert.equal(out.headers.get('clear-site-data'),'"cache"');assert.match(out.headers.get('set-cookie'),/Max-Age=0/);
  release();assert.equal((await q).status,503);assert.equal(a.seen.length,2);
  assert.equal((await a.call('/world','GET',{cookie})).status,403);
  const b=kit();const signed=await b.enable();b.advance(1_800_000);assert.equal((await b.call('/world','GET',{cookie:signed.cookie})).status,403);
  b.advance(1_800_000);assert.equal((await b.call('/signin')).status,503);
});

test('GitHub never gets a stale verifier, and an encoded service-worker alias is never fetched',async()=>{
  const a=kit();const stale=await a.login();a.advance(600_000);assert.equal((await a.callback(stale)).status,403);assert.equal(a.seen.length,0);
  const {cookie}=await a.enable();
  for(const p of ['/service%2dworker.js','/%73ervice-worker.js','/folder/service-worker.js','///service-worker.js','/service-worker.js?lang=pl'])assert.equal((await a.call(p,'GET',{cookie})).status,403,p);
  assert.equal(a.assets.length,0);
  const signin=await a.call('/signin');assert.match(signin.headers.get('content-security-policy'),/form-action 'self' https:\/\/github\.com/u);
});


test('documented expiring zero-scope GitHub OAuth sign-in uses only the bearer credential and never retains or forwards its refresh companion',async()=>{
  const a=kit(), unused='synthetic-refresh-companion-do-not-retain';
  a.expiring(unused);
  const {a:response,cookie}=await a.enable();
  assert.equal(response.status,303);assert.match(cookie,/^__Host-scout-session=/);
  assert.deepEqual(a.seen.map(([url])=>url),['https://github.com/login/oauth/access_token','https://api.github.com/user']);
  assert.equal(a.seen[1][1].headers.authorization,'Bearer synthetic-ephemeral-token');
  assert.doesNotMatch(JSON.stringify(a.seen),new RegExp(unused));
  assert.doesNotMatch(JSON.stringify(response.headers.getSetCookie()),new RegExp(unused));
  assert.equal(a.sqlite.prepare('select count(*) n from hosted_oauth_tx').get().n,0);
  const sessions=a.sqlite.prepare('select * from hosted_owner_session').all();assert.equal(sessions.length,1);
  assert.doesNotMatch(JSON.stringify(sessions),/synthetic-(refresh|ephemeral)/u);
});
test('an expiring response does not relax rejection of nonempty/missing scopes or of an invalid token response',async()=>{
  for(const scope of ['read:user',undefined]){
    const a=kit();a.expiring('synthetic-unused-refresh');a.scopes(scope);const login=await a.login();
    const response=await a.callback(login);assert.equal(response.status,403);
    assert.deepEqual(a.seen.map(([url])=>url),['https://github.com/login/oauth/access_token']);
    assert.equal(a.sqlite.prepare('select count(*) n from hosted_owner_session').get().n,0);
  }
  const bad=kit();bad.expiring(15);const login=await bad.login();assert.equal((await bad.callback(login)).status,503);
  assert.equal(bad.seen.length,1);
});

test('RFC 9207: success requires exactly one code, state, and exact published GitHub issuer before consuming the transaction',async()=>{
  const a=kit(), l=await a.login(), I='https://github.com/login/oauth', ix=encodeURIComponent(I), C='synthetic-code', S=l.state;
  const valid='state='+S+'&iss='+ix+'&code='+C;
  const cases=[
    ['GET','code='+C+'&state='+S],['GET','iss='+ix+'&code='+C],['GET','iss='+ix+'&state='+S],
    ['GET','code='+C+'&state='+S+'&iss='],['GET','code='+C+'&state='+S+'&iss=https%3A%2F%2Fgithub.com'],
    ['GET','code='+C+'&state='+S+'&iss='+encodeURIComponent(I+'/')],['GET','code='+C+'&state='+S+'&iss='+encodeURIComponent(I.toUpperCase())],
    ['GET','code='+C+'&state='+S+'&iss='+encodeURIComponent('https://github.example/login/oauth')],
    ['GET','code='+C+'&state='+S+'&iss='+encodeURIComponent('http://github.com/login/oauth')],
    ['GET','code='+C+'&state='+S+'&iss='+encodeURIComponent(ix)],['GET',valid+'&iss='+ix],
    ['GET',valid+'&state='+S],['GET',valid+'&code='+C],['GET',valid+'&error=access_denied'],
    ['GET',valid+'&extra=x'],['GET','code%2Ciss=x&state='+S],['GET','code='+C+'&iss%2Cstate=x'],
    ['GET','code='+C+'&state='+S+'&ISS='+ix],['GET','code=&state='+S+'&iss='+ix],['POST',valid],
  ];
  for(const [method,query] of cases){
    const res=await a.call('/auth/callback?'+query,method,{cookie:l.tx});assert.equal(res.status,403);
    assert.deepEqual(await res.json(),{state:'error',code:'denied'});assert.deepEqual(a.seen,[]);
    assert.equal(a.sqlite.prepare('select count(*) n from hosted_oauth_tx').get().n,1);
    assert.equal(a.sqlite.prepare('select count(*) n from hosted_owner_session').get().n,0);
  }
  const ok=await a.call('/auth/callback?'+valid,'GET',{cookie:l.tx});assert.equal(ok.status,303);
  assert.deepEqual(a.seen.map(([url])=>url),['https://github.com/login/oauth/access_token','https://api.github.com/user']);
  assert.equal((await a.call('/auth/callback?'+valid,'GET',{cookie:l.tx})).status,403);
});
