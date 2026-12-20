import test from 'node:test';
import assert from 'node:assert/strict';
import { worldLanguage, decimalCoordinate, displayNumber } from '../src/lib/world/language';
import {searchPlaces,listedName} from '../src/lib/world/location';
test('the Polish name Warszawa matches exactly the source Warsaw place, not a new pin',()=>{
  const [pl]=searchPlaces('Warszawa','pl');const [en]=searchPlaces('Warsaw','en');
  assert.deepEqual(pl,en);assert.equal(pl.country,'Poland');assert.equal(listedName(pl,'pl'),'Warszawa');
  assert.deepEqual(searchPlaces('Warszawa','en'),[]);
});
test('World language is a deliberate display choice, not a country or device inference',()=>{
  assert.equal(worldLanguage('pl'),'pl');assert.equal(worldLanguage('PL'),'en');
  for(const x of [null,'','Poland','fr','pl-PL'])assert.equal(worldLanguage(x),'en');
});
test('Polish decimal comma and dot are unambiguous in separately labeled fields',()=>{
  assert.equal(decimalCoordinate(' −54,315 ', 'pl'),'-54.315');
  assert.equal(decimalCoordinate('19.123','pl'),'19.123');
  assert.equal(decimalCoordinate('54,32.1','pl'),'54,32.1');
  assert.equal(decimalCoordinate('54,3','en'),'54,3');
  assert.equal(displayNumber(54.3,'pl',5),'54,30000');
  assert.equal(displayNumber(54.3,'en',5),'54.30000');
});
