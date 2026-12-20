import { localInstant, minute } from './local-time';
import type { Brief } from './brief';
import { ways, revision } from './rynek.json';

type LegKey = 'first' | 'direct' | 'transfer' | 'back';
export type Observation = {
  checked: string;
  date?: string;
  access: 'unknown' | 'open' | 'closed';
  times: Partial<Record<LegKey, number>>;
};

export function minutes(clock: string) {
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(clock)) return NaN;
  const [h, m] = clock.split(':').map(Number);
  return h * 60 + m;
}

// Local tangent plane at Rynek Główny. Coordinates are latitude, longitude.
function length(points: number[][]) {
  let metres = 0;
  for (let i = 1; i < points.length; i++) {
    const [lat, lon] = points[i];
    const [prevLat, prevLon] = points[i - 1];
    metres += Math.hypot((lat - prevLat) * 111200, (lon - prevLon) * 71600);
  }
  return metres;
}

export function mappedWalk(id: string, brief: Brief, report?: Observation, now = Date.now()) {
  const start = 'West entrance to the Rynek passage';
  const first =
    id === 'A'
      ? 'Szewska at the square'
      : id === 'B'
        ? 'East exit of the passage'
        : 'Southwest side of Rynek';
  const second = 'Szewska · west end of mapped section';
  const path =
    id === 'A'
      ? ways[237397734].points.slice().reverse()
      : id === 'B'
        ? ways[337145503].points
        : ways[1427294724].points.slice().reverse();
  const transfer = [...ways[23257190].points, ...ways[1527224198].points.slice(1)];
  const direct = id === 'A' ? [...path, ...transfer.slice(1)] : path;
  const last = id === 'A' ? second : first;
  function leg(key: LegKey, label: string, points: number[][]) {
    const distance = length(points);
    const estimate = Math.ceil(distance / 60);
    const observed = report?.times[key];
    return {
      key,
      label,
      points,
      metres: Math.round(distance),
      estimate,
      observed,
      minutes: Math.max(estimate, Math.ceil(observed ?? 0)),
    };
  }
  const legs = [leg('first', 'Start → 1 · ' + first, path)];
  if (id === 'A') {
    const reach = leg('direct', 'Start → 2 · ' + second + ' (limit check only)', direct);
    const between = leg('transfer', '1 → 2 · Along Szewska', transfer);
    // Both checks follow the same outbound path. A slow segment affects reach,
    // and a slower end-to-end observation adds only the missing itinerary time.
    const raw = (l: typeof reach) => Math.max(length(l.points) / 60, l.observed ?? 0);
    reach.minutes = Math.max(reach.minutes, Math.ceil(raw(legs[0]) + raw(between)));
    between.minutes = Math.max(between.minutes, reach.minutes - legs[0].minutes);
    legs.push(reach, between);
  }
  if (brief.returnTrip)
    legs.push(leg('back', 'Return · Retrace from ' + last, direct.slice().reverse()));
  const departure = localInstant(brief.date, brief.start);
  // A pre-2B pilot report can only refer to the original replay date.
  const reportDate = report?.date ?? (brief.date === '2026-12-19' ? brief.date : '');
  const checkedAt = localInstant(reportDate, report?.checked ?? '');
  const age = departure == null || checkedAt == null ? NaN : (departure - checkedAt) / minute;
  let issue = '';
  if (report?.access === 'closed') issue = 'A path or viewpoint was reported closed or private.';
  else if (
    legs.some((l) => l.observed != null && (!Number.isFinite(l.observed) || l.observed <= 0))
  )
    issue = 'Invalid walking time. Enter positive minutes.';
  else if (report?.access !== 'open' || checkedAt == null || !Number.isFinite(age))
    issue = 'Access check missing for this route and its viewpoints.';
  else if (age < 0) issue = 'Access check is after departure.';
  else if (checkedAt > now) issue = 'Access check is in the future. Enter an observed date and time.';
  else if (age > 60) issue = 'Stale access check. Recheck within 60 minutes of departure.';
  return { start, end: brief.returnTrip ? start : last, legs, revision, report, reportDate, issue, age };
}

export type Walk = ReturnType<typeof mappedWalk>;
