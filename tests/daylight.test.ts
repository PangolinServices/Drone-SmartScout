import { it } from 'node:test';
import assert from 'node:assert/strict';
import { initialBrief } from '../src/lib/brief';
import { itineraryClock, localClock, localInstant, localDate, outingWindow } from '../src/lib/local-time';
import { horizons, daylightForPlan, sunPosition } from '../src/lib/daylight';
import { Planner } from '../src/lib/planner';
import { mappedWalk, type Observation } from '../src/lib/walking';

const krakow = { lat: 50.062, lon: 19.937 };
const coast = { lat: 54.380, lon: 19.450 };
const fixtures = [
  [krakow, '2026-12-19', ['06:57', '07:35', '15:39', '16:18']],
  [coast, '2026-12-19', ['07:16', '08:00', '15:18', '16:03']],
  [krakow, '2026-06-21', ['03:46', '04:31', '20:54', '21:38']],
  [coast, '2026-06-21', ['03:11', '04:07', '21:21', '22:17']],
  [krakow, '2026-03-29', ['05:51', '06:24', '19:07', '19:40']],
  [coast, '2026-10-25', ['05:53', '06:30', '16:22', '16:59']],
] as const;

it('matches four USNO standard-horizon events within two minutes at both anchors', () => {
  for (const [anchor, date, events] of fixtures) {
    const { dawn, rise, set, dusk } = horizons(anchor, date)!;
    for (const [i, event] of [dawn, rise, set, dusk].entries()) {
      const expected = localInstant(date, events[i])!;
      assert.ok(Math.abs(event - expected) <= 120000, date + ' ' + events[i] + ' got ' + localClock(event));
    }
  }
});

it('matches published USNO noon altitude and true azimuth at both anchors', () => {
  for (const [anchor, date, altitude, azimuth] of [
    [krakow, '2026-06-21', 62.1, 159.0],
    [coast, '2026-12-19', 12.2, 184.9],
  ] as const) {
    const actual = sunPosition(anchor, localInstant(date, '12:00')!);
    // USNO tabulates apparent altitude. The geometric model omits refraction at
    // these elevations, so allow 0.2 degrees for refraction and table rounding.
    assert.ok(Math.abs(actual.elevation - altitude) <= 0.2);
    assert.ok(Math.abs(actual.azimuth - azimuth) <= 0.2);
  }
});

it('uses Warsaw civil time rather than browser offset and rejects DST gaps/folds', () => {
  assert.equal(localInstant('2026-03-29','02:30'), undefined);
  assert.equal(localInstant('2026-10-25','02:30'), undefined);
  assert.equal(localInstant('2026-02-29','12:00'), undefined);
  assert.equal(localInstant('2026-06-21','08:00'), Date.parse('2026-06-21T06:00:00Z'));
  assert.equal(localDate(Date.parse('2026-06-20T22:30:00Z')), '2026-06-21');
  const b = initialBrief('mapped');
  const spring = outingWindow({ ...b, date: '2026-03-29', start: '01:45', end: '03:15' })!;
  assert.equal(spring.available, 30);
  const fall = outingWindow({ ...b, date: '2026-10-25', start: '01:45', end: '03:15', total: 180 })!;
  assert.equal(fall.available, 150);
  assert.equal(itineraryClock(Date.parse('2026-10-25T00:15:00Z')), '02:15 (UTC+2)');
  assert.equal(itineraryClock(Date.parse('2026-10-25T01:15:00Z')), '02:15 (UTC+1)');
});

it('propagates actual walking, setup, dwell, delays, return and buffer to daylight', () => {
  const b = { ...initialBrief('mapped'), start: '15:05', end: '15:59' };
  const time = outingWindow(b)!;
  const shape = { first: 2, setup: 3, filming: [12, 13], transfer: 2, back: 5, contingency: 5 };
  const solar = daylightForPlan(b.date, time, shape, Date.parse('2026-12-19T13:00:00Z'))!;
  assert.deepEqual(solar.stops.map(s => [localClock(s.arrive), localClock(s.filmFrom), localClock(s.filmUntil), s.light]),
    [['15:07', '15:10', '15:22', 'daylight'], ['15:24','15:24','15:37','daylight']]);
  assert.equal(localClock(solar.returnBy), '15:42');
  assert.equal(localClock(solar.bufferBy), '15:47');
  assert.equal(localClock(solar.deadline), '15:50');
  const delayed = daylightForPlan(b.date, time, { ...shape, first: 7 }, solar.computedAt)!;
  assert.equal(delayed.stops[1].light, 'crossing');
  assert.equal(delayed.overrun, 2);
});

it('checks only confirmed mapped ideas, daylight does not grant access or preserve an overrun', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const settle = () => { for (let i = 0; i < 7; i++) t.mock.timers.tick(200); };
  const b = { ...initialBrief('mapped'), date: '2026-06-21', start: '20:20', end: '21:05' };
  const p = new Planner(b, 1);
  assert.equal(p.results.length, 0);
  assert.ok(p.confirm(['A'], 1));
  settle();
  assert.equal(p.results[0].status, 'Check failed');
  assert.ok(p.observe('A', { checked: '20:12', date: b.date, access: 'open', times: {} }));
  settle();
  assert.equal(p.results[0].status, 'Eligible');
  assert.equal(p.results[0].daylight?.stops[1].light, 'daylight');
  assert.ok(p.observe('A', { checked: '20:12', date: b.date, access: 'open', times: { back: 10 } }));
  settle();
  assert.equal(p.results[0].status, 'Blocked');
  assert.equal(p.results[0].sample, false);
  assert.equal(p.results[0].daylight, undefined);
});

it('resolves date-stamped access around midnight and refuses an ambiguous report', () => {
  const b = { ...initialBrief('mapped'), date: '2026-10-25', start: '00:20', end: '01:05' };
  const report: Observation = { date: '2026-10-24', checked: '23:20', access: 'open', times: {} };
  assert.equal(mappedWalk('A', b, report).age, 60);
  assert.equal(mappedWalk('A', b, report).issue, '');
  assert.match(mappedWalk('A', b, { ...report, checked: '23:19' }).issue, /stale/i);
  assert.match(mappedWalk('A', b, report, localInstant('2026-10-24', '23:19')!).issue, /future/i);
  assert.match(mappedWalk('A', { ...b, start: '03:00', end: '04:00' },
    { ...report, date: b.date, checked: '02:30' }).issue, /missing/i);
});
