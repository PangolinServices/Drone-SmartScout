import type { Brief } from './brief';

export const zone = 'Europe/Warsaw';
export const minute = 60_000;
const day = 24 * 60 * minute;
const formatter = new Intl.DateTimeFormat('en-GB', {
  timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit',
  hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
});

function fields(at: number) {
  const values = Object.fromEntries(formatter.formatToParts(at).map(({ type, value }) => [type, value]));
  return { date: values.year + '-' + values.month + '-' + values.day, clock: values.hour + ':' + values.minute };
}

export const localDate = (at: number) => fields(at).date;
export const localClock = (at: number) => fields(at).clock;

/** A civil minute must exist exactly once. Never guess which DST occurrence a user means. */
export function localInstant(date: string, clock: string): number | undefined {
  if (!/^20\d\d-\d\d-\d\d$/.test(date) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(clock)) return;
  const wall = date + 'T' + clock;
  const nominal = Date.parse(wall + 'Z');
  if (!Number.isFinite(nominal) || new Date(nominal).toISOString().slice(0, 16) !== wall) return;
  const offsets = new Set([nominal - day, nominal, nominal + day].map((sample) => {
    const { date: d, clock: c } = fields(sample);
    return Date.parse(d + 'T' + c + 'Z') - sample;
  }));
  const matches = [...offsets].map((offset) => nominal - offset)
    .filter((at) => {
      const shown = fields(at);
      return shown.date === date && shown.clock === clock;
    });
  if (matches.length === 1) return matches[0];
}

/** Mapped pilot: use the shorter of the elapsed budget and this same-day civil window. */
export function outingWindow(b: Pick<Brief, 'date' | 'start' | 'end' | 'total'>) {
  if (!Number.isFinite(b.total) || b.total <= 0 || b.start >= b.end) return;
  const start = localInstant(b.date, b.start);
  const end = localInstant(b.date, b.end);
  if (start == null || end == null || end <= start) return;
  const deadline = Math.min(end, start + b.total * minute);
  return { start, deadline, available: (deadline - start) / minute };
}
export type OutingWindow = NonNullable<ReturnType<typeof outingWindow>>;

/** Label the resolved offset only when the itinerary crosses the repeated hour. */
export function itineraryClock(at: number) {
  const { date, clock } = fields(at);
  if (localInstant(date, clock) != null) return clock;
  const offset = (Date.parse(date + 'T' + clock + 'Z') - Math.floor(at / minute) * minute) / (60 * minute);
  return clock + ' (UTC' + (offset >= 0 ? '+' : '') + offset + ')';
}
