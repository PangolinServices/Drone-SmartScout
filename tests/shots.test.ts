import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makeShots } from '../src/lib/shots';

const fixture = {
  ground: true,
  assisted: false,
  quiet: false,
  dry: false,
  long: false,
  circle: false,
  dronie: false,
};
test('each sample covers exactly the first three shots with no gaps or short takes', () => {
  for (const id of ['A', 'B', 'C', 'D', 'S']) {
    const shots = makeShots(id, fixture);
    assert.deepEqual(
      shots.map((s) => [s.sampleStart, s.sampleEnd]),
      [
        [0, 4],
        [4, 10],
        [10, 15],
      ],
    );
    for (const shot of shots) {
      assert.equal(shot.start, shot.sampleStart);
      assert.equal(shot.end, shot.sampleEnd);
      assert.ok(shot.take >= shot.end - shot.start);
      assert.ok(shot.cue && shot.fallback && shot.allowance);
    }
    assert.deepEqual(
      shots.map((s) => s.stop),
      id === 'A' ? [1, 1, 2] : [1, 1, 1],
    );
  }
});

test('the 30-second edit preserves representative excerpts and an unsampled fourth shot', () => {
  const shots = makeShots('B', { ...fixture, long: true });
  assert.deepEqual(
    shots.map((s) => [s.start, s.end, s.take]),
    [
      [0, 6, 8],
      [6, 14, 10],
      [14, 21, 9],
      [21, 30, 12],
    ],
  );
  assert.deepEqual(
    shots.map((s) => s.sampleStart),
    [0, 4, 10, undefined],
  );
  assert.equal(shots[3].sampleEnd, undefined);
  assert.match(shots[2].cue, /straight/);
});

test('unavailable QuickShots retain a manual edit and ground sequences omit preset controls', () => {
  const setup = { ...fixture, ground: false, assisted: true, circle: true, dronie: true };
  assert.deepEqual(
    makeShots('S', setup).map((s) => s.mode),
    [undefined, 'Dronie', 'Circle'],
  );
  assert.deepEqual(
    makeShots('S', { ...setup, circle: false }).map((s) => s.mode),
    [undefined, 'Dronie', undefined],
  );
  assert.ok(makeShots('S', { ...setup, ground: true }).every((s) => !s.mode));
  assert.ok(makeShots('S', { ...setup, assisted: false }).every((s) => !s.mode));
});

import { prepareClips } from '../src/lib/frames';
test('prepares 360 SVG transforms per sample, including moving middle shots, without sampling shot four', () => {
  for (const id of ['A', 'B', 'C', 'D', 'S']) {
    const shots = makeShots(id, { ...fixture, long: id === 'B', ground: id !== 'S' });
    const clips = prepareClips(id, shots, false, false, id !== 'S', false);
    assert.deepEqual(
      clips.map((c) => c.length),
      [96, 144, 120],
    );
    const reveal = clips[1];
    assert.notEqual(
      id === 'S' ? reveal[0].scale : reveal[0].backdrop,
      id === 'S' ? reveal[143].scale : reveal[143].backdrop,
    );
    for (const frame of clips.flat())
      assert.ok(frame.backdrop.split(' ').map(Number).every(Number.isFinite));
  }
});
