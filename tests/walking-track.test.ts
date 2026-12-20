import test from 'node:test';
import assert from 'node:assert/strict';
import { matchSegment, nearRecordedWalk, thumbnail } from '../src/lib/world/walking-track';
const p=(lat:number,lon:number)=>({lat,lon});
const a=p(0,179.9994),mid=p(0.0003,179.9999),b=p(0,-179.9996);
test('a single continuous recorded segment can match either direction across the date line',()=>{
  const found=matchSegment([[b,mid,a]],a,b); assert.ok(found);
  assert.deepEqual(found.points,[a,mid,b]);assert.equal(Math.round(found.length),130);
  assert.deepEqual([found.startGap,found.endGap],[0,0]);assert.deepEqual([found.min,found.max],[2,3]);
  const xy=thumbnail(found.points);assert.equal(xy.length,3);assert.ok(xy[0][0]<xy[1][0]&&xy[1][0]<xy[2][0]);
  assert.ok(xy[0][1]>xy[1][1]&&xy[2][1]>xy[1][1]);assert.ok(found.points.every(x=>Number.isFinite(x.lat)));
});
test('no bridging, ambiguous routes, tiny loops, coarse samples or distant endpoints',()=>{
  for(const rows of [[[a,mid],[mid,b]],[[a,mid,b],[b,mid,a]],[[a,p(75,90),b]],[[a,b]]]){
    assert.equal(matchSegment(rows,a,b),undefined);
  }
  assert.equal(matchSegment([[a,mid,b]],a,p(0,-179.997)),undefined);
  assert.equal(matchSegment([[a,mid,a]],a,a),undefined);
});
test('reported points beside a recorded leg are not limited to matching vertices',()=>{
  const w=matchSegment([[a,mid,b]],a,b);assert.ok(w);
  assert.equal(nearRecordedWalk(w,p(.00015,179.99965)),true);
  assert.equal(nearRecordedWalk(w,p(-1,179.99965)),false);
});
