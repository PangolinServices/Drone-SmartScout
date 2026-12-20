import { mappedWalk, minutes, type Observation, type Walk } from './walking';
import { coast, field, square, isMapped, type Brief } from './brief';
import { prepareClips, type Clip } from './frames';
import { daylightForPlan, type Daylight } from './daylight';
import { outingWindow, type OutingWindow } from './local-time';
import { recommendationBlock, type SiteRestriction } from './recommendations';
import { makeShots, type Shot } from './shots';

/** One continuous block uses one pack. Never add endurance across packs. */
export function batteryBudget(
  endurance: number | undefined,
  reserve: number | undefined,
  recovery: number | undefined,
  work = 9,
) {
  if (
    endurance == null ||
    reserve == null ||
    recovery == null ||
    ![endurance, reserve, recovery, work].every((n) => Number.isFinite(n) && n >= 0)
  ) {
    return undefined;
  }
  const allowance = endurance - reserve - recovery;
  return { allowance, airborne: work + recovery, fits: work <= allowance, spare: allowance - work };
}

export function walkProblem(approaches: number[], limit: number) {
  if (
    !Number.isFinite(limit) ||
    !approaches.length ||
    approaches.some((n) => !Number.isFinite(n) || n < 0)
  )
    return 'Walking time unverified.';
  const i = approaches.findIndex((n) => n > limit);
  return i === -1
    ? ''
    : `Stop ${i + 1} is ${approaches[i]} min from the start. Your limit is ${limit}.`;
}

export interface Idea {
  id: string;
  title: string;
  story: string;
  first: number;
  condition: string;
}

const city: Idea[] = [
  {
    id: 'A',
    title: 'Before the shutters lift',
    first: 4,
    story: 'Start on a shutter latch and pull back as the street wakes up.',
    condition: 'Look for side light or use the grain of the wood.',
  },
  {
    id: 'B',
    title: 'A square through an arch',
    first: 3,
    story: 'Frame a bright slice of the square through a dark opening.',
    condition: 'If contrast fades, hold the arch against the sky.',
  },
  {
    id: 'C',
    title: 'A second skyline',
    first: 2,
    story: 'Tilt from a puddle to the rooftops above it.',
    condition: 'Use a shop window if the paving is dry.',
  },
  {
    id: 'D',
    title: 'The clock holds its breath',
    first: 5,
    story: 'Match the sweep of a clock hand to the outline of the tower.',
    condition: 'Use the peak if the dial is difficult to see.',
  },
];

export function discover(b: Brief, restriction?: SiteRestriction): Idea[] {
  if (recommendationBlock(b, restriction)) return [];
  if (isMapped(b) ? ![square, coast].includes(b.place) || !outingWindow(b) : b.date !== '2026-12-19') return [];
  if (b.place === coast) {
    // Precomputed catalogue hint only; no route, daylight or media work during Browse.
    return !b.aerial && b.target === 15 && b.walk >= 4 ? [{
      id: 'K', title: 'Where the paving gives way', first: 4,
      story: 'Open on a pine detail if visible, follow the change from paving to sand, then look for a quiet horizon.',
      condition: 'In poor weather, frame a sheltered texture from accessible ground. No sea view or shelter is guaranteed.',
    }, {
      id: 'P', title: 'The last strip of paving', first: 4,
      story: 'Stay on the paved approach. Match a joint in the paving to a line in the trees, or make the whole edit from two stone textures.',
      condition: 'Paved-only alternative, no sand or water view needed. Requires its own access check; postpone if the paved approach is unsafe.',
    }] : [];
  }
  if (b.place === field) {
    return b.target === 15
      ? [
          {
            id: 'S',
            title: 'A red sail on the grass',
            first: 0,
            story: 'Reveal a triangle of red fabric against the open field.',
            condition: b.aerial
              ? 'Official review needed. Ground version available.'
              : 'Keep both angles on accessible ground.',
          },
        ]
      : [];
  }
  if (b.aerial || b.place !== square || ![15, 30].includes(b.target)) return [];
  return city
    .map((i) => (isMapped(b) ? { ...i, first: i.id === 'B' ? 1 : 2 } : i))
    .filter(
      (i) =>
        i.first <= b.walk &&
        (i.id !== 'D' || b.demo === 'four') &&
        (b.target !== 30 || i.id === 'B'),
    )
    .map((i) =>
      i.id === 'C' && b.demo === 'dry'
        ? {
            ...i,
            story: 'Match the reflected tower in shop glass to the real roofline.',
            condition: 'Find a clear reflection in the window.',
          }
        : { ...i },
    );
}

export interface Result {
  id: string;
  status: 'Eligible' | 'Creative only' | 'Blocked' | 'Check failed';
  reason: string;
  breakdown: string;
  total: number;
  shots: Shot[];
  sample: boolean;
  clips?: Clip[];
  quiet: boolean;
  assisted: boolean;
  airMinutes: number;
  first: number;
  back: number;
  transfer: number;
  setup: number;
  filming: number[];
  contingency: number;
  approaches: number[];
  walk?: Walk;
  window?: OutingWindow;
  daylight?: Daylight;
}

const rationale: Record<string, string> = {
  P: 'One viewpoint and no sand section. The shot list uses the paving itself if branches are not visible.',
  K: 'Two surfaces give the edit a cut even when the horizon disappears.',
  A: 'A quiet reveal in side light, even when the paving is dry.',
  B: 'The dark arch frames both towers from one spot.',
  C: 'A short walk to an unexpected upside-down opening.',
  D: 'Repeat the clock shape from detail to skyline.',
  S: 'Keep the seam and the triangle aligned from two ground angles.',
};

function check(idea: Idea, b: Brief, quiet: boolean, observation?: Observation): Result {
  const { id } = idea;
  const route = isMapped(b) && id !== 'S' ? mappedWalk(id, b, observation) : undefined;
  const window = route && outingWindow(b);
  const first = route?.legs[0].minutes ?? idea.first;
  const sail = id === 'S';
  const airborne = b.aerial;
  const approaches = route
    ? route.legs.filter((l) => l.key === 'first' || l.key === 'direct').map((l) => l.minutes)
    : id === 'A'
      ? [4, b.demo === 'barrier' ? 6 : 5]
      : [first];
  const back = route
    ? (route.legs.find((l) => l.key === 'back')?.minutes ?? 0)
    : b.returnTrip
      ? ({ A: 5, B: 4, C: 3, D: 5, S: 0 }[id] ?? NaN)
      : 0;
  const setup = sail ? 5 : 3;
  const transfer = route
    ? (route.legs.find((l) => l.key === 'transfer')?.minutes ?? 0)
    : id === 'A'
      ? 3
      : 0;
  const recovery = b.recovery ?? 3;
  const assisted = airborne && b.assisted && b.model === 'Mini 3 Pro' && (b.dronie || b.circle);
  // One missing move becomes a ground shot. Keep its three minutes and
  // the handoff in the outing, outside the reduced airborne block.
  const mixed = assisted && (!b.circle || !b.dronie);
  const work = mixed ? 5 : 9;
  const air = work + recovery;
  const filming = sail
    ? [airborne ? air + (mixed ? 4 : 0) : 12]
    : id === 'P' ? [20] : id === 'K' ? [10, 12] : id === 'A'
      ? [12, 13]
      : [id === 'B' ? 30 : id === 'C' ? 32 : 27];
  const recording = filming.reduce((t, n) => t + n);
  const contingency = 5;
  const total = first + transfer + setup + recording + back + contingency + (sail ? 23 : 0);
  const breakdown = sail
    ? `10 review + 5 setup and detail + ${airborne ? air + ' airborne (illustrative)' + (mixed ? ' + 4 ground and handoff' : '') : '12 ground filming'} + 13 wrap + 5 contingency`
    : `${first} walk + 3 setup + ${filming[0]} filming${transfer ? ' + ' + transfer + ' transfer + ' + filming[1] + ' filming' : ''}${b.returnTrip ? ' + ' + back + ' return' : ' · one-way'} + 5 contingency`;
  const result: Result = {
    id,
    first,
    approaches,
    walk: route,
    window,
    setup,
    filming,
    transfer,
    back,
    contingency,
    breakdown,
    total,
    status: 'Eligible',
    reason: quiet ? 'A higher crop keeps movement out of the frame.' : route && id === 'A'
      ? 'A quiet reveal: use side light if it reaches the shopfront, or show the wood grain.'
      : rationale[id],
    shots: [],
    sample: false,
    quiet,
    assisted,
    airMinutes: airborne ? air : 0,
  };
  function block(reason: string): Result {
    return { ...result, status: 'Blocked', reason, assisted: false };
  }

  if (airborne && (b.prohibited || b.demo === 'blocked'))
    return block('Reported prohibition at the field. Aerial shots excluded.');
  if (route?.report?.access === 'closed') return block(route.issue);
  if (!Number.isFinite(b.walk) || !Number.isFinite(total) || b.walk < 0)
    return { ...result, status: 'Check failed', reason: 'Walking time unverified.' };
  const walk = walkProblem(approaches, b.walk);
  if (walk) return block(walk);
  const duration =
    Math.min(minutes('08:45'), minutes(b.end)) - Math.max(minutes('08:00'), minutes(b.start));
  const available = route ? (window?.available ?? NaN) : Math.min(duration, b.total);
  if (!Number.isFinite(available) || !Number.isFinite(total))
    return { ...result, status: 'Check failed', reason: 'Outing time unverified.' };
  if (airborne) {
    if (b.packs < 1) return block('No usable pack.');
    if (b.window != null && air > b.window)
      return block(`${air - b.window} min over the reported window. Try a ground ending.`);
    if (b.flight != null && air > b.flight)
      return block(`The ${air} min sequence exceeds your flight limit.`);
    const pack = batteryBudget(
      b.endurance ?? undefined,
      b.reserve ?? undefined,
      b.recovery ?? undefined,
      work,
    );
    if (pack && !pack.fits)
      return block('One pack cannot cover the full sequence with reserve and recovery.');
    result.status = 'Creative only';
    const durationNote =
      !pack || b.flight == null
        ? 'Duration unverified. '
        : `${pack.allowance} min available for work on one pack. ${work} min planned + ${recovery} min recovery. `;
    result.reason =
      durationNote + 'Official review unresolved. Check the entire area and time window.';
  }
  if (total > available)
    return block(
      `Needs ${total} min including contingency. Only ${Math.max(0, available)} min available.`,
    );
  if (route?.issue) return { ...result, status: 'Check failed', reason: route.issue };
  return result;
}

/** One immutable brief and result set. Completed items are reusable only in this instance. */
export class Planner {
  private readonly brief: Brief;
  private readonly ideas: Idea[];
  private completed = new Map<string, Result>();
  private timers = new Map<string, ReturnType<typeof setTimeout>>();
  private mediaFailureUsed = false;
  private prior = new Map<string, Result>();
  selected: string[] = [];
  stages: Record<string, string> = {};
  trace: string[] = [];
  slow = '';
  failRoute = '';

  constructor(
    b: Brief,
    private readonly revision: number,
    private update: () => void = () => {},
    restriction?: SiteRestriction,
  ) {
    this.brief = { ...b };
    this.ideas = discover(b, restriction);
  }

  get busy() {
    return this.timers.size > 0;
  }

  get results(): Result[] {
    return this.selected.flatMap((id) => this.completed.get(id) ?? []);
  }

  get recommended(): string | null {
    if (this.busy) return null;
    const eligible = this.results.filter((r) => r.status === 'Eligible');
    return eligible.length > 1 ? eligible.map((r) => r.id).sort()[0] : null;
  }

  confirm(ids: string[], revision: number) {
    if (
      this.busy ||
      revision !== this.revision ||
      !Array.isArray(ids) ||
      !ids.length ||
      ids.length > 3 ||
      new Set(ids).size !== ids.length ||
      ![...ids].every((id) => this.ideas.some((i) => i.id === id))
    )
      return false;
    this.selected = [...ids];
    this.stages = {};
    for (const id of ids) {
      const cached = this.completed.get(id);
      if (cached) this.finish(cached);
      else this.analyse(id);
    }
    this.update();
    return true;
  }

  cancel() {
    this.timers.forEach((timer) => clearTimeout(timer));
    this.timers.clear();
    for (const [id, r] of this.prior) this.completed.set(id, r);
    this.prior.clear();
    this.stages = {};
    this.selected = [];
    this.update();
  }

  observe(id: string, report: Observation) {
    const r = this.completed.get(id);
    if (!r?.walk || !this.selected.includes(id)) return false;
    // A changed report invalidates the old decision even if rechecking is cancelled.
    this.observations.set(id, structuredClone(report));
    this.completed.delete(id);
    this.analyse(id, r.quiet);
    this.update();
    return true;
  }

  private observations = new Map<string, Observation>();

  retry(id: string) {
    const r = this.completed.get(id);
    if (!this.selected.includes(id) || !r || r.status === 'Blocked' || r.sample) return false;
    this.prior.set(id, r);
    this.completed.delete(id);
    if (r.status === 'Check failed') this.analyse(id);
    else this.render(r);
    this.update();
    return true;
  }

  refine(id: string) {
    const r = this.completed.get(id);
    if (!this.selected.includes(id) || !r || r.status !== 'Eligible' || r.quiet || id !== 'B')
      return false;
    this.prior.set(id, r);
    this.completed.delete(id);
    this.analyse(id, true);
    this.update();
    return true;
  }

  private schedule(id: string, stage: string, next: () => void) {
    this.stages[id] = stage;
    const delay = this.slow === id ? 550 : 110 + this.selected.indexOf(id) * 40;
    const timer = setTimeout(() => {
      if (this.timers.get(id) !== timer) return;
      this.timers.delete(id);
      next();
      this.update();
    }, delay);
    this.timers.set(id, timer);
  }

  private analyse(id: string, quiet = false) {
    const idea = this.ideas.find((i) => i.id === id)!;
    const b = this.brief;
    this.trace.push(id + ':analysis');
    this.schedule(id, 'Checking walks', () => {
      const r = check(idea, b, quiet, this.observations.get(id));
      if (r.status === 'Blocked') return this.finish(r);
      if (this.failRoute === id) {
        this.failRoute = '';
        return this.finish({
          ...r,
          status: 'Check failed',
          reason: 'Walking route unavailable. Retry the route check.',
        });
      }
      if (r.status === 'Check failed') return this.finish(r);
      this.schedule(id, 'Checking light', () => {
        if (r.window && r.walk) {
          const [lat, lon] = r.walk.legs[0].points[0];
          r.daylight = daylightForPlan(b.date, r.window, r, Date.now(), { lat, lon });
        }
        // Only the simulated 07:55 observation exists in the fixed examples.
        else if (minutes(b.start) > minutes('08:05'))
          return this.finish({
            ...r,
            status: 'Blocked',
            reason: 'The first light window has passed.',
          });
        this.schedule(id, 'Planning shots', () => {
          this.trace.push(id + ':shots');
          r.shots = makeShots(id, {
            quiet: r.quiet,
            long: b.target === 30,
            dry: b.demo === 'dry',
            ground: !b.aerial,
            assisted: r.assisted,
            circle: b.circle,
            dronie: b.dronie,
          });
          // Keep the edit timeline and visual markers, never aerial capture directions.
          if (b.aerial) r.shots = r.shots.map(s => ({ ...s, cue: '', fallback: '', allowance: '' }));
          this.render(r);
        });
      });
    });
  }

  private render(r: Result) {
    this.schedule(r.id, 'Making sample', () => {
      this.trace.push(r.id + ':render');
      // The player consumes the prepared shot timeline directly. Validate the
      // complete edit and contiguous sample excerpts before offering playback.
      let edit = 0,
        sample = 0;
      const valid = r.shots.every((shot) => {
        if (shot.start !== edit || shot.end <= edit || shot.end - edit > shot.take) return false;
        edit = shot.end;
        if (shot.sampleStart == null) return shot.sampleEnd == null;
        if (shot.sampleStart !== sample || shot.sampleEnd == null || shot.sampleEnd <= sample)
          return false;
        sample = shot.sampleEnd;
        return true;
      });
      const fail = this.brief.demo === 'retry' && r.id === 'B' && !this.mediaFailureUsed;
      if (fail) this.mediaFailureUsed = true;
      const ready = !fail && valid && edit === this.brief.target && sample === 15;
      const clips = ready
        ? prepareClips(
            r.id,
            r.shots,
            r.quiet,
            this.brief.demo === 'dry',
            !this.brief.aerial,
            r.assisted,
          )
        : undefined;
      this.finish({ ...r, sample: ready, clips });
    });
  }

  private finish(r: Result) {
    this.prior.delete(r.id);
    this.completed.set(r.id, r);
    this.stages[r.id] = r.sample ? 'Ready' : r.shots.length ? 'Sample unavailable' : r.status;
  }
}
