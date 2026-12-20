import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createStudyDraft, matchesStudy, prepareSelection } from '../src/lib/world/creative';

test('world draft is immutable, opaque and valid only for its in-memory pins and revision',()=>{
  const a={lat:1,lon:-179.99999},b={lat:1,lon:179.99999};
  const d=createStudyDraft(4,a,b);
  assert(Object.isFrozen(d)&&Object.isFrozen(d.a)&&Object.isFrozen(d.b));
  assert(matchesStudy(d,4,a,b));
  assert.notEqual(d.id,createStudyDraft(4,a,b).id);
  assert(!matchesStudy(d,5,a,b));
  a.lat+=.00001;
  assert(!matchesStudy(d,4,a,b));
  assert(!matchesStudy(d,4,undefined,b));
});
test('only valid selected treatments get immutable ready-to-play timelines',()=>{
  for(const ids of [[],['W1','W1'],['W1','fake'],['W1','W2','W3','W4']])assert.equal(prepareSelection(ids,'light'),undefined);
  assert.equal(prepareSelection(['W1'],'n/a'),undefined);
  const x=prepareSelection(['W2'],'light');assert(x);
  assert.deepEqual(x.map(r=>r.id),['W2']);
  assert.deepEqual(x[0].timeline.map(b=>b.frame),['Wide','Medium','Close']);
  assert.equal(x[0].timeline[2].end,15);
  assert(Object.isFrozen(x)&&Object.isFrozen(x[0].timeline));
});
