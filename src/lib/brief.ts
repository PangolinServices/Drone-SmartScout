import type { PilotReport } from './airspace';
import { exactBrief, polishExample, polishCoastExample, polishSailExample, type BriefLanguage } from './brief-language';

export const square = 'Rynek Główny, Kraków';
export const coast = 'Krynica Morska';
export const coastExample = 'I have 60 minutes in Krynica Morska including return, within a ten-minute walk of the start. Make a quiet ground film about pines, sand and water.';
export const isMapped = (b: { demo: string; place: string }) => b.demo === 'mapped' || b.demo === 'coast' || b.place === coast;
export const field = 'Fictional field, Poland';
export const example =
  'I have 45 minutes around Rynek Główny on Saturday morning. Keep me within a five-minute walk of the square. I’d like a moody short film about Kraków before it wakes up. Find me an angle most people walk past.';

const sailExample =
  'Show the texture of a red sail on grass, then reveal its shape in the landscape.';

const equivalentSamples = new Map([
  [exactBrief(polishExample), example],
  [exactBrief(polishCoastExample), coastExample],
  [exactBrief(polishSailExample), sailExample],
]);
const sampleInput = (text: string) => equivalentSamples.get(exactBrief(text)) ?? text;

export function builtInBriefLanguage(text: string): BriefLanguage | undefined {
  const exact = exactBrief(text);
  if (equivalentSamples.has(exact)) return 'pl';
  if ([example, coastExample, sailExample].some(sample => exactBrief(sample) === exact)) return 'en';
}

// Recognising a few numbers in a custom prompt does not establish that the
// requested place, time or subject can be represented by the local data.
export function needsFixtureReview(prompt: string) {
  const pattern = (text: string) =>
    text
      .trim()
      .toLowerCase()
      .replace(/[’]/g, "'")
      .replace(/[‑–]/g, '-')
      .replace(/\b(\d+|zero|one|two|three|four|five|six|seven|eight|nine|ten)\b(?=[ -]+min)/g, '#')
      .replace(/\s+/g, ' ');
  return !['', pattern(example), pattern(sailExample), pattern(coastExample)].includes(pattern(sampleInput(prompt)));
}

export type Brief = {
  demo: string;
  prompt: string;
  place: string;
  date: string;
  start: string;
  end: string;
  mood: string;
  subject: string;
  equipment: string;
  hidden: boolean;
  walk: number;
  total: number;
  returnTrip: boolean;
  target: number;
  aerial: boolean;
  model: string;
  otherModel: string;
  assisted: boolean;
  dronie: boolean;
  circle: boolean;
  packType: string;
  packs: number;
  endurance: number | null;
  reserve: number | null;
  recovery: number | null;
  flight: number | null;
  window: number | null;
  prohibited: boolean;
  notes: string;
  pilotReport?: PilotReport;
  manual?: string[];
};

export function initialBrief(demo: string, lang: BriefLanguage = 'en'): Brief {
  const coastal = demo === 'coast';
  const sail = ['sail', 'generic', 'blocked'].includes(demo);
  const mini = sail && demo !== 'generic';
  return {
    demo,
    prompt: lang === 'pl'
      ? coastal ? polishCoastExample : sail ? polishSailExample : demo ? polishExample : ''
      : coastal ? coastExample : sail ? sailExample : demo ? example : '',
    place: coastal ? coast : sail ? field : square,
    date: '2026-12-19',
    start: '08:00',
    end: coastal ? '09:00' : '08:45',
    mood: coastal ? 'Melancholic' : sail ? 'Quiet' : 'Moody',
    subject: coastal ? 'Pines, sand and water' : sail ? 'Red sail' : 'Kraków before it wakes up',
    equipment: 'Phone or camera',
    hidden: !sail,
    walk: coastal ? 10 : sail ? 0 : 5,
    total: coastal ? 60 : 45,
    returnTrip: true,
    target: demo === 'long' ? 30 : 15,
    aerial: sail,
    model: mini ? 'Mini 3 Pro' : 'Generic',
    otherModel: '',
    assisted: mini,
    dronie: mini,
    circle: mini,
    packType: mini ? 'Standard' : 'Unknown',
    packs: 1,
    endurance: mini ? 20 : null,
    reserve: mini ? 6 : null,
    recovery: mini ? 3 : null,
    flight: sail ? 12 : null,
    window: null,
    prohibited: demo === 'blocked',
    notes: '',
  };
}

export function aircraft(b: Brief, model: string): Brief {
  const mini = model === 'Mini 3 Pro';
  return {
    ...b,
    model,
    assisted: false,
    dronie: mini,
    circle: mini,
    packs: 1,
    otherModel: '',
    packType: mini ? 'Standard' : 'Unknown',
    endurance: null,
    reserve: null,
    recovery: null,
  };
}

export function resolvePlace(name: string) {
  const clean = name
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/ł/g, 'l');
  if (
    ['krakow', 'rynek glowny', 'rynek glowny, krakow', 'main market square, krakow'].includes(clean)
  )
    return square;
  if (['krynica morska','wejscie 24, krynica morska'].includes(clean)) return coast;
  if (['fictional field', 'fictional field, poland', 'fikcyjne pole', 'fikcyjne pole, polska'].includes(clean)) return field;
  return name;
}

// The demo recognises a small grammar. Leave unfamiliar wording intact for manual review.
export function infer(prompt: string) {
  const numbers = [
    'zero',
    'one',
    'two',
    'three',
    'four',
    'five',
    'six',
    'seven',
    'eight',
    'nine',
    'ten',
  ];
  const text = sampleInput(prompt)
    .toLowerCase()
    .replace(/[‑–]/g, '-')
    .replace(/\b(zero|one|two|three|four|five|six|seven|eight|nine|ten)\b(?=[ -]+min)/g, (word) =>
      String(numbers.indexOf(word)),
    );
  const patch: Partial<Brief> = {};
  if (/rynek główny|krak[oó]w/.test(text)) patch.place = square;
  if (/fictional field|red sail/.test(text)) patch.place = field;
  if (/krynica morska/.test(text)) patch.place = 'Krynica Morska';
  const date = text.match(/\b\d{4}-\d\d-\d\d\b/);
  if (date) patch.date = date[0];
  else if (/saturday morning|19 dec(ember)? 2026/.test(text)) patch.date = '2026-12-19';
  const window = text.match(
    /\b([01]?\d|2[0-3]):([0-5]\d)\s*(?:to|[-–])\s*([01]?\d|2[0-3]):([0-5]\d)\b/,
  );
  if (window) {
    patch.start = window[1].padStart(2, '0') + ':' + window[2];
    patch.end = window[3].padStart(2, '0') + ':' + window[4];
  }
  for (const match of text.matchAll(/\b(\d+(?:\.\d+)?)[ -]*min(?:ute)?s?\b/g)) {
    const before = text.slice(0, match.index);
    const after = text.slice(match.index! + match[0].length);
    if (
      /^\s*(walk|on foot)/.test(after) ||
      (/(?:within|walk|on foot)\s*(?:a )?$/.test(before) && !/^\s*(?:total|including)/.test(after))
    )
      patch.walk = +match[1];
    else if (!/^\s*(flight|airborne|per battery|of flight)/.test(after)) patch.total = +match[1];
  }
  const seconds = text.match(/\b(\d+)[ -]*sec(?:ond)?s?\b/);
  if (seconds) patch.target = +seconds[1];
  if (/one[- ]way|no return/.test(text)) patch.returnTrip = false;
  else if (/including return|round trip/.test(text)) patch.returnTrip = true;
  if (/hidden gems?|people walk past/.test(text)) patch.hidden = true;
  const mood = text.match(/\b(moody|quiet|melancholic|bright|cheerful)\b/);
  if (mood) patch.mood = mood[1][0].toUpperCase() + mood[1].slice(1);
  return patch;
}

export function reconcile(b: Brief, prompt: string, pending: Partial<Brief> = {}) {
  const previous = infer(b.prompt);
  const brief = { ...b, prompt };
  const proposed = infer(prompt);
  const conflicts: Partial<Brief> = {};
  for (const key of Object.keys(proposed) as (keyof Brief)[]) {
    const value = proposed[key];
    if (value === b[key] || (value === previous[key] && !(key in pending))) continue;
    const manual =
      b.manual?.includes(key) || (previous[key] !== undefined && previous[key] !== b[key]);
    Object.assign(manual ? conflicts : brief, { [key]: value });
  }
  return { brief, conflicts };
}
