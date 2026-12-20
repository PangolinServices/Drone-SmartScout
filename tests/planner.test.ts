import { describe, it, type TestContext } from 'node:test';
import assert from 'node:assert/strict';
import { initialBrief } from '../src/lib/brief';
import { Planner, batteryBudget, walkProblem, discover } from '../src/lib/planner';

describe('independent planning clocks', () => {
  it('checks each walk, including fractional overruns and unknowns', () => {
    assert.deepEqual(walkProblem([4, 5], 5), '');
    assert.match(walkProblem([4, 6], 5), /Stop 2 is 6 min/);
    assert.match(walkProblem([4, 5.01], 5), /5[.]01 min/);
    assert.match(walkProblem([4, NaN], 5), /unverified/);
  });

  it('protects reserve, counts recovery once and rejects an extra take', () => {
    assert.deepEqual(batteryBudget(20, 6, 3), {
      allowance: 11,
      airborne: 12,
      fits: true,
      spare: 2,
    });
    assert.deepEqual(batteryBudget(20, 6, 3, 12)?.fits, false);
    assert.deepEqual(batteryBudget(undefined, 6, 3), undefined);
    assert.deepEqual(batteryBudget(20, -1, 3), undefined);
    assert.deepEqual(batteryBudget(20, 6, Number.NaN), undefined);
  });
});

describe('confirmed analysis', () => {
  function useClock(t: TestContext) {
    t.mock.timers.enable({ apis: ['setTimeout'] });
    // Tick in small increments so continuations schedule relative to each stage.
    return () => {
      for (let i = 0; i < 5; i++) t.mock.timers.tick(200);
    };
  }

  it('rejects invalid submissions and handles repeated confirmation once', (t) => {
    const settle = useClock(t);
    const p = new Planner(initialBrief('four'), 3);
    for (const ids of [[], ['A', 'A'], ['A', 'B', 'C', 'D'], ['Z'], ['S'], Array<string>(1)])
      assert.equal(p.confirm(ids, 3), false);
    assert.equal(p.confirm(['B'], 2), false);
    assert.deepEqual(p.trace, []);
    const ids = ['A', 'C'];
    assert.ok(p.confirm(ids, 3));
    assert.equal(p.confirm(ids, 3), false);
    ids.push('B');
    assert.equal(p.recommended, null);
    settle();
    assert.ok(p.confirm(['A', 'C'], 3));
    assert.deepEqual(
      p.results.map((r) => [r.id, r.sample]),
      [
        ['A', true],
        ['C', true],
      ],
    );
    assert.equal(p.recommended, 'A');
    assert.deepEqual(p.trace.slice().sort(), [
      'A:analysis',
      'A:render',
      'A:shots',
      'C:analysis',
      'C:render',
      'C:shots',
    ]);
  });

  it('cancels the slow item and retains a completed plan', (t) => {
    const settle = useClock(t);
    const p = new Planner(initialBrief('four'), 4);
    p.slow = 'B';
    p.confirm(['A', 'B'], 4);
    settle();
    assert.equal(p.busy, true);
    assert.equal(p.recommended, null);
    assert.equal(p.results.length, 1);
    const a = p.results[0];
    p.cancel();
    t.mock.timers.tick(5000);
    assert.ok(!p.trace.includes('B:render'));
    p.confirm(['A', 'D'], 4);
    settle();
    assert.equal(p.results[0], a);
    assert.equal(p.results[1].id, 'D');
  });

  it('a media retry never repeats walking or shot work', (t) => {
    const settle = useClock(t);
    const p = new Planner(initialBrief('retry'), 1);
    p.confirm(['B', 'C'], 1);
    settle();
    const [b, c] = p.results;
    assert.equal(b.sample, false);
    assert.equal(b.shots.length, 3);
    const n = p.trace.length;
    assert.ok(p.retry('B'));
    assert.equal(p.retry('B'), false);
    settle();
    assert.deepEqual(p.trace.slice(n), ['B:render']);
    assert.equal(p.results[0].sample, true);
    assert.equal(p.results[1], c);
  });

  it('retries one route then refines by stable id', (t) => {
    const settle = useClock(t);
    const p = new Planner(initialBrief('krakow'), 1);
    p.failRoute = 'A';
    p.confirm(['B', 'A'], 1);
    settle();
    assert.equal(p.results[1].status, 'Check failed');
    assert.equal(p.recommended, null);
    assert.ok(p.retry('A'));
    settle();
    const [b, a] = p.results;
    assert.equal(a.status, 'Eligible');
    assert.equal(p.recommended, 'A');
    assert.ok(p.refine('B'));
    assert.equal(p.recommended, null);
    settle();
    assert.equal(p.results[1], a);
    assert.notDeepEqual(p.results[0].shots, b.shots);
  });

  it('keeps elapsed, return, arrival and independent walks distinct', (t) => {
    const settle = useClock(t);
    function run(patch: Partial<ReturnType<typeof initialBrief>>) {
      const p = new Planner({ ...initialBrief('krakow'), ...patch }, 1);
      p.confirm(['A'], 1);
      settle();
      return p.results[0];
    }
    assert.equal(run({}).total, 45);
    assert.equal(run({ demo: 'barrier' }).status, 'Blocked');
    assert.equal(run({ total: 44 }).status, 'Blocked');
    assert.equal(run({ start: '08:01' }).status, 'Blocked');
    assert.equal(run({ total: 40, returnTrip: false }).status, 'Eligible');
    assert.deepEqual(discover({ ...initialBrief('four'), walk: 1 }), []);
    assert.deepEqual(discover({ ...initialBrief('four'), place: 'Other Rynek' }), []);
    assert.equal(run({ end: '27:30' }).status, 'Check failed');
  });

  it('blocks known violations, keeps unresolved aerial studies and rechecks ground', (t) => {
    const settle = useClock(t);
    function run(demo: string, patch: Partial<ReturnType<typeof initialBrief>> = {}) {
      const p = new Planner({ ...initialBrief(demo), ...patch }, 1);
      p.confirm(['S'], 1);
      settle();
      assert.equal(p.recommended, null);
      return p.results[0];
    }
    assert.equal(run('sail').status, 'Creative only');
    assert.equal(run('sail').shots[1].mode, 'Dronie');
    assert.ok(run('sail').shots.every(s => !s.cue && !s.fallback && !s.allowance));
    assert.equal(run('sail', { circle: false }).shots[2].mode, undefined);
    assert.match(run('generic').reason, /Duration unverified/);
    assert.equal(run('generic').sample, true);
    assert.equal(run('blocked'), undefined);
    assert.equal(run('blocked', { aerial: false }).status, 'Eligible');
    assert.equal(run('sail', { packs: 2, endurance: 17 }).status, 'Blocked');
    assert.match(run('sail', { window: 11 }).reason, /1 min over/);
    assert.equal(run('sail', { flight: 11 }).status, 'Blocked');
  });
});

it('cancel restores the prior guide during a retry or quiet refinement', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const p = new Planner(initialBrief('retry'), 1);
  p.confirm(['B'], 1);
  for (let i = 0; i < 5; i++) t.mock.timers.tick(200);
  const old = p.results[0];
  for (const action of ['retry', 'refine'] as const) {
    assert.ok(p[action]('B'));
    p.cancel();
    p.confirm(['B'], 1);
    assert.equal(p.results[0], old);
  }
  assert.ok(p.retry('B'));
  t.mock.timers.tick(200);
  assert.equal(p.results[0].quiet, false);
  assert.equal(p.results[0].sample, true);
});

it('retains the shorter simulated interval in blocked reviews', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const p = new Planner({ ...initialBrief('sail'), circle: false, window: 7 }, 1);
  p.confirm(['S'], 1);
  t.mock.timers.tick(500);
  assert.equal(p.results[0].airMinutes, 8);
  assert.equal(p.results[0].status, 'Blocked');
  assert.match(p.results[0].reason, /1 min over/);
});
