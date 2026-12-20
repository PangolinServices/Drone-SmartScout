import { localInstant, minute } from './local-time';
import coastMap from './wejscie24.json';
import { coast, square, type Brief } from './brief';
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

// Short pedestrian segments in a local tangent plane, adapting longitude to latitude. Coordinates are latitude, longitude.
function length(points: number[][]) {
  let metres = 0;
  for (let i = 1; i < points.length; i++) {
    const [lat, lon] = points[i];
    const [prevLat, prevLon] = points[i - 1];
    metres += Math.hypot((lat - prevLat) * 111200, (lon - prevLon) * 111200 * Math.cos((lat + prevLat) * Math.PI / 360));
  }
  return metres;
}

export function mappedWalk(id: string, brief: Brief, report?: Observation, now = Date.now()) {
  const coastal = brief.place === coast && ['K', 'P'].includes(id);
  if (!coastal && (brief.place !== square || !['A', 'B', 'C'].includes(id)))
    throw new RangeError('No mapped geometry for this idea and start.');
  const coastPoints = (way: keyof typeof coastMap.ways) =>
    coastMap.ways[way].nodes.map(key => {
      const n = coastMap.nodes[key as keyof typeof coastMap.nodes];
      return [n.lat, n.lon];
    });
  const start = coastal ? 'Janusza Korczaka · start of Wejście 24 footway' : 'West entrance to the Rynek passage';
  const first = coastal ? 'Wejście 24 · end of the paved footway' :
    id === 'A'
      ? 'Szewska at the square'
      : id === 'B'
        ? 'East exit of the passage'
        : 'Southwest side of Rynek';
  const second = coastal ? 'Wejście 24 · end of mapped sand path' : 'Szewska · west end of mapped section';
  const path = coastal ? coastPoints('25941601') :
    id === 'A'
      ? ways[237397734].points.slice().reverse()
      : id === 'B'
        ? ways[337145503].points
        : ways[1427294724].points.slice().reverse();
  const transfer = coastal ? coastPoints('972505809') : [...ways[23257190].points, ...ways[1527224198].points.slice(1)];
  const twoStops = id === 'K' || id === 'A';
  const direct = twoStops ? [...path, ...transfer.slice(1)] : path;
  const last = twoStops ? second : first;
  // A planning assumption, not a measured pace: allow 40 m/min on this short sand section.
  const pathTime = length(path) / 60;
  const transferTime = length(transfer) / (coastal ? 40 : 60);
  function leg(key: LegKey, label: string, points: number[][]) {
    const distance = length(points);
    const expected = key === 'first' ? pathTime : key === 'transfer' ? transferTime : twoStops ? pathTime + transferTime : pathTime;
    const estimate = Math.ceil(expected);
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
  if (twoStops) {
    const reach = leg('direct', 'Start → 2 · ' + second + ' (limit check only)', direct);
    const between = leg('transfer', coastal ? '1 → 2 · Mapped sand section' : '1 → 2 · Along Szewska', transfer);
    // Both checks follow the same outbound path. A slow segment affects reach,
    // and a slower end-to-end observation adds only the missing itinerary time.
    const raw = (l: typeof reach) => Math.max(l.key === 'first' ? pathTime : transferTime, l.observed ?? 0);
    reach.minutes = Math.max(reach.minutes, Math.ceil(raw(legs[0]) + raw(between)));
    between.minutes = Math.max(between.minutes, reach.minutes - legs[0].minutes);
    legs.push(reach, between);
  }
  if (brief.returnTrip)
    legs.push(leg('back', 'Return · Retrace from ' + last, direct.slice().reverse()));
  const departure = localInstant(brief.date, brief.start);
  // A pre-2B pilot report can only refer to the original replay date.
  const reportDate = report?.date ?? (!coastal && brief.date === '2026-12-19' ? brief.date : '');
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
  return { city: coastal ? coast : 'Kraków', start, end: brief.returnTrip ? start : last, legs, revision: coastal ? coastMap.revision : revision, report, reportDate, issue, age };
}

export type Walk = ReturnType<typeof mappedWalk>;
