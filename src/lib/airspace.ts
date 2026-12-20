import type { Brief } from './brief';
import { field, square } from './brief';
import { localDate, localInstant } from './local-time';

// Static source links only. Never append a place, plan ID, report or referrer.
export const pansa = 'https://www.pansa.pl/en/dronetower/';
export const jurisdictionNotice = 'Local laws and requirements apply. You are responsible for checking and complying with them.';
export const polishDemoPlace = (place: string) => [field, square, 'Krynica Morska'].includes(place);
export function officialSites(place: string) {
  return polishDemoPlace(place) ? { dronemap: 'https://dronemap.pansa.pl/', dronetower: pansa } : undefined;
}

type Fields = {
  area: string; height: string; mass: string; category: string;
  source: string; checked: string; affected: string; notes: string;
};
type Draft = Fields & { windowLimit: number | null; prohibition: boolean };
export type PilotReport = Fields & { scope: string; changed: boolean };

function scope(b: Brief) {
  // Local saved-study data only. Bind the report to the brief; cannot be used as evidence for another.
  return JSON.stringify([b.place,b.date,b.start,b.end,b.total,b.returnTrip,b.model,b.otherModel,b.packType,b.assisted,b.dronie,b.circle,b.flight,b.recovery]);
}

export function draftFor(b: Brief): Draft {
  const r = b.pilotReport;
  return { area:r?.area ?? '', height:r?.height ?? '', mass:r?.mass ?? '', category:r?.category ?? '',
    source:r?.source ?? '', checked:r?.checked ?? '', affected:r?.affected ?? '2 and 3',
    notes:r?.notes ?? b.notes, windowLimit:b.window, prohibition:b.prohibited };
}

export function applyReview(b: Brief, d: Draft): Brief {
  const r = b.pilotReport;
  const { windowLimit, prohibition, ...fields } = d;
  const changedContext = r && (r.changed || r.scope !== scope(b) || (['area','height','mass','category','affected'] as const).some(k => r[k] !== fields[k]));
  const changed = Boolean(changedContext && r && (!fields.checked || fields.checked <= r.checked));
  return {...b, notes:fields.notes, prohibited:b.demo === 'blocked' || prohibition,
    window:windowLimit != null && Number.isFinite(windowLimit) && windowLimit >= 0 ? windowLimit : null,
    pilotReport:{...fields, scope:scope(b), changed}};
}

type State = {label:'Review needed'|'Recheck'|'Blocked'|'Limits reported'; reason:string};
export function reviewState(b: Brief, now: number, offline: boolean, saved: boolean): State {
  if (b.prohibited || b.demo === 'blocked') return {label:'Blocked',reason:'A prohibition was reported. Use the ground alternative.'};
  if (!polishDemoPlace(b.place)) return {label:'Review needed',reason:'No local authority review is integrated for this place.'};
  if (offline) return {label:'Recheck', reason:'The official source is unavailable offline.'};
  if (saved) return {label:'Recheck', reason:'A saved study is a record, not a current check.'};
  const r = b.pilotReport;
  if (!r) return b.window != null || b.notes ? {label:'Recheck', reason:'Earlier notes have no structured review record.'} :
    {label:'Review needed', reason:'No pilot review recorded.'};
  if (r.scope !== scope(b) || r.changed) return {label:'Recheck',reason:'The plan or its review inputs changed. Record a new check.'};
  if (!r.checked || !r.source?.trim()) return {label:'Review needed',reason:'Add the source and time of the check.'};
  const [day,clock] = r.checked.split('T');
  const at = localInstant(day,clock ?? '');
  const end = localInstant(b.date,b.end);
  // Conservative display rule, not a legal validity period: no later than the visit's end, same local date.
  if (at == null || at > now || end == null || end <= now || localDate(now) !== day || day !== b.date)
    return {label:'Recheck',reason:'The check time is past, future or ambiguous for this outing.'};
  if (![r.area,r.category,r.affected].every(v => v?.trim()) || ![r.height,r.mass].every(v => /^\d+(?:\.\d+)?$/.test(v) && Number.isFinite(Number(v)) && Number(v)>0))
    return {label:'Review needed',reason:'The area, height, configured mass, category and affected shots must be recorded.'};
  if (b.window == null && !r.notes?.trim()) return {label:'Review needed',reason:'No constraint was recorded.'};
  return {label:'Limits reported',reason:'Pilot notes only. They do not authorise an outing.'};
}
