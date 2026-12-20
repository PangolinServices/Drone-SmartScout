import { it } from 'node:test';
import assert from 'node:assert/strict';
import { initialBrief } from '../src/lib/brief';
import { Planner } from '../src/lib/planner';
import { mappedWalk, type Observation } from '../src/lib/walking';

const brief = initialBrief('mapped');
const open: Observation = { access: 'open', checked: '07:55', times: {} };

it('measures the mapped paths and keeps direct reach separate from the itinerary', () => {
  const w = mappedWalk('A', brief, open);
  assert.deepEqual(
    w.legs.map((l) => l.minutes),
    [2, 3, 2, 3],
  );
  assert.ok(w.legs[1].metres > 165 && w.legs[1].metres < 185);
  assert.equal(w.legs[1].metres, w.legs[3].metres);
  assert.deepEqual(w.legs[1].points.slice().reverse(), w.legs[3].points);
  assert.equal(mappedWalk('B', brief).legs[0].minutes, 1);
  assert.equal(mappedWalk('C', brief).legs[0].minutes, 2);
});

it('requires a current access observation relative to the replay departure', () => {
  assert.match(mappedWalk('A', brief).issue, /missing/i);
  for (const checked of ['06:59', '08:01', '07:65', '']) {
    assert.ok(mappedWalk('B', brief, { ...open, checked }).issue);
  }
  assert.equal(mappedWalk('B', brief, { ...open, checked: '07:00' }).issue, '');
  assert.match(mappedWalk('B', brief, { ...open, times: { first: NaN } }).issue, /invalid/i);
});

it('holds back shots, rechecks only the revised route and rejects overruns before rendering', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const settle = () => {
    for (let i = 0; i < 6; i++) t.mock.timers.tick(200);
  };
  const p = new Planner(brief, 1);
  p.confirm(['A', 'C'], 1);
  settle();
  assert.deepEqual(
    p.results.map((r) => r.status),
    ['Check failed', 'Check failed'],
  );
  assert.ok(!p.observe('B', open));
  for (const [report, status, reason] of [
    [{ ...open, access: 'closed' }, 'Blocked', /closed/i],
    [{ ...open, times: { direct: 5.01 } }, 'Blocked', /Stop 2 is 6/],
    [{ ...open, times: { back: 9 } }, 'Blocked', /Needs 46/],
    [{ ...open, times: { transfer: 7 } }, 'Blocked', /Stop 2 is 9/],
    [{ ...open, times: { direct: 5 } }, 'Eligible', /quiet/],
  ] as const) {
    assert.ok(p.observe('A', report));
    settle();
    assert.equal(p.results[0].status, status);
    assert.match(p.results[0].reason, reason);
  }
  assert.equal(p.results[0].total, 41);
  assert.deepEqual(
    p.trace.filter((x) => !x.endsWith('analysis')),
    ['A:shots', 'A:render'],
  );
  assert.equal(p.trace.filter((x) => x.startsWith('C')).length, 1);
});

it('excludes the return on a one-way walk and names its endpoint', () => {
  const w = mappedWalk('A', { ...brief, returnTrip: false }, open);
  assert.equal(w.legs.length, 3);
  assert.match(w.end, /Szewska/);
});

it('carries shared segment delays into direct reach without rounding each segment twice', () => {
  const walk = (times: Observation['times']) => mappedWalk('A', brief, { ...open, times });
  assert.equal(walk({ first: 2.1, transfer: 2.9 }).legs[1].minutes, 5);
  assert.equal(walk({ transfer: 7 }).legs[1].minutes, 9);
  assert.equal(walk({ direct: 5 }).legs[2].minutes, 3);
});

it('cancelling a changed access report cannot revive an earlier eligible result', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const p = new Planner(brief, 2);
  p.confirm(['A'], 2);
  t.mock.timers.tick(200);
  p.observe('A', open);
  for (let i = 0; i < 5; i++) t.mock.timers.tick(200);
  assert.equal(p.results[0].status, 'Eligible');
  p.observe('A', { ...open, access: 'closed' });
  p.cancel();
  p.confirm(['A'], 2);
  t.mock.timers.tick(200);
  assert.equal(p.results[0].status, 'Blocked');
  assert.equal(p.results[0].sample, false);
});
