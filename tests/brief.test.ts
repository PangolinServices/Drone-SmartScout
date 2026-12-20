import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  aircraft,
  example,
  infer,
  initialBrief,
  needsFixtureReview,
  reconcile,
  resolvePlace,
  square,
} from '../src/lib/brief';

function matches(actual: object, fields: Record<string, unknown>) {
  for (const [key, value] of Object.entries(fields))
    assert.equal(Reflect.get(actual, key), value, key);
}

test('distinguishes walking, trip and edit duration', () => {
  matches(infer(example), { total: 45, walk: 5, date: '2026-12-19', mood: 'Moody', hidden: true });
  assert.deepEqual(infer('A 30-second film, within 4 minutes on foot, 42 min total, one-way.'), {
    target: 30,
    walk: 4,
    total: 42,
    returnTrip: false,
  });
});

test('keeps form corrections and offers later conflicting values for review', () => {
  const form = { ...initialBrief('krakow'), walk: 3 };
  const updated = reconcile(form, example + ' Quiet.');
  assert.equal(updated.brief.walk, 3);
  assert.deepEqual(updated.conflicts, {});
  const changed = reconcile(form, example.replace('five-minute', 'four-minute'));
  assert.equal(changed.brief.walk, 3);
  assert.deepEqual(changed.conflicts, { walk: 4 });
  const again = reconcile(changed.brief, changed.brief.prompt + ' Overcast.', changed.conflicts);
  assert.deepEqual(again.conflicts, { walk: 4 });
  assert.match(changed.brief.prompt, /four-minute/);
});

test('preserves prohibition on model change, discards stale estimates and presets', () => {
  const sail = initialBrief('blocked');
  matches(aircraft(sail, 'Generic'), {
    assisted: false,
    circle: false,
    dronie: false,
    prohibited: true,
    prompt: sail.prompt,
    endurance: null,
  });
  matches(initialBrief('generic'), { aerial: true, flight: 12, endurance: null });
  matches(initialBrief(''), { prompt: '', aerial: false, model: 'Generic' });
});

test('preserves explicit form limits even if the earlier prompt was empty', () => {
  const b = { ...initialBrief(''), walk: 2, total: 38, manual: ['walk', 'total'] };
  const { brief, conflicts } = reconcile(b, 'A 3-minute walk within 45 minutes total, 8:00–08:43.');
  matches(brief, { walk: 2, total: 38, start: '08:00', end: '08:43' });
  assert.deepEqual(conflicts, { walk: 3, total: 45 });
});

test('matches unaccented local search and keeps ambiguous places unresolved', () => {
  assert.equal(resolvePlace(' Rynek Glowny '), square);
  assert.equal(resolvePlace('Krakow'), square);
  assert.equal(resolvePlace('Rynek'), 'Rynek');
  assert.equal(resolvePlace('Krynica Morska'), 'Krynica Morska');
});

test('only recognised fixture prompts and form-only briefs bypass a scope check', () => {
  for (const demo of [
    '',
    'krakow',
    'four',
    'long',
    'dry',
    'barrier',
    'retry',
    'sail',
    'generic',
    'blocked',
  ])
    assert.equal(needsFixtureReview(initialBrief(demo).prompt), false);
  assert.equal(needsFixtureReview(example.replace('five-minute', 'four-minute')), false);
  for (const prompt of [
    'Paris tomorrow',
    'Kraków at midnight',
    'A sail on the Baltic',
    example + ' Start in London.',
  ])
    assert.equal(needsFixtureReview(prompt), true);
});
