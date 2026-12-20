import assert from 'node:assert/strict';
import test from 'node:test';
import coastMap from '../src/lib/wejscie24.json';
import rynek from '../src/lib/rynek.json';
import { coast, initialBrief, square } from '../src/lib/brief';
import { discover, Planner } from '../src/lib/planner';
import { groundBlock, knownGroundRestrictionAnchor, recommendationBlock, parseRestrictions, updateRestriction } from '../src/lib/recommendations';

test('prohibition removes the variant from discovery and makes selected-only analysis refuse it', () => {
  const b = initialBrief('blocked');
  assert.deepEqual(discover(b), []);
  const planner = new Planner(b, 1);
  assert.equal(planner.confirm(['S'], 1), false);
  assert.deepEqual(planner.trace, []);
  assert.equal(discover({...b,aerial:false})[0]?.id, 'S');
});

test('recorded ground blocks are separate from an airspace-only ban and do not infer permission', () => {
  const flight = initialBrief('sail');
  const foot = {...flight,aerial:false};
  const ban = {flight:true} as const;
  assert.equal(recommendationBlock(flight,ban)?.kind,'aerial');
  assert.equal(recommendationBlock(foot,ban),undefined);
  assert.equal(groundBlock(undefined),undefined);
  for (const reason of ['military-or-restricted','photography-forbidden','access-closed'] as const) {
    assert.ok(groundBlock(reason));
    assert.equal(recommendationBlock(foot,{ground:reason})?.kind,'site');
    assert.equal(recommendationBlock(flight,{...ban,ground:reason})?.kind,'site');
    assert.deepEqual(discover(initialBrief('mapped'),{ground:reason}),[]);
  }
});

test('store contains only known local demo anchors and negative fields', () => {
  let book = updateRestriction({},square,{flight:true});
  book = updateRestriction(book,coast,{ground:'access-closed'});
  book = updateRestriction(book,'Unrecognized pin or personal label',{flight:true});
  assert.deepEqual(parseRestrictions(JSON.stringify(book)),{
    [square]:{flight:true},[coast]:{ground:'access-closed'}
  });
  assert.deepEqual(parseRestrictions('{"__proto__":{"flight":true}}'),{});
  assert.deepEqual(parseRestrictions('{"bad JSON'),{});
  assert.deepEqual(updateRestriction(book,coast,{}),{[square]:{flight:true}});
});

test('same disclosed public footways share restrictions; an arbitrary near-by coordinate or a city name does not', () => {
  const {lat,lon} = Object.values(coastMap.nodes)[0];
  const [kLat,kLon] = Object.values(rynek.ways)[0].points[0];
  assert.equal(knownGroundRestrictionAnchor({lat,lon}),coast);
  assert.equal(knownGroundRestrictionAnchor({lat:kLat,lon:kLon}),square);
  assert.equal(knownGroundRestrictionAnchor({lat:lat + 0.000002,lon}),coast);
  assert.equal(knownGroundRestrictionAnchor({lat:lat + 0.001,lon}),undefined);
  assert.equal(knownGroundRestrictionAnchor(undefined),undefined);
  assert.equal(knownGroundRestrictionAnchor({lat:NaN,lon:kLon}),undefined);
});
