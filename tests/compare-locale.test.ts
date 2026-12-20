import { test } from 'node:test';
import assert from 'node:assert/strict';
import { compareSourceLang, compareText, comparisonBreakdown, numberText, walkText } from '../src/lib/compare-language';
import { initialBrief } from '../src/lib/brief';
import { mappedWalk } from '../src/lib/walking';
import { reviewState } from '../src/lib/airspace';

test('Polish renders exact authored evidence without changing stable or future unknown source strings',()=>{
  const unsupported='New third-party limitation, source unverified.';
  assert.equal(compareText('pl',unsupported),unsupported);
  assert.equal(compareSourceLang('pl',unsupported),'en');
  assert.equal(compareText('en','Photography was reported prohibited at this site.'),'Photography was reported prohibited at this site.');
  assert.equal(compareText('pl','Photography was reported prohibited at this site.'),'Zgłoszono zakaz fotografowania w tym miejscu.');
  assert.match(compareText('pl','Stop 2 is 4.5 min from the start. Your limit is 4.'),/Punkt 2.*4,5 min.*limit to 4 min/);
  assert.match(compareText('pl','Needs 43 min including contingency. Only 31.5 min available.'),/43 min.*31,5 min/);
  assert.match(compareText('pl','Duration unverified. Official review unresolved. Check the entire area and time window.'),/Nie potwierdzono.*nie jest zakończone/);
  assert.equal(numberText(50.01,'pl',5),'50,01000');
  const raw='2 walk + 3 setup + 12 filming + 5 contingency';
  assert.equal(comparisonBreakdown('pl',raw),'2 dojście + 3 przygotowanie + 12 filmowanie + 5 zapas czasu');
  assert.equal(comparisonBreakdown('pl','99 unrecognized'), '99 unrecognized');
});

test('each mapped route proper name/leg and blocked reason renders separately from the domain object',()=>{
  const brief=initialBrief('coast','pl');
  const walk=mappedWalk('K',brief,{checked:'07:59',access:'closed',times:{first:3.75}});
  for(const leg of walk.legs) assert.notEqual(walkText('pl',leg.label),leg.label);
  assert.equal(walk.legs[0].observed,3.75);
  assert.match(compareText('pl',walk.issue),/Zgłoszono zamkniętą lub prywatną/);
  assert.equal(brief.place,'Krynica Morska');
  const report=reviewState({...initialBrief('sail'),place:'Unverified foreign location'},Date.now(),false,false);
  assert.equal(report.label,'Review needed');
  assert.match(compareText('pl',report.reason),/Nie ma tu integracji/);
});
