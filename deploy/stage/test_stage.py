"""Synthetic inputs only. Never contacts a provider."""

import os, json, unittest, base64, importlib.util, tempfile
from pathlib import Path
from unittest.mock import patch
spec=importlib.util.spec_from_file_location('scout_stage',Path(__file__).with_name('stage.py'))
r=importlib.util.module_from_spec(spec);spec.loader.exec_module(r)
A='aaaaaaaa-1111-4111-8111-111111111111'
L='bbbbbbbb-1111-4111-8111-111111111111'
B='cccccccc-1111-4111-8111-111111111111'
D='dddddddd-1111-4111-8111-111111111111'
W='a'*32
def target():return dict(account='b'*32,worker='test-pilot',database='eeeeeeee-1111-4111-8111-111111111111',origin='https://test-pilot.example.workers.dev',client='mockClient1234',owner='12345',deadline='2099-01-30T00:00:00Z')
def manifest():return dict(schema=1,source='reviewed-file',active_id_sha256=r.sha(A.encode()),previous_id_sha256=r.sha(L.encode()),active_code_sha256=r.sha(b'old'),previous_code_sha256=r.sha(b'diag'),active_to_previous_number=1,module_sha256=r.sha(b'new'),module_size=3)
def version(code,version_id=A,number=1):
 return dict(id=version_id,number=number,urls=[],main_module='entry.js',compatibility_date='2026-12-10',compatibility_flags=[],assets={'config':{'run_worker_first':True,'html_handling':'none','not_found_handling':'none'}},bindings=[*({'name':k,'type':'plain_text','text':v} for k,v in r.V.items()),{'name':'SCOUT_DB','type':'d1','database_id':r.DB},{'name':'ASSETS','type':'assets'},{'name':'GITHUB_CLIENT_SECRET','type':'secret_text'}],modules=[{'name':'entry.js','content_type':'application/javascript+module','content_base64':base64.b64encode(code).decode()}])
class Fake:
 def __init__(self):
  self.v=version(b'old');self.l=version(b'diag',L,2);self.n=None;self.calls=[];self.w={'id':W,'name':r.NAME,'subdomain':{'enabled':False,'previews_enabled':False},'observability':{'enabled':False},'tail_consumers':[], 'logpush':False,'references':{}};self.dep={'deployments':[{'id':D,'versions':[{'version_id':A,'percentage':100}]}]}
 def __call__(self,m,p,body=None):
  self.calls.append((m,p,body))
  if m=='PATCH':
   assert p==r.WID(W)+'/versions/latest?deploy=false' and set(body)=={'modules'}
   self.n=version(b'new',B,3)
   assert self.n['modules']==body['modules']
   return {'id':B}
  if p==r.WNAME or p==r.WID(W):return self.w
  if p==r.DEP:return self.dep
  if p==r.VER(W,'latest'):return self.n or self.l
  if p==r.VER(W,L):return self.l
  if p==r.VER(W,A):return self.v
  if p==r.VER(W,B) and self.n:return self.n
  raise AssertionError(('unexpected request',m,p))
class Tests(unittest.TestCase):
 def setUp(self):
  r.inputs(json.dumps(target()),json.dumps(manifest()));self.f=Fake()
 def runsc(self,f=None):return r.stage(f or self.f,b'new',lambda:0)
 def test_healthy(self):
  self.assertEqual(self.runsc(),('verified inactive',r.sha(B.encode())));self.assertEqual(sum(m=='PATCH' for m,p,b in self.f.calls),1)
 def test_holds(self):
  changes=[lambda f:f.w['subdomain'].update(enabled=True),lambda f:f.w['subdomain'].update(previews_enabled=True),lambda f:f.w.update(logpush=True),lambda f:f.w.update(tail_consumers=[{}]),lambda f:f.w.update(streaming_tail_consumers=[{}]),lambda f:f.v['bindings'][-1].update(text='never'),lambda f:f.v['bindings'].pop(),lambda f:f.v['assets']['config'].update(run_worker_first=False),lambda f:f.v['modules'].extend([{}]),lambda f:f.v.update(main_module='other'),lambda f:f.v['bindings'][3].update(text='oops'),lambda f:f.dep['deployments'][0]['versions'][0].update(percentage=99),lambda f:f.v['modules'][0].update(content_base64='YQ=='),lambda f:f.v.update(compatibility_flags=['bad']),lambda f:f.v.update(id=B),lambda f:f.v['bindings'].append({'type':'secret_text','name':'OTHER'})]
  for change in changes:
   with self.subTest(change=change):
    f=Fake();change(f)
    with self.assertRaises((r.Hold,KeyError,ValueError)):self.runsc(f)
    self.assertFalse(any(c[0]=='PATCH' for c in f.calls))
 def test_changed_before_patch(self):
  f=self.f
  def call(m,p,b=None):
   if len(f.calls)==4:f.w['subdomain']['enabled']=True
   return f(m,p,b)
  with self.assertRaises(r.Hold):self.runsc(call)
  self.assertFalse(any(c[0]=='PATCH' for c in f.calls))
 def test_no_retry(self):
  def call(m,p,b=None):
   result=self.f(m,p,b)
   if m=='PATCH':raise OSError()
   return result
  with self.assertRaises(r.Uncertain):self.runsc(call)
  self.assertEqual(sum(c[0]=='PATCH' for c in self.f.calls),1)
 def test_post_conflict(self):
  def call(m,p,b=None):
   result=self.f(m,p,b)
   if m=='PATCH':self.f.w['subdomain']['enabled']=True
   return result
  with self.assertRaises(r.Uncertain):self.runsc(call)
 def test_timing(self):
  for times in ([0,100,101],[0,4,50]):
   with self.assertRaises(r.Hold):r.stage(Fake(),b'new',iter(times).__next__)
 def test_split_bases(self):
  changes=[
   lambda f:f.l.update(id=A),lambda f:f.dep['deployments'][0]['versions'][0].update(version_id=L),
   lambda f:f.v.update(id='22000000-0000-4000-8000-000000000000'),lambda f:f.l.update(id='33000000-0000-4000-8000-000000000000'),
   lambda f:f.l['modules'][0].update(content_base64=f.v['modules'][0]['content_base64']),
   lambda f:f.l.update(number=7),lambda f:f.v.update(urls=['https://example.invalid/']),
   lambda f:f.l.pop('urls'),lambda f:f.l.update(urls=['https://example.invalid/']),
   lambda f:f.l['bindings'][-1].update(text='never'),lambda f:f.l.update(limits={'cpu_ms':100}),
   lambda f:f.w.update(references={'domains':[{'hostname':'example.invalid'}]})]
  for change in changes:
   with self.subTest(change=change):
    f=Fake();change(f)
    with self.assertRaises((r.Hold,KeyError,ValueError)):self.runsc(f)
    self.assertFalse(any(c[0]=='PATCH' for c in f.calls))
 def test_latest_by_id_disagrees_or_changes(self):
  for where in ('pinned','later'):
   f=Fake();hits=0
   def call(m,p,b=None):
    nonlocal hits
    x=f(m,p,b)
    if p==r.VER(W,L):
     hits+=1
     if where=='pinned' or hits==2:return {**x,'number':8}
    return x
   with self.assertRaises(r.Hold):self.runsc(call)
   self.assertEqual(sum(m=='PATCH' for m,p,b in f.calls),0)
 def test_postchecks(self):
  for label in ('post-urls','active-code','stale-latest','reused-diagnostic-id','promoted'):
   f=Fake()
   def call(m,p,b=None):
    value=f(m,p,b)
    if m=='PATCH':
     if label=='post-urls':f.n.update(urls=['https://example.invalid/'])
     if label=='active-code':f.v['modules'][0]['content_base64']=f.n['modules'][0]['content_base64']
     if label=='reused-diagnostic-id':return {'id':L}
     if label=='promoted':f.dep['deployments'][0]['versions'][0]['version_id']=B
    if label=='stale-latest' and f.n and p==r.VER(W,'latest'):return f.l
    return value
   with self.assertRaises(r.Uncertain):self.runsc(call)
   self.assertEqual(sum(m=='PATCH' for m,p,b in f.calls),1)

 def test_noop_already_staged(self):
  self.runsc()
  self.f.calls=[]
  self.assertEqual(self.runsc(),('already staged',r.sha(B.encode())))
  self.assertGreater(len(self.f.calls),5)
  self.assertTrue(all(c[0]=='GET' for c in self.f.calls))
 def test_manifest_and_target(self):
  for key,val in [('account','../x'),('worker','x/y'),('origin','https://other.invalid'),('client','bad?token'),('owner',''),('deadline','2000-01-01T00:00:00Z'),('database','?bad')]:
   with self.subTest(key=key),self.assertRaises(r.Hold):r.inputs(json.dumps({**target(),key:val}),json.dumps(manifest()))
  for key,val in [('schema',True),('source','https://x'),('module_size',1048576),('module_size',True),('active_to_previous_number',99),('previous_id_sha256','bad'),('active_code_sha256',r.sha(b'new'))]:
   with self.subTest(key=key),self.assertRaises(r.Hold):r.inputs(json.dumps(target()),json.dumps({**manifest(),key:val}))
 def test_tracked_payload_bytes_only(self):
  with tempfile.TemporaryDirectory() as d,patch.object(r,'HERE',Path(d)):
   p=Path(d)/'release-entry.js';p.write_bytes(b'new')
   self.assertEqual(r.payload(),b'new')
   for data in (b'',b'bad',b'new '*42):
    p.write_bytes(data)
    with self.assertRaises(r.Hold):r.stage(self.f,r.payload(),lambda:0)
  self.assertEqual(self.f.calls,[])
 def test_empty_or_malformed_reference_and_version_receipt(self):
  for refs in (None,False,[],{'domains':False},{'domains':None}):
   f=Fake();f.w['references']=refs
   with self.assertRaises(r.Hold):self.runsc(f)
   self.assertFalse(any(c[0]=='PATCH' for c in f.calls))
 def test_arbitrary_network_path_refused_without_connections(self):
  with patch.object(r.http.client,'HTTPSConnection',side_effect=AssertionError('no network expected')):
   fn=r.transport('synthetic-value')
   for method,path in [('POST',r.DEP),('PUT',r.WNAME),('DELETE',r.WNAME),('GET','/client/v4/user/tokens'),('PATCH',r.WID(W)+'/versions/latest?deploy=true')]:
    with self.assertRaises(r.Hold):fn(method,path)
 def test_unchanged_active_is_valid_release_base(self):
  r.inputs(json.dumps(target()),json.dumps({**manifest(),'previous_id_sha256':r.sha(A.encode()),'previous_code_sha256':r.sha(b'old'),'active_to_previous_number':0}))
  f=self.f
  def call(m,p,b=None):
   if m=='GET' and p==r.VER(W,'latest') and f.n is None:return f.v
   x=f(m,p,b)
   if m=='PATCH':f.n['number']=2
   return x
  self.assertEqual(self.runsc(call)[0],'verified inactive')
  self.assertEqual(self.runsc(call)[0],'already staged')

if __name__=='__main__':unittest.main()
