import { test } from 'node:test';
import assert from 'node:assert/strict';
import {parsePoint,searchPlaces,coastExample,bundledWalk,localEstimate,metres,blocked} from '../src/lib/world/location';
import {estimateWithModel,installedModelReady} from '../src/lib/world/estimate';

test('world pins include poles and date line, reject empty, nondecimal and outside range',()=>{
  assert.deepEqual(parsePoint('-90','+180'),{lat:-90,lon:180});assert.deepEqual(parsePoint('0','-0.125'),{lat:0,lon:-0.125});
  for(const [a,b] of [['',''],['3','1abc'],['91','0'],['0','-180.1'],['Infinity','0'],['0','2e1']])assert.equal(parsePoint(a,b),undefined);
  assert(metres({lat:90,lon:-20},{lat:90,lon:150})<1e-5);assert(metres({lat:0,lon:179.999},{lat:0,lon:-179.999})<225);
});
test('offline place results come from actual index, no automatic default for arbitrary name',()=>{
  for (const n of ['Kyoto','Nairobi','Sydney','Lima','Toronto','Paris']) assert(searchPlaces(n).some(p=>p.name.toLowerCase().includes(n.toLowerCase())));
  assert.equal(searchPlaces('not-an-indexed-city').length,0);
});
test('bundled topology is required for mapped label; unrelated nearby pins only get non-navigational range',()=>{
  const [a,b]=coastExample; const route=bundledWalk(a,b);assert(route);assert.equal(route.metres,206);
  assert.equal(bundledWalk(a,{...b,lat:b.lat+.00012}),undefined);assert.equal(bundledWalk(a,a),undefined);
  for(const coord of [[10,-33],[-37,145],[0,0]]){const p={lat:coord[0],lon:coord[1]};assert.equal(bundledWalk(p,{...p,lat:p.lat+.005}),undefined);assert(localEstimate(p,{...p,lat:p.lat+.005})?.lo);}
  assert.equal(localEstimate(a,a),undefined);assert.equal(localEstimate(a,{lat:-33,lon:118}),undefined);
  assert(blocked('military-or-restricted')&&blocked('access-closed')&&blocked('photography-forbidden'));assert.equal(blocked('unknown'),false);
});
test('model is opt-in and ready on device, no silent download or fabricated AI result',async()=>{
 const signal=new AbortController().signal,range={direct:400,lo:6,hi:15};let calls=0,prompt='',destroyed=false;
 const stub={availability:async()=>'downloadable',create:async()=>{calls++;return {prompt:async(p:string)=>{prompt=p;return '{"minutes":9}';},destroy(){destroyed=true;}}}};
 for(const state of ['unavailable','downloadable','downloading']){stub.availability=async()=>state;assert.equal(await installedModelReady(stub),false);await assert.rejects(estimateWithModel(stub,range,signal));assert.equal(calls,0);}
 stub.availability=async()=>'available';assert.equal(await estimateWithModel(stub,range,signal),9);assert.equal(calls,1);assert(destroyed);assert(!prompt.includes('Kraków')&&!prompt.includes('Latitude'));
 const invalid={availability:stub.availability,create:async()=>({prompt:async()=>'{"minutes":5}',destroy(){}})};await assert.rejects(estimateWithModel(invalid,range,signal));
});
