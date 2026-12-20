import { test } from 'node:test';
import assert from 'node:assert/strict';
import { coast,square } from '../src/lib/brief';
import { recogniseGroundBrief } from '../src/lib/ground-brief';

test('short Polish and English whole clauses have equivalent, limited meanings',()=>{
  const pl='Krynica Morska; mam 60 minut; do dziesięciu minut pieszo; ujęcia z ziemi; spokojny klimat; z powrotem';
  const en='Krynica Morska; I have 60 minutes; within ten minutes on foot; ground shots only; quiet mood; including return';
  const expected={place:coast,total:60,walk:10,aerial:false,mood:'Quiet',returnTrip:true};
  assert.deepEqual(recogniseGroundBrief(pl),expected);
  assert.deepEqual(recogniseGroundBrief(en),expected);
  assert.deepEqual(recogniseGroundBrief('Rynek Główny, Kraków; do 5 minut pieszo; jasne światło'),{place:square,walk:5,mood:'Bright'});
  assert.deepEqual(recogniseGroundBrief('Mam 35 minut. Bez powrotu.'),{total:35,returnTrip:false});
  assert.deepEqual(recogniseGroundBrief('Walk: 8 min\nTotal: 50 min'),{walk:8,total:50});
});

test('unsupported, negated, conflicting and mixed sensitive clauses do not propose any value',()=>{
  for(const raw of [
    '', 'Mój dom niedaleko Krakowa; mam 45 minut', 'Nie filmuj na Rynku; mam 45 minut',
    'Kraków; do 8 minut pieszo; wczoraj wieczorem', 'Warsaw; ground shots only', 'Paryż; mam 60 minut',
    'Kraków; z ziemi; leć dronem', 'Krynica Morska; mam 60 minut; 2026-03-29; 02:30–03:30',
    'do 5 minut pieszo; do 8 minut pieszo', 'łącznie 70 min; mam 45 minut', 'Mam 45 minut; one way; including return',
    'Kraków; Krynica Morska', 'Mam 0 minut', 'Do 2.5 minut pieszo', 'Mam 999999 minut',
    'jakiś lot 30 min', 'Flight 40 min total; ground shots only', 'Kraków; mam 45 minut; PIN: 1234',
  ])assert.equal(recogniseGroundBrief(raw),undefined,raw);
});
