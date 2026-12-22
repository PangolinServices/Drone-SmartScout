import * as oauth from 'oauth4webapi';

const gh={issuer:'https://github.com/login/oauth',authorization_response_iss_parameter_supported:true,authorization_endpoint:'https://github.com/login/oauth/authorize',token_endpoint:'https://github.com/login/oauth/access_token'};
const ghUser='https://api.github.com/user';
const apiPath='/api/scout/v1', cb='/auth/callback', tx='__Host-scout-oauth', sess='__Host-scout-session';
const dateLimit=Date.UTC(2027,0,31), txMs=600_000, sessMs=1_800_000;
const opaque=/^[A-Za-z0-9_-]{43}$/u, id=/^[1-9]\d{0,15}$/u;
const principal=x=>'github:'+x;
const safeReply={'cache-control':'private, no-store, max-age=0','vary':'Cookie','x-content-type-options':'nosniff',
  'referrer-policy':'same-origin','x-robots-tag':'noindex, nofollow','x-frame-options':'DENY','content-security-policy':"worker-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'"};
const cookies=(headers,name,value,ms)=>headers.append('set-cookie',`${name}=${value}; Secure; HttpOnly; SameSite=Lax; Path=/; Max-Age=${Math.max(0,Math.floor(ms/1000))}`);
const fail=(status=403)=>Response.json({state:'error',code:status===503?'unavailable':status===429?'limited':'denied'},{status,headers:safeReply});
function redirect(location,change){const h=new Headers(safeReply);h.set('location',location);change?.(h);return new Response(null,{status:303,headers:h});}
const loginForm='<main><h1>Private Drone SmartScout pilot</h1><p>Only the configured GitHub owner can enter.</p><form method="post" action="/auth/start"><button>Sign in with GitHub</button></form></main>';
const logoutForm='<aside aria-label="Private pilot"><form method="post" action="/auth/logout"><button>Sign out</button></form><small>Private pilot · online only</small></aside>';
function signIn(authenticated){return new Response('<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Private Drone SmartScout</title>'+ (authenticated?'<main><h1>Private Drone SmartScout pilot</h1><p><a href="/">Open SmartScout</a></p>'+logoutForm+'</main>':loginForm)+'</html>',{headers:{...safeReply,'content-type':'text/html; charset=utf-8',...(!authenticated?{'content-security-policy':safeReply['content-security-policy']+' https://github.com'}:{})}});}
function pickCookie(req,name){
  const header=req.headers.get('cookie');if(!header)return undefined;if(header.length>8192)return null;
  const matching=header.split(';').map(x=>x.trim()).filter(x=>x.startsWith(name+'='));
  if(!matching.length)return undefined;
  const v=matching[0].slice(name.length+1);
  return matching.length===1&&opaque.test(v)?v:null;
}
const bytes=new TextEncoder();
const digest=async token=>btoa(String.fromCharCode(...new Uint8Array(await crypto.subtle.digest('SHA-256',bytes.encode(token))))).replace(/\+/gu,'-').replace(/\//gu,'_').replace(/=+$/u,'');
const originFrom=raw=>{
  if(typeof raw!=='string')return;
  try{const u=new URL(raw);return raw===u.origin&&u.protocol==='https:'&&/^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.workers\.dev$/u.test(u.hostname)&&!u.port?u.origin:undefined;}catch{return undefined;}
};
function settings(env,clock){
  const origin=originFrom(env.HOSTED_ORIGIN), owner=env.GITHUB_OWNER_ID, end=Date.parse(env.SCOUT_PILOT_END??'');
  if(env.HOSTED_FREE_CONFIRMED!=='true'||env.HOSTED_ACTIVATE!=='true'||!origin||!id.test(owner??'')||!Number.isSafeInteger(Number(owner))||
    typeof env.GITHUB_CLIENT_ID!=='string'||!env.GITHUB_CLIENT_ID||typeof env.GITHUB_CLIENT_SECRET!=='string'||!env.GITHUB_CLIENT_SECRET||
    !env.SCOUT_DB||!env.ASSETS||!/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{3})?Z$/u.test(env.SCOUT_PILOT_END??'')||!(end>clock()&&end<=dateLimit))return;
  return {origin,owner,end,client:{client_id:env.GITHUB_CLIENT_ID},secret:env.GITHUB_CLIENT_SECRET,db:env.SCOUT_DB,asset:env.ASSETS};
}
const sql={
  txClean:'DELETE FROM hosted_oauth_tx WHERE expires_at<=?',
  txAdd:'INSERT INTO hosted_oauth_tx (browser_hash,state,verifier,expires_at) SELECT ?,?,?,? WHERE (SELECT COUNT(*) FROM hosted_oauth_tx)<24 RETURNING browser_hash',
  txUse:'DELETE FROM hosted_oauth_tx WHERE browser_hash=? AND state=? AND expires_at>? RETURNING verifier, expires_at',
  sessClean:'DELETE FROM hosted_owner_session WHERE expires_at<=?',
  sessAdd:'INSERT INTO hosted_owner_session (session_hash,principal,expires_at) SELECT ?,?,? WHERE (SELECT COUNT(*) FROM hosted_owner_session)<6 RETURNING session_hash',
  sessFind:'SELECT expires_at FROM hosted_owner_session WHERE session_hash=? AND principal=? AND expires_at>?',
  sessDelete:'DELETE FROM hosted_owner_session WHERE session_hash=? AND principal=?',
};
const apply=(db,key,...values)=>db.prepare(sql[key]).bind(...values);
const samePost=(r,o)=>r.method==='POST'&&r.headers.get('origin')===o&&(!r.headers.has('sec-fetch-site')||r.headers.get('sec-fetch-site')==='same-origin');
// GitHub advertises RFC 9207 issuer support. Compare the decoded identifier literally before touching the one-use transaction.
const githubCallback=({searchParams:q})=>q.size===3&&q.has('code')&&q.has('state')&&q.get('iss')===gh.issuer;
function safeResponse(response){
  const h=new Headers(response.headers);
  for(const name of ['set-cookie','age','etag','last-modified','access-control-allow-origin','access-control-allow-credentials','access-control-allow-headers','access-control-allow-methods','access-control-expose-headers'])h.delete(name);
  for(const [name,value] of Object.entries(safeReply))h.set(name,value);
  return new Response(response.body,{status:response.status,headers:h});
}
async function boundedBody(response,limit){
  const n=response.headers.get('content-length');if(n!==null&&(!/^\d+$/u.test(n)||Number(n)>limit)||!response.body)throw Error('invalid upstream length');
  const reader=response.body.getReader(), chunks=[];let total=0;
  try{while(true){const {done,value}=await reader.read();if(done)break;total+=value.byteLength;if(total>limit){await reader.cancel();throw Error('invalid upstream length');}chunks.push(value);}}
  finally{reader.releaseLock();}
  const all=new Uint8Array(total);let offset=0;for(const c of chunks){all.set(c,offset);offset+=c.byteLength;}return all;
}
const providerPath=new Set(['/v1/geocode/search','/v2/place-details','/v2/places','/v1/isoline']);
function allowedScoutURL(target){
  const u=new URL(String(target));
  return !u.username&&!u.password&&!u.hash&&((u.origin==='https://api-eu.geoapify.com'&&providerPath.has(u.pathname))||u.href==='https://api.groq.com/openai/v1/chat/completions');
}
export function createHostedWorker({clock=Date.now,fetch:transport=globalThis.fetch,scout,addLogout}={}){
  return {async fetch(request,env){
    const u=new URL(request.url), p=u.pathname;
    if(p==='/auth/callback'&&u.search.length>4096)return fail();
    const configuredOrigin=originFrom(env.HOSTED_ORIGIN);if(configuredOrigin&&(u.origin!==configuredOrigin||request.headers.has('host')&&request.headers.get('host')!==u.host))return fail();
    const c=settings(env,clock);if(!c)return fail(503);
    // Never use a client-supplied identity assertion, even with a valid session.
    if(request.headers.has('oai-authenticated-user-id'))return fail();
    const remaining=end=>{const ms=end-clock();if(!(ms>0))throw Error('pilot or session ended');return ms;};
    async function external(target,init,end){
      const limit=AbortSignal.timeout(Math.min(remaining(end),8000));
      const signal=AbortSignal.any([request.signal,limit,...(init?.signal?[init.signal]:[])]);
      signal.throwIfAborted();remaining(end);
      // Manual works on the pinned Workers date. Do not follow, read, or forward any 3xx reply.
      const response=await transport(target,{...init,signal,redirect:'manual',cache:'no-store'});
      if(response.status>=300&&response.status<400)throw Error('upstream redirect refused');
      signal.throwIfAborted();remaining(end);return response;
    }
    const current=(key)=>apply(c.db,'sessFind',key,principal(c.owner),clock()).first();
    try{
      if(p==='/auth/start'){
        if(u.search||!samePost(request,c.origin))return fail();
        const state=oauth.generateRandomState(), verifier=oauth.generateRandomCodeVerifier(), key=oauth.generateRandomState();
        const challenge=await oauth.calculatePKCECodeChallenge(verifier), browser=await digest(key), now=clock();
        const end=Math.min(c.end,now+txMs);remaining(end);
        await apply(c.db,'txClean',now).run();
        if(!await apply(c.db,'txAdd',browser,state,verifier,end).first())return fail(429);
        remaining(end);
        const a=new URL(gh.authorization_endpoint);
        a.search=new URLSearchParams({response_type:'code',client_id:c.client.client_id,redirect_uri:c.origin+cb,scope:'',state,code_challenge:challenge,code_challenge_method:'S256'}).toString();
        return redirect(a.href,h=>cookies(h,tx,key,end-clock()));
      }
      if(p===cb){
        if(request.method!=='GET'||!githubCallback(u))return fail();
        const key=pickCookie(request,tx), state=u.searchParams.get('state'), code=u.searchParams.get('code');
        if(!key||!opaque.test(state??'')||!code||!/^[A-Za-z0-9._~-]{1,512}$/u.test(code))return fail();
        const txHash=await digest(key);
        const record=await apply(c.db,'txUse',txHash,state,clock()).first();
        if(!record?.verifier||!(record.expires_at>clock()))return fail();
        const flowEnd=Math.min(c.end,record.expires_at);
        const params=oauth.validateAuthResponse(gh,c.client,u,state);
        const raw=await oauth.authorizationCodeGrantRequest(gh,c.client,oauth.ClientSecretPost(c.secret),params,c.origin+cb,record.verifier,{
          [oauth.customFetch]:async (target,init)=>{
            if(String(target)!==gh.token_endpoint)return Promise.reject(Error('invalid OAuth endpoint'));
            const r=await external(target,init,flowEnd);const body=await boundedBody(r,16*1024);remaining(flowEnd);
            return new Response(body,{status:r.status,headers:r.headers});
          }
        });
        // An expiring GitHub grant may include a refresh companion. Only keep the bearer needed for this one identity lookup.
        const {access_token:accessToken, token_type:type, scope, id_token:idToken}=await oauth.processAuthorizationCodeResponse(gh,c.client,raw);
        if(type!=='bearer'||scope!==''||idToken!==undefined||accessToken.length>1024)return fail();
        const user=await external(ghUser,{method:'GET',headers:{accept:'application/vnd.github+json','x-github-api-version':'2026-03-10','user-agent':'Drone-SmartScout-Private-Pilot',authorization:'Bearer '+accessToken}},flowEnd);
        if(user.status!==200)return fail();
        const profile=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(await boundedBody(user,32*1024)));
        remaining(flowEnd);
        if(!Number.isSafeInteger(profile?.id)||profile.id<=0||String(profile.id)!==c.owner)return fail();
        const token=oauth.generateRandomState(), tokenHash=await digest(token), now=clock(), expires=Math.min(c.end,now+sessMs);
        remaining(expires);
        await apply(c.db,'sessClean',now).run();
        if(!await apply(c.db,'sessAdd',tokenHash,principal(c.owner),expires).first())return fail(429);
        remaining(expires);
        return redirect('/',h=>{cookies(h,tx,'',0);cookies(h,sess,token,expires-clock());h.set('referrer-policy','no-referrer');});
      }
      const token=pickCookie(request,sess); if(token===null)return fail();
      const key=token?await digest(token):undefined;
      if(p==='/auth/logout'){
        if(u.search||!samePost(request,c.origin)||!key)return fail();
        await apply(c.db,'sessDelete',key,principal(c.owner)).run();
        return redirect('/signin',h=>{cookies(h,sess,'',0);cookies(h,tx,'',0);h.set('clear-site-data','"cache"');});
      }
      const who=key?await current(key):undefined;
      const expires=Math.min(c.end,who?.expires_at??0);
      if(p==='/signin'&&request.method==='GET'&&!u.search)return signIn(expires>clock());
      if(!(expires>clock()))return p==='/'&&request.method==='GET'?redirect('/signin'):fail();
      if(p===apiPath){
        if(u.search||!samePost(request,c.origin)||!scout)return fail();
        const internal=new Headers(request.headers);internal.delete('cookie');internal.delete('authorization');internal.set('oai-authenticated-user-id',principal(c.owner));
        const providerFetch=async (target,init)=>{
          if(!allowedScoutURL(target)||!(await current(key))?.expires_at)throw Error('closed provider access');
          return external(target,init,expires);
        };
        const response=await scout(new Request(request,{headers:internal}),{...env,SCOUT_HOST_FREE_CONFIRMED:'true',SCOUT_OWNER_ID:principal(c.owner),SCOUT_PILOT_END:new Date(expires).toISOString()},providerFetch);
        if(!(await current(key))?.expires_at||!(expires>clock()))return fail(503);
        return response?safeResponse(response):fail(503);
      }
      if(/^\/(?:api|auth)(?:\/|$)/u.test(p)||request.method!=='GET'&&request.method!=='HEAD'||/^\/(?:[^/]+\/)*service-worker(?:[./-]|$)/iu.test(p))return fail();
      if(p==='/world/')return redirect('/world'+u.search);
      const assetPath=p==='/'?'/index.html':p==='/world'?'/world.html':p;
      if(!/^(?:\/[A-Za-z0-9._-]+)+$/u.test(assetPath))return fail();
      const r=await c.asset.fetch(new Request(c.origin+assetPath,{method:request.method,redirect:'manual'}));
      if(!r||r.status>=300&&r.status<400||!(expires>clock()))return fail();
      const protectedResponse=safeResponse(r);
      return request.method==='GET'&&r.headers.get('content-type')?.startsWith('text/html')&&addLogout?addLogout(protectedResponse,logoutForm):protectedResponse;
    }catch{return fail(503);}
  }};
}
