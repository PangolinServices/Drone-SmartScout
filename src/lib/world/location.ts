import places from './places.json';
import coast from '../wejscie24.json';
import { mappedWalk } from '../walking';
import { initialBrief } from '../brief';

export type Point = { lat: number; lon: number };
export type Pin = Point & { name: string; country?: string };
export type Site = 'unknown' | 'no-known-block' | 'military-or-restricted' | 'photography-forbidden' | 'access-closed';
export const blocked = (site: Site) => !['unknown', 'no-known-block'].includes(site);
export function parsePoint(lat: string, lon: string): Point | undefined {
  const num = (s: string) => /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(s.trim()) ? Number(s) : NaN;
  const a = num(lat), o = num(lon);
  return Number.isFinite(a) && Number.isFinite(o) && Math.abs(a) <= 90 && Math.abs(o) <= 180 ? { lat: a, lon: o } : undefined;
}
const fold = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
// A verified display alias for the occupied source row; never substitute coordinates.
type PlaceLabel = {name:string;country:string};
export const listedName=(p:PlaceLabel,lang:'pl'|'en')=>lang==='pl'&&p.name==='Warsaw'&&p.country==='Poland'?'Warszawa':p.name;
export const listedCountry=(country:string,lang:'pl'|'en')=>lang==='pl'&&country==='Poland'?'Polska':country;
export function searchPlaces(query: string,lang:'pl'|'en'='en') {
  const q = fold(query);
  if (q.length < 2) return [];
  return places.filter(p => fold(p.name).includes(q)||fold(listedName(p,lang)).includes(q)).sort((a,b) =>
    Number(fold(b.name).startsWith(q)) - Number(fold(a.name).startsWith(q)) || a.name.localeCompare(b.name)).slice(0,8);
}
export const indexSize = places.length;
export function metres(a: Point, b: Point) {
  const rad = Math.PI / 180;
  const h = Math.sin((b.lat-a.lat)*rad/2)**2 + Math.cos(a.lat*rad)*Math.cos(b.lat*rad)*Math.sin((b.lon-a.lon)*rad/2)**2;
  return 12742017.6 * Math.asin(Math.sqrt(Math.max(0,Math.min(1,h))));
}
export function localEstimate(a: Point,b: Point) {
  const direct = metres(a,b);
  if (direct < 2 || direct > 15000) return undefined;
  // Illustrative one-way budgeting assumptions, not empirical coverage or a probability interval.
  const lo = Math.max(1,Math.ceil(direct*1.25/75)), hi = Math.max(lo+1,Math.ceil(direct*1.8/50));
  return { direct, lo, hi };
}
export type WalkResult = { metres: number; minutes: number; source: string; revision: string; nearMetres: number };
export const coastExample = [coast.nodes['4313595699'], coast.nodes['9000818057']].map(({lat,lon})=>({lat,lon}));
const point = (p: number[]) => ({lat:p[0],lon:p[1]});
// Only endpoints of the published, reviewed legs qualify. A coordinate crossing
// or a nearby vertex is not proof of a shared pedestrian connection.
const curated = [['coast','K'],['coast','P'],['mapped','A'],['mapped','B'],['mapped','C']].flatMap(([demo,id])=>{
  const walk=mappedWalk(id,initialBrief(demo),undefined,0);
  return walk.legs.filter(l=>l.key!=='back').map(l=>({
    a:point(l.points[0]),b:point(l.points[l.points.length-1]),
    metres:l.metres,minutes:l.estimate,source:'Bundled OpenStreetMap footways · '+walk.revision,revision:walk.revision
  }));
});
export function bundledWalk(a: Point,b: Point): WalkResult | undefined {
  for(const leg of curated){
    const near=Math.max(metres(a,leg.a),metres(b,leg.b));
    if(near<=1) return {metres:leg.metres,minutes:leg.minutes,source:leg.source,revision:leg.revision,nearMetres:Math.ceil(near)};
    // Reverse estimates are shown only for the same curated geometry, not an assertion of access.
    const reverse=Math.max(metres(b,leg.a),metres(a,leg.b));
    if(reverse<=1)return {metres:leg.metres,minutes:leg.minutes,source:leg.source,revision:leg.revision,nearMetres:Math.ceil(reverse)};
  }
}
export type SiteRecord = {pin:Point; finding: Site};
export function recordedSite(records: SiteRecord[], a?:Point,b?:Point): Site {
  const match=records.find(r=>blocked(r.finding)&&[a,b].some(p=>p&&metres(p,r.pin)<=1));return match?.finding??'unknown';
}
