import assert from 'node:assert/strict';
import test from 'node:test';
import {initialBrief} from '../src/lib/brief';
import {applyReview, draftFor, reviewState, polishDemoPlace, officialSites, jurisdictionNotice} from '../src/lib/airspace';

const b=initialBrief('sail');
const now=Date.parse('2026-12-19T07:01:00Z');
const complete={...draftFor(b),area:'Red sail field and return',height:'25',mass:'260',category:'Pilot-reported category',source:'Authority review',checked:'2026-12-19T07:50',affected:'2 and 3',notes:'Reported local limit',windowLimit:13};
const reported=applyReview(b,complete);
const state=(v=reported,t=now,offline=false,saved=false)=>reviewState(v,t,offline,saved).label;

test('manual notes are structured, reversible and never become official permission',()=>{
 assert.equal(reviewState(b,now,false,false).label,'Review needed');
 assert.equal(state(),'Limits reported');
 assert.deepEqual(draftFor(reported),complete);
 assert.equal(state(applyReview(b,{...complete,source:''})),'Review needed');
 assert.equal(state(applyReview(b,{...complete,windowLimit:null,notes:''})),'Review needed');
 assert.equal(state(applyReview(b,{...complete,height:'-2'})),'Review needed');
});
test('a saved, offline, late, future, ambiguous or different-context note must be rechecked',()=>{
 assert.equal(state(reported,now,true),'Recheck');
 assert.equal(state(reported,now,false,true),'Recheck');
 assert.equal(state(reported,Date.parse('2026-12-20T07:01:00Z')),'Recheck');
 assert.equal(state(reported,Date.parse('2026-12-19T08:01:00Z')),'Recheck');
 assert.equal(state(applyReview(b,{...complete,checked:'2026-12-19T20:50'})),'Recheck');
 assert.equal(state(applyReview(b,{...complete,checked:'2026-10-25T02:30'})),'Recheck');
 assert.equal(state({...reported,model:'Generic'}),'Recheck');
 assert.equal(state({...reported,end:'08:25'}),'Recheck');
 assert.equal(state(applyReview({...reported,start:'08:10'},complete)),'Recheck');
 assert.equal(state(applyReview(reported,{...complete,area:'different area'})),'Recheck');
 assert.equal(state(applyReview(reported,{...complete,mass:'300'})),'Recheck');
 assert.equal(state(applyReview(reported,{...complete,checked:'2026-12-19T07:51',mass:'300'})),'Limits reported');
});
test('blocked beats offline/stale input; legacy flattened notes never imply a verified check',()=>{
 assert.equal(state({...reported,prohibited:true},now,true,true),'Blocked');
 assert.equal(state({...b,notes:'old source note',window:10}),'Recheck');
 assert.equal(draftFor({...b,notes:'old source note'}).notes,'old source note');
 assert.equal(polishDemoPlace('Kraków, Iowa'),false);
 assert.equal(polishDemoPlace('Fictional field, Poland'),true);
});

test('no Polish assessment or inferred location for unsupported jurisdictions', () => {
  const foreign={...b,place:'Kraków, Iowa'};
  assert.equal(state(applyReview(foreign,complete)),'Review needed');
});

test('official guidance is limited to a recognised Polish place, never guessed from similar names or missing places', () => {
  assert.deepEqual(officialSites('Fictional field, Poland'), {
    dronemap: 'https://dronemap.pansa.pl/', dronetower: 'https://www.pansa.pl/en/dronetower/'
  });
  assert.equal(officialSites('Kraków, Iowa'), undefined);
  assert.equal(officialSites(''), undefined);
  assert.match(jurisdictionNotice, /you are responsible/i);
});
