import { localClock, localDate, localInstant, minute, type OutingWindow } from './local-time';

type Point = { lat: number; lon: number };
export const krakowSun = { lat: 50.062, lon: 19.937 };
export const solarVersion = 'standard-horizon-v1';
export const solarSource = 'https://gml.noaa.gov/grad/solcalc/calcdetails.html';
const rad = Math.PI / 180;
const sin = (d: number) => Math.sin(d * rad);
const cos = (d: number) => Math.cos(d * rad);
const wrap = (n: number) => ((n % 360) + 360) % 360;

// Julian-century solar coordinates and equation of time (Meeus, NOAA GML).
// Angles below are geometric; the standard horizon thresholds account for
// average refraction and the disc when defining sunrise/sunset.
export function sunPosition({ lat, lon }: Point, at: number) {
  const t = (at / 86_400_000 + 2440587.5 - 2451545) / 36525;
  const mean = wrap(280.46646 + t * (36000.76983 + t * 0.0003032));
  const anomaly = 357.52911 + t * (35999.05029 - 0.0001537 * t);
  const eccentricity = 0.016708634 - t * (0.000042037 + 0.0000001267 * t);
  const centre = sin(anomaly) * (1.914602 - t * (0.004817 + 0.000014 * t))
    + sin(2 * anomaly) * (0.019993 - 0.000101 * t)
    + sin(3 * anomaly) * 0.000289;
  const node = 125.04 - 1934.136 * t;
  const longitude = mean + centre - 0.00569 - 0.00478 * sin(node);
  const tilt = 23 + (26 + (21.448 - t * (46.815 + t * (0.00059 - t * 0.001813))) / 60) / 60
    + 0.00256 * cos(node);
  const declination = Math.asin(sin(tilt) * sin(longitude)) / rad;
  const y = Math.tan(tilt * rad / 2) ** 2;
  const equation = 4 / rad * (y * sin(2 * mean) - 2 * eccentricity * sin(anomaly)
    + 4 * eccentricity * y * sin(anomaly) * cos(2 * mean)
    - y * y * sin(4 * mean) / 2 - 1.25 * eccentricity ** 2 * sin(2 * anomaly));
  const hour = wrap(at / minute % 1440 / 4 + equation / 4 + lon) - 180;
  const elevation = Math.asin(Math.max(-1, Math.min(1,
    sin(lat) * sin(declination) + cos(lat) * cos(declination) * cos(hour),
  ))) / rad;
  const azimuth = wrap(Math.atan2(sin(hour), cos(hour) * sin(lat)
    - Math.tan(declination * rad) * cos(lat)) / rad + 180);
  return { elevation, azimuth };
}

/** The bounded pilot has four crossings on every supported day. No polar/city-profile fallback. */
export function horizons(point: Point, date: string) {
  const midnight = localInstant(date, '00:00');
  const noon = localInstant(date, '12:00');
  const late = localInstant(date, '23:59');
  if (midnight == null || noon == null || late == null || !Number.isFinite(point.lat) ||
      !Number.isFinite(point.lon) || Math.abs(point.lat) > 90 || Math.abs(point.lon) > 180) return;
  function crossing(threshold: number, rising: boolean) {
    let lo = rising ? midnight! : noon!, hi = rising ? noon! : late!;
    if ((sunPosition(point, lo).elevation >= threshold) === (sunPosition(point, hi).elevation >= threshold)) return;
    while (hi - lo > 1000) {
      const mid = (lo + hi) / 2;
      if ((sunPosition(point, mid).elevation < threshold) === rising) lo = mid;
      else hi = mid;
    }
    return (lo + hi) / 2;
  }
  const dawn = crossing(-6, true), rise = crossing(-0.833, true);
  const set = crossing(-0.833, false), dusk = crossing(-6, false);
  if (dawn == null || rise == null || set == null || dusk == null) return;
  return { dawn, rise, set, dusk };
}

type Horizons = NonNullable<ReturnType<typeof horizons>>;
export const estimatedClock = (at: number) => localClock(Math.round(at / minute) * minute);

function lightAt(at: number, h: Horizons): 'daylight' | 'twilight' | 'dark' {
  return at >= h.rise && at < h.set ? 'daylight'
    : at >= h.dawn && at < h.dusk ? 'twilight' : 'dark';
}
export const lightLabels = {
  daylight: 'Daylight potential',
  twilight: 'Civil twilight',
  dark: 'Outside civil twilight',
  crossing: 'Light changes during filming',
};
type Light = keyof typeof lightLabels;

export type TimedStop = { number: number; arrive: number; filmFrom: number; filmUntil: number };
function stopLight(stop: TimedStop, day: Horizons, point: Point) {
  const edges = [day.dawn, day.rise, day.set, day.dusk];
  const crossing = edges.some((at) => stop.filmFrom < at && stop.filmUntil >= at);
  const light: Light = crossing ? 'crossing' : lightAt(stop.filmFrom, day);
  const nearBoundary = edges.some((at) => at >= stop.filmFrom - 2 * minute && at <= stop.filmUntil + 2 * minute);
  return {
    ...stop, light, nearBoundary,
    opening: sunPosition(point, stop.filmFrom), closing: sunPosition(point, stop.filmUntil),
  };
}
type Budget = { first: number; setup: number; filming: number[]; transfer: number; back: number; contingency: number };

export function daylightForPlan(date: string, window: OutingWindow, b: Budget, now = Date.now(), point = krakowSun) {
  const day = horizons(point, date);
  if (!day || localDate(window.start) !== date || b.filming.length < 1 ||
      ![b.first, b.setup, b.transfer, b.back, b.contingency, ...b.filming].every(n => Number.isFinite(n) && n >= 0)) return;
  let end = window.start;
  const stops = b.filming.map((dwell, i) => {
    const arrive = end + (i ? b.transfer : b.first) * minute;
    const filmFrom = arrive + (i ? 0 : b.setup) * minute;
    end = filmFrom + dwell * minute;
    return stopLight({ number: i + 1, arrive, filmFrom, filmUntil: end }, day, point);
  });
  const returnBy = end + b.back * minute;
  const bufferBy = returnBy + b.contingency * minute;
  return {
    version: solarVersion, point, date, computedAt: now, day, stops, returnBy, bufferBy, deadline: window.deadline,
    overrun: Math.max(0, (bufferBy - window.deadline) / minute),
    returnLight: lightAt(returnBy, day),
  };
}
export type Daylight = NonNullable<ReturnType<typeof daylightForPlan>>;

export function finishLight(saved: Daylight, at: number) {
  return saved.version === solarVersion && localDate(at) === saved.date ? lightAt(at, saved.day) : undefined;
}

export function currentLight(saved: Daylight, stop: TimedStop) {
  return saved.version === solarVersion && localDate(stop.filmFrom) === saved.date &&
    localDate(stop.filmUntil) === saved.date ? stopLight(stop, saved.day, saved.point ?? krakowSun) : undefined;
}
