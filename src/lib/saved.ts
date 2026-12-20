import { minute } from './local-time';
import type { Brief } from './brief';
import type { Idea, Result } from './planner';

export interface Guide {
  key: string;
  savedAt: string;
  brief: Brief;
  idea: Idea;
  result: Result;
  elapsed: number;
  started: boolean;
  startedAsRehearsal?: boolean; // Keep a deliberate rehearsal from becoming a live outing.
  next: number;
  nextAt?: number; // elapsed minutes when the checklist last advanced
  skipped: number[];
  finished: boolean;
}

function localMinutes(time: string) {
  const [h, m] = time.split(':').map(Number);
  return h * 60 + m;
}

// No live positioning. Model walking/setup in order from the last checklist
// event. Only an explicit tick of the demo clock consumes elapsed minutes.
export function remaining(g: Guide) {
  const { result: r, brief: b } = g;
  const start = r.window ? r.window.start / minute : Math.max(480, localMinutes(b.start));
  const deadline = r.window ? r.window.deadline / minute : Math.min(525, localMinutes(b.end), start + b.total);
  const elapsed = g.started ? g.elapsed : 0;
  const left = Math.max(0, deadline - start - elapsed);
  const pending = g.finished ? [] : r.shots.slice(g.next);
  const stop = pending[0]?.stop;
  const sail = r.id === 'S';
  const wrap = sail ? 13 : 0;
  const reserve = r.back + r.contingency + wrap;

  const sinceChange = Math.max(0, elapsed - (g.nextAt ?? (g.next ? elapsed : 0)));
  let approach = g.next === 0 ? r.first : stop === 2 ? r.transfer : 0;
  let preparation = g.next === 0 ? r.setup + (sail ? 10 : 0) : 0;
  if (stop === 2 && g.skipped.includes(1)) {
    // At departure use the direct walk. In transit, keep the known route via
    // stop 1 and credit only the walk and setup time already used there.
    const skippedAt = g.nextAt ?? elapsed;
    approach = skippedAt === 0 ? r.approaches[1] : Math.max(0, r.first - skippedAt) + r.transfer;
    preparation = Math.max(0, r.setup - Math.max(0, skippedAt - r.first));
  }
  const transfer = stop === 1 && pending.some((s) => s.stop === 2) ? r.transfer : 0;
  const currentWalk = stop ? Math.max(0, approach - sinceChange) : 0;
  const walking = currentWalk + transfer;
  const setup = stop ? Math.max(0, preparation - Math.max(0, sinceChange - approach)) : 0;

  // The sail texture is already included in the opening setup. Distribute
  // each remaining stop's allowance across its shots, rounding only once.
  const share = (index: number) => {
    const n = r.shots[index].stop;
    if (sail && index === 0) return 0;
    const count = r.shots.filter((s, i) => s.stop === n && (!sail || i !== 0)).length;
    return r.filming[n - 1] / count;
  };
  const filming = Math.ceil(pending.reduce((sum, _, i) => sum + share(g.next + i), 0));
  const atStop = pending.filter(s => s.stop === stop);
  const stopDwell = Math.ceil(atStop.reduce((sum, _, i) => sum + share(g.next + i), 0));
  const available = Math.max(0, left - reserve - walking - setup);
  const shortfall = Math.max(0, reserve + walking + setup + filming - left);
  // Trim retakes first. When even one take per pending shot won't fit,
  // abandon the remaining sequence and protect the return.
  const takes = pending.reduce((sum, s) => sum + s.take, 0);
  const cut = takes > available * 60;
  const lost = cut ? pending.map((_, i) => g.next + i + 1) : [];
  return {
    left,
    walking,
    currentWalk,
    stop,
    stopDwell,
    elapsed,
    setup,
    wrap,
    reserve,
    available,
    filming,
    cut,
    lost,
    shortfall,
    deadline,
  };
}

// Resolve only after the transaction commits, including on browsers with storage quotas.
function transaction<T>(mode: IDBTransactionMode, action: (s: IDBObjectStore) => IDBRequest<T>) {
  return new Promise<T>((resolve, reject) => {
    const req = indexedDB.open('smartscout-guides', 1);
    req.onupgradeneeded = () => req.result.createObjectStore('plans', { keyPath: 'key' });
    req.onerror = () => reject(req.error);
    req.onsuccess = () => {
      const db = req.result;
      const tx = db.transaction('plans', mode);
      tx.onabort = () => reject(tx.error);
      try {
        const result = action(tx.objectStore('plans'));
        tx.oncomplete = () => resolve(result.result);
      } catch (error) {
        reject(error);
      } finally {
        db.close();
      }
    };
  });
}
export const listPlans = (): Promise<Guide[]> => transaction('readonly', (s) => s.getAll());
export const savePlan = (g: Guide) => transaction('readwrite', (s) => s.put(g));
export const removePlan = (key: string) => transaction('readwrite', (s) => s.delete(key));
