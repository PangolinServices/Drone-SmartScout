import { it, type TestContext } from 'node:test';
import assert from 'node:assert/strict';
import { initialBrief } from '../src/lib/brief';
import { Planner, discover } from '../src/lib/planner';
import { remaining, type Guide } from '../src/lib/saved';

function guide(t: TestContext, id = 'A'): Guide {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const brief = { ...initialBrief(id === 'S' ? 'blocked' : 'krakow'), aerial: false };
  const idea = discover(brief).find((i) => i.id === id)!;
  const planner = new Planner(brief, 1);
  assert.ok(planner.confirm([id], 1));
  for (let i = 0; i < 5; i++) t.mock.timers.tick(200);
  const result = planner.results[0];
  assert.equal(result.status, 'Eligible');
  return {
    key: 'local',
    savedAt: '2026-12-19',
    brief,
    idea,
    result,
    elapsed: 0,
    started: true,
    next: 0,
    skipped: [],
    finished: false,
  };
}

it('does not debit the approach and setup twice while the demo clock runs', (t) => {
  const g = guide(t);
  const status = (elapsed: number) => {
    const { left, walking, setup, available } = remaining({ ...g, elapsed });
    return [left, walking, setup, available];
  };
  assert.deepEqual(status(0), [45, 7, 3, 25]);
  assert.deepEqual(status(5), [40, 3, 2, 25]);
  assert.deepEqual(status(7), [38, 3, 0, 25]);
  assert.deepEqual(status(9), [36, 3, 0, 23]);
  assert.equal(remaining({ ...g, started: false, elapsed: 20 }).left, 45);
});

it('preserves transfer and return after a late checklist update or reload', (t) => {
  const g = { ...guide(t), elapsed: 24, nextAt: 24, next: 2 };
  assert.equal(remaining(g).walking, 3);
  assert.equal(remaining(g).filming, 13);
  assert.equal(remaining(g).shortfall, 5);
  const restored = structuredClone({ ...g, elapsed: 25 });
  assert.equal(remaining(restored).walking, 2);
  assert.equal(remaining({ ...restored, elapsed: 27 }).walking, 0);
  assert.equal(remaining(restored).reserve, 10);
  assert.equal(remaining(restored).available, 8);
});

it('skipping the first stop at departure uses the independent approach', (t) => {
  const g = { ...guide(t), nextAt: 0, next: 2, skipped: [1] };
  const plan = remaining(g);
  assert.equal(plan.walking, 5);
  assert.equal(plan.setup, 3);
  assert.equal(plan.filming, 13);
  assert.equal(plan.reserve, 10);
  assert.equal(plan.left, 45);
});

it('takes time from retakes first and warns before losing return time', (t) => {
  const g = { ...guide(t), next: 2, nextAt: 19 };
  assert.equal(remaining({ ...g, elapsed: 34 }).cut, false);
  const late = remaining({ ...g, elapsed: 35 });
  assert.equal(late.cut, true);
  assert.deepEqual(late.lost, [3]);
  const final = remaining({ ...g, finished: true, elapsed: 50 });
  assert.equal(final.left, 0);
  assert.equal(final.walking + final.filming + final.setup, 0);
  assert.equal(final.reserve, 10);
});

it('counts review, wrap and opening texture once for the field fallback', (t) => {
  const g = guide(t, 'S');
  const r = remaining(g);
  assert.equal(r.wrap, 13);
  assert.equal(r.reserve, 18);
  assert.equal(r.setup, 15);
  assert.equal(r.filming, 12);
  assert.equal(r.shortfall, 0);
  assert.equal(remaining({ ...g, next: 1, nextAt: 15, elapsed: 15 }).filming, 12);
  assert.equal(remaining({ ...g, next: 2, nextAt: 21, elapsed: 21 }).filming, 6);
});

it('respects an explicit shorter outing with a later start and no return', (t) => {
  const g = guide(t);
  g.brief = { ...g.brief, start: '08:03', total: 40, returnTrip: false };
  g.result = { ...g.result, back: 0, total: 40 };
  const r = remaining(g);
  assert.equal(r.left, 40);
  assert.equal(r.deadline, 523);
  assert.equal(r.reserve, 5);
  assert.equal(r.shortfall, 0);
});

it('skipping stop 1 en route retains unfinished travel and setup', (t) => {
  const g = guide(t);
  const skip = (nextAt: number, elapsed = nextAt) => {
    const plan = remaining({ ...g, next: 2, nextAt, elapsed, skipped: [1] });
    return [plan.walking, plan.setup, plan.available];
  };
  // Once en route, finish the outstanding leg then take the three-minute transfer.
  assert.deepEqual(skip(1), [6, 3, 25]);
  assert.deepEqual(skip(1, 5), [2, 3, 25]);
  assert.deepEqual(skip(1, 9), [0, 1, 25]);
  assert.deepEqual(skip(4), [3, 3, 25]);
  assert.deepEqual(skip(6), [3, 1, 25]);
  assert.deepEqual(skip(7), [3, 0, 25]);
  assert.deepEqual(skip(19), [3, 0, 13]);
});
