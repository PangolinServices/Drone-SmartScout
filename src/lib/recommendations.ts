import coastMap from './wejscie24.json';
import rynek from './rynek.json';
import { coast, field, square, type Brief } from './brief';

export type GroundFinding = 'military-or-restricted' | 'photography-forbidden' | 'access-closed';
export type SiteRestriction = { flight?: true; ground?: GroundFinding };
export type RestrictionBook = Record<string, SiteRestriction>;
export const restrictionKey = 'smartscout-restrictions-v1';
const anchors = [square, coast, field];
export const hasLocalRestrictionAnchor = (place: string) => anchors.includes(place);

const coastNodes = Object.values(coastMap.nodes).map(({ lat, lon }) => [lat, lon]);
const squareNodes = Object.values(rynek.ways).flatMap(({ points }) => points);

/** Share a restriction only at the bundled paths' own public nodes,
 * with one metre of rounding tolerance. Not an area or jurisdiction lookup. */
export function knownGroundRestrictionAnchor(point: {lat: number; lon: number} | undefined) {
  if (!point || !Number.isFinite(point.lat) || !Number.isFinite(point.lon)) return;
  const near = ([lat, lon]: number[]) => {
    const n = (point.lat - lat) * 111_320;
    const e = (point.lon - lon) * 111_320 * Math.cos(lat * Math.PI / 180);
    return Math.hypot(n, e) <= 1;
  };
  if (squareNodes.some(near)) return square;
  if (coastNodes.some(near)) return coast;
}

/** Public mapped points for which this device already has a reported ground restriction.
 * The bundled nodes are not a boundary or permission database. */
export function reportedGroundNodes(book: RestrictionBook) {
  const groups=[[square,squareNodes],[coast,coastNodes]] as const;
  return groups.flatMap(([name,nodes])=>groundBlock(book[name]?.ground)
      ? nodes.map(([lat,lon])=>({lat,lon})) : []);
}

export function groundBlock(finding: GroundFinding | undefined) {
  switch (finding) {
    case 'military-or-restricted': return 'This site was reported restricted. No filming recommendations are shown.';
    case 'photography-forbidden': return 'Photography was reported prohibited at this site.';
    case 'access-closed': return 'Public access was reported closed or restricted.';
  }
}

export function recommendationBlock(
  brief: Pick<Brief, 'aerial' | 'prohibited' | 'demo'>,
  restriction?: SiteRestriction,
) {
  const site = groundBlock(restriction?.ground);
  if (site) return { kind: 'site' as const, reason: site };
  if (brief.aerial && (restriction?.flight || brief.prohibited || brief.demo === 'blocked'))
    return { kind: 'aerial' as const, reason: 'Drone flight was reported prohibited. No aerial recommendation or instructions are shown.' };
}

export function updateRestriction(book: RestrictionBook, place: string, value: SiteRestriction) {
  if (!hasLocalRestrictionAnchor(place)) return book;
  const next = { ...book };
  delete next[place];
  if (value.flight || value.ground) next[place] = value;
  return next;
}

export function parseRestrictions(raw: string | null): RestrictionBook {
  try {
    const data: unknown = JSON.parse(raw ?? '{}');
    if (!data || typeof data !== 'object' || Array.isArray(data)) return {};
    const book: RestrictionBook = {};
    for (const place of anchors) {
      const row = (data as Record<string, unknown>)[place];
      if (!row || typeof row !== 'object' || Array.isArray(row)) continue;
      const item = row as { flight?: unknown; ground?: unknown };
      const entry: SiteRestriction = {};
      if (item.flight === true) entry.flight = true;
      if (item.ground === 'military-or-restricted' || item.ground === 'photography-forbidden' || item.ground === 'access-closed')
        entry.ground = item.ground;
      if (entry.flight || entry.ground) book[place] = entry;
    }
    return book;
  } catch {
    return {};
  }
}
