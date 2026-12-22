"""Reviewable, standard-library-only staging for an existing, dark pilot Worker."""
import base64, datetime, hashlib, http.client, json, os, re, resource, ssl, sys, time
from pathlib import Path

HERE = Path(__file__).resolve().parent
LIMIT = 240 * 1024  # existing API readback is bounded at 1 MiB
DIGEST = r'[0-9a-f]{64}'
HEX=r'[0-9a-f]{32}'
UID=r'[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}'
class Hold(Exception):pass
class Uncertain(Exception):pass
def ck(ok,why):
 if not ok:raise Hold(why)
def uid(v):return isinstance(v,str) and re.fullmatch(UID,v) is not None
def WID(w):
 ck(isinstance(w,str) and re.fullmatch(HEX,w),'WORKER_ID')
 return API+'workers/'+w
def VER(w,v):
 ck(v=='latest' or uid(v),'VERSION_ID')
 return WID(w)+'/versions/'+v+'?include=modules,sourcemaps'
def sha(b):return hashlib.sha256(b).hexdigest()
def pairs(items):
 d=dict(items);ck(len(d)==len(items),'DUPLICATE_FIELD');return d
def digest_obj(obj):return sha(json.dumps(obj,sort_keys=True,allow_nan=False,separators=(',',':')).encode())
def validate_worker(w,wid=None):
 ck(isinstance(w,dict) and w.get('name')==NAME,'WORKER_NAME')
 ck(wid is None or w.get('id')==wid,'WORKER_ID_CHANGED')
 WID(w.get('id')); s=w.get('subdomain',{})
 refs=w.get('references')
 ck(isinstance(refs,dict) and all(type(rows) is list and rows == [] for rows in refs.values()),'UNEXPECTED_REFERENCES')
 ck(s.get('enabled') is False and s.get('previews_enabled') is False,'URL_FLAGS')
 ck(w.get('logpush',False) is False and w.get('tail_consumers',[])==[] and w.get('streaming_tail_consumers',[])==[],'LOGGING')
 for k in ('observability',):
  o=w.get(k,{})
  ck(isinstance(o,dict) and o.get('enabled',False) is False and all(o.get(f,{}).get('enabled',False) is False for f in ('logs','traces','issues')),'OBSERVABILITY')
 return w['id'],digest_obj({k:v for k,v in w.items() if k!='updated_on'})
def deployment(d):
 data=d.get('deployments')
 ck(isinstance(data,list) and len(data)>0,'DEPLOYMENT_LIST')
 top=data[0]; rows=top.get('versions')
 ck(uid(top.get('id')) and isinstance(rows,list) and len(rows)==1 and rows[0].get('percentage')==100 and uid(rows[0].get('version_id')),'ACTIVE_DEPLOYMENT')
 return rows[0]['version_id'],digest_obj(top)
def version(v,wanted,version_id=None):
 ck(isinstance(v,dict) and uid(v.get('id')) and (version_id is None or v['id']==version_id),'VERSION')
 ck(v.get('urls')==[],'VERSION_URLS')
 ck(type(v.get('number')) is int and v['number']>0,'VERSION_NUMBER')
 ck(v.get('compatibility_date')=='2026-12-10' and v.get('compatibility_flags',[])==[],'COMPATIBILITY')
 mods=v.get('modules');ck(isinstance(mods,list) and len(mods)==1,'MODULES')
 m=mods[0];ck(set(m)=={'name','content_type','content_base64'} and m['name']==v.get('main_module') and isinstance(m['name'],str) and re.fullmatch(r'[A-Za-z0-9_-]+\.(js|mjs)',m['name']) and m['content_type']=='application/javascript+module','MODULE_SHAPE')
 ck(sha(base64.b64decode(m['content_base64'],validate=True))==wanted,'MODULE_DIGEST')
 assets=v.get('assets',{}); conf=assets.get('config',{})
 ck(conf.get('run_worker_first') is True and conf.get('base_path','/')=='/' and conf.get('html_handling')=='none' and conf.get('not_found_handling')=='none','ASSET_ROUTING')
 bindings=v.get('bindings');ck(isinstance(bindings,list) and len(bindings)==len(V)+3,'BINDING_COUNT')
 bd={b['name']:b for b in bindings}
 ck(set(bd)==set(V)|{'SCOUT_DB','ASSETS','GITHUB_CLIENT_SECRET'},'BINDING_NAMES')
 ck(all(bd[k]=={'type':'plain_text','name':k,'text':val} for k,val in V.items()),'VARIABLES')
 ck(bd['GITHUB_CLIENT_SECRET']=={'name':'GITHUB_CLIENT_SECRET','type':'secret_text'},'SECRET_METADATA')
 ck(bd['ASSETS']=={'name':'ASSETS','type':'assets'},'ASSETS_BINDING')
 b=bd['SCOUT_DB']
 ck(b.get('type')=='d1' and b.get('database_id')==DB and set(b)<=set(['type','name','database_id','id']) and b.get('id',DB)==DB,'DB_BINDING')
 # Compare inherited non-code configuration, minus nonsemantic version metadata.
 skip={'annotations','id','number','created_on','updated_on','author_id','author_email','urls','modules','bindings','assets','source','startup_time_ms'}
 cfg={k:x for k,x in v.items() if k not in skip}
 if v.get('env') is not None:
  env=v['env']
  ck(isinstance(env,dict) and all(n in bd and val=={k:x for k,x in bd[n].items() if k!='name'} for n,val in env.items()),'ENV_PROJECTION')
 cfg['bindings']=bd;cfg['assets']={k:x for k,x in assets.items() if k!='jwt'} # grant opaque, not a byte identity
 return dict(id=v['id'],number=v['number'],config=digest_obj(cfg),modname=m['name'],modtype=m['content_type'])

def inputs(raw, manifest):
 """Validate all operator inputs before assembling a fixed API path or sending a token."""
 global NAME, DB, V, API, WNAME, DEP, M
 t=json.loads(raw,object_pairs_hook=pairs)
 ck(type(t) is dict and set(t)=={'account','worker','database','origin','owner','client','deadline'},'TARGET_FIELDS')
 ck(all(isinstance(x,str) for x in t.values()),'TARGET_TYPES')
 ck(re.fullmatch(HEX,t['account']) and uid(t['database']),'ACCOUNT_FORMAT')
 ck(re.fullmatch(r'[a-z0-9][a-z0-9-]{0,62}',t['worker']),'NAME_FORMAT')
 ck(re.fullmatch(r'https://'+re.escape(t['worker'])+r'\.[a-z0-9][a-z0-9-]{0,62}\.workers\.dev',t['origin']),'ORIGIN_FORMAT')
 ck(re.fullmatch(r'[1-9][0-9]{0,19}',t['owner']) and re.fullmatch(r'[0-9A-Za-z]{10,40}',t['client']),'OAUTH_FORMAT')
 ck(re.fullmatch(r'[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}Z',t['deadline']),'DEADLINE_FORMAT')
 deadline=datetime.datetime.strptime(t['deadline'],'%Y-%m-%dT%H:%M:%SZ').replace(tzinfo=datetime.timezone.utc)
 ck(datetime.datetime.now(datetime.timezone.utc)<deadline,'PILOT_EXPIRED')
 NAME,DB=t['worker'],t['database']
 API='/client/v4/accounts/'+t['account']+'/workers/'
 WNAME=API+'workers/'+NAME;DEP=API+'scripts/'+NAME+'/deployments'
 V={'HOSTED_ORIGIN':t['origin'],'HOSTED_ACTIVATE':'true','HOSTED_FREE_CONFIRMED':'true','SCOUT_PILOT_END':t['deadline'],'SCOUT_ENABLED':'false','SCOUT_MAP_CREDIT_CAP':'0','SCOUT_AI_CALL_CAP':'0','GITHUB_CLIENT_ID':t['client'],'GITHUB_OWNER_ID':t['owner']}
 M=json.loads(manifest,object_pairs_hook=pairs)
 hs=('active_id_sha256','previous_id_sha256','active_code_sha256','previous_code_sha256','module_sha256')
 ck(type(M) is dict and set(M)==set(hs)|{'schema','source','active_to_previous_number','module_size'},'MANIFEST_FIELDS')
 ck(type(M['schema']) is int and M['schema']==1 and M['source']=='reviewed-file','MANIFEST_SCHEMA')
 ck(all(isinstance(M[k],str) and re.fullmatch(DIGEST,M[k]) for k in hs),'MANIFEST_HASHES')
 gap=M['active_to_previous_number']
 ck(type(gap) is int and 0<=gap<=98 and (gap==0)==(M['active_id_sha256']==M['previous_id_sha256']),'MANIFEST_GAP')
 ck(gap or M['active_code_sha256']==M['previous_code_sha256'],'MANIFEST_PREVIOUS')
 ck(M['module_sha256'] not in (M['previous_code_sha256'],M['active_code_sha256']),'MANIFEST_DUPLICATE')
 ck(type(M['module_size']) is int and 1<=M['module_size']<=LIMIT,'MANIFEST_SIZE')

def payload():
 p=HERE/'release-entry.js'
 ck(not p.is_symlink() and p.is_file() and p.stat().st_size==M['module_size'],'TRACKED_PAYLOAD')
 return p.read_bytes()

def stage(call,data,now=time.monotonic):
 ck(len(data)==M['module_size'] and sha(data)==M['module_sha256'],'PAYLOAD')
 start=now()
 w,ws=validate_worker(call('GET',WNAME))
 def check():
  _,state=validate_worker(call('GET',WID(w)),w);ck(ws==state,'WORKER_CHANGED')
  act,dep=deployment(call('GET',DEP));ck(sha(act.encode())==M['active_id_sha256'],'ACTIVE_ID')
  active=version(call('GET',VER(w,act)),M['active_code_sha256'],act)
  raw=call('GET',VER(w,'latest'));lid=raw.get('id');ck(uid(lid),'LATEST_ID')
  was_base=sha(lid.encode())==M['previous_id_sha256']
  digest=M['previous_code_sha256'] if was_base else M['module_sha256']
  latest=version(raw,digest,lid)
  ck(latest==version(call('GET',VER(w,lid)),digest,lid),'PINNED_READ')
  ck(active['number']+M['active_to_previous_number']+(not was_base)==latest['number'] and all(active[k]==latest[k] for k in ('config','modname','modtype')),'BASE_INHERITANCE')
  return active,latest,dep,was_base
 active,v,dep,was_base=check()
 mid=now()
 ck(check()==(active,v,dep,was_base),'CONCURRENT_CHANGE')
 end=now();ck(0<=end-start<=90 and 0<=end-mid<=20,'RECHECK_TIMEOUT')
 if not was_base:return 'already staged',sha(v['id'].encode())
 ck(datetime.datetime.now(datetime.timezone.utc).isoformat(timespec='seconds').replace('+00:00','Z') < V['SCOUT_PILOT_END'],'PILOT_EXPIRED')
 body={'modules':[{'name':v['modname'],'content_type':v['modtype'],'content_base64':base64.b64encode(data).decode('ascii')}]}
 try:
  result=call('PATCH',WID(w)+'/versions/latest?deploy=false',body)
  new=result.get('id');ck(uid(new) and new not in (active['id'],v['id']),'RECEIPT')
  # Validate the new immutable ID, latest pointer, inherited configuration and original deployment.
  active2,v2,dep2,was_base2=check()
  ck(not was_base2 and v2['id']==new and dep2==dep and active2==active and v2['number']==v['number']+1,'POSTCHECK')
  _,after=validate_worker(call('GET',WID(w)),w);ck(ws==after,'WORKER_CHANGED')
  ck(deployment(call('GET',DEP))==(active['id'],dep),'DEPLOYMENT_CHANGED')
  return 'verified inactive',sha(new.encode())
 except BaseException:raise Uncertain() from None
def transport(token):
 host='api.cloudflare.com'
 ctx=ssl.SSLContext(ssl.PROTOCOL_TLS_CLIENT);ctx.load_default_certs();ctx.minimum_version=ssl.TLSVersion.TLSv1_2
 ck(ctx.check_hostname and ctx.verify_mode==ssl.CERT_REQUIRED and not getattr(ctx,'keylog_filename',None),'TLS')
 def call(method,path,body=None):
  ar=re.escape(API+'workers/')+r'[0-9a-f]{32}'
  write=method=='PATCH' and re.fullmatch(ar+r'/versions/latest\?deploy=false',path) and type(body)==dict and set(body)=={'modules'}
  read=method=='GET' and body is None and (path in (WNAME,DEP) or re.fullmatch(ar+r'(?:/versions/(?:latest|'+UID+r')\?include=modules,sourcemaps)?',path))
  ck(read or write,'REQUEST_SCOPE')
  conn=http.client.HTTPSConnection(host,443,context=ctx,timeout=10)
  try:
   headers={'Authorization':'Bearer '+token,'Accept':'application/json','Accept-Encoding':'identity','Connection':'close'}
   data=json.dumps(body,separators=(',',':')).encode('ascii') if write else None
   if write:headers['Content-Type']='application/merge-patch+json'
   conn.request(method,path,body=data,headers=headers)
   res=conn.getresponse();ck(200<=res.status<300,'HTTP_'+str(res.status))
   ck((res.getheader('Content-Encoding') or 'identity')=='identity','ENCODING')
   raw=res.read(1024*1024+1);ck(len(raw)<=1024*1024,'RESPONSE_SIZE')
   reply=json.loads(raw,object_pairs_hook=pairs,parse_constant=lambda k:ck(False,'NONFINITE'))
   ck(reply.get('success') is True and not reply.get('errors') and isinstance(reply.get('result'),dict),'API_RESPONSE')
   return reply['result']
  finally:conn.close()
 return call

def main():
 try:
  ck(sys.flags.isolated and sys.flags.no_site,'ISOLATED_PYTHON')
  ck(len(sys.argv)==1,'MODE')
  ck(not any(os.environ.get(k) for k in ('SSLKEYLOGFILE','SSL_CERT_FILE','SSL_CERT_DIR','HTTP_PROXY','HTTPS_PROXY','ALL_PROXY','http_proxy','https_proxy','all_proxy','RUNNER_DEBUG','ACTIONS_STEP_DEBUG','ACTIONS_RUNNER_DEBUG')),'RUNNER_ENV')
  resource.setrlimit(resource.RLIMIT_CORE,(0,0))
  inputs(os.environ.pop('SCOUT_TARGET',''),(HERE/'release.json').read_text(encoding='ascii'))
  data=payload()
  token=os.environ.pop('SCOUT_TOKEN','')
  ck(re.fullmatch(r'[A-Za-z0-9_.-]{20,1024}',token) is not None,'TOKEN_FORMAT')
  status,commitment=stage(transport(token),data)
  print('Result:',status,'; version-ID commitment:',commitment)
  return 0
 except Uncertain:
  print('STOP: outcome or readback uncertain. No retry. Inspect version history and deployment before a new dispatch.')
  return 2
 except Hold as err:
  # Only locally defined codes may be printed. Never emit response bodies or arbitrary exceptions.
  code=err.args[0]
  print('Stopped before mutation:',code if isinstance(code,str) and re.fullmatch(r'[A-Z_0-9]{1,34}',code) else 'PREFLIGHT')
  return 1
 except BaseException:
  print('Stopped before mutation: unexpected preflight data/response. No raw diagnostics.')
  return 1

if __name__=='__main__':sys.exit(main())
