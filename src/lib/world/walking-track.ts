import { metres, parsePoint, type Point } from './location';

export const GPX_BYTES = 1024 * 1024;
const MAX_POINTS = 4096, MAX_SEGMENTS = 128, MAX_STEP = 100, MAX_LENGTH = 15000, SNAP = 10;
const NS = 'http://www.topografix.com/GPX/1/1';
export type TrackError = 'size'|'invalid'|'empty'|'unmatched';
export type ImportedWalk = {
  points: Point[]; length: number; min: number; max: number; startGap: number; endGap: number;
};
type Parsed = {segments:Point[][]} | {error:TrackError};
const children = (node:Element,tag:string) => Array.from(node.children).filter(el=>el.namespaceURI===NS && el.localName===tag);

/** A geometry reader, not an XML Schema validator. Never insert parsed nodes into the page. */
export function parseWalkingGPX(bytes:ArrayBuffer):Parsed {
  if(bytes.byteLength>GPX_BYTES) return {error:'size'};
  let text:string;
  try{text=new TextDecoder('utf-8',{fatal:true}).decode(bytes);}catch{return {error:'invalid'};}
  // Do not process DTDs or arbitrary processing instructions. No schemas, URLs, links or
  // extensions are resolved. A single standard XML declaration is the only allowed PI.
  if(/<!DOCTYPE|<!ENTITY/i.test(text)||text.replace(/^<\?xml\s+[^?]*\?>/,'').includes('<?'))return {error:'invalid'};
  if(/^<\?xml\s+[^?]*encoding\s*=\s*["'](?!utf-8["'])/i.test(text))return {error:'invalid'};
  const doc=new DOMParser().parseFromString(text,'application/xml'),root=doc.documentElement;
  if(doc.getElementsByTagNameNS('*','parsererror').length||root.localName!=='gpx'||root.namespaceURI!==NS||
      root.getAttribute('version')!=='1.1'||!root.hasAttribute('creator'))return {error:'invalid'};
  let count=0,groups=0;const segments:Point[][]=[];
  for(const track of children(root,'trk')) for(const segment of children(track,'trkseg')) {
    if(++groups>MAX_SEGMENTS)return {error:'size'};
    if(Array.from(segment.children).some(el=>el.namespaceURI!==NS || !['trkpt','extensions'].includes(el.localName)))return {error:'invalid'};
    const path:Point[]=[];
    for(const point of children(segment,'trkpt')) {
      if(++count>MAX_POINTS)return {error:'size'};
      const p=parsePoint(point.getAttribute('lat')??'',point.getAttribute('lon')??'');
      if(!p||p.lon===180)return {error:'invalid'}; // GPX 1.1 longitude is [-180,180).
      path.push(p);
    }
    if(path.length>1)segments.push(path);
  }
  return segments.length?{segments}:{error:'empty'};
}

/** Match complete segments in either orientation; never stitch segments, interpolate endpoints,
 * map-match nearby roads, or infer missing paths across sparse recordings. */
export function matchSegment(segments:Point[][],a:Point,b:Point):ImportedWalk|undefined {
  if(metres(a,b)<=2*SNAP)return;
  let match:ImportedWalk|undefined;let candidates=0;
  for(const seg of segments){
    if(seg.length<2)continue;
    const f=seg[0],l=seg[seg.length-1];
    const forward=metres(a,f)<=SNAP&&metres(b,l)<=SNAP,reverse=metres(a,l)<=SNAP&&metres(b,f)<=SNAP;
    if(!forward&&!reverse)continue;
    if(++candidates>1)return;
    const points=forward?seg:seg.slice().reverse();
    let length=0,gap=false;
    for(let i=1;i<points.length;i++){const d=metres(points[i-1],points[i]);if(d>MAX_STEP){gap=true;break;}length+=d;}
    if(gap||!Number.isFinite(length)||length<1||length>MAX_LENGTH)continue;
    match={points,length,min:Math.max(1,Math.ceil(length/75)),max:Math.max(1,Math.ceil(length/50)),
      startGap:Math.ceil(metres(a,points[0])),endGap:Math.ceil(metres(b,points[points.length-1]))};
  }
  return match;
}

/** Conservative screening against reported POINTS, not boundaries. For a <=100 m arc,
 * any point on the arc lies within half the leg length of either vertex. */
export function nearRecordedWalk(w:ImportedWalk,p:Point):boolean {
  let prev=metres(p,w.points[0]);
  for(let i=1;i<w.points.length;i++){
    const cur=metres(p,w.points[i]);
    if(Math.min(prev,cur)<=52 && Math.min(prev,cur)<=metres(w.points[i-1],w.points[i])/2+2)return true;
    prev=cur;
  }
  return false;
}

/** A local tangent schematic, never a world projection. Use the short longitude change
 * through the date line; only compact, validated segments qualify. */
export function thumbnail(points:Point[]):number[][] {
  const rad=Math.PI/180,first=points[0],cos=Math.cos(first.lat*rad),sin=Math.sin(first.lat*rad);
  const local=points.map(p=>{
    const f=p.lat*rad,d=(p.lon-first.lon)*rad;
    return [Math.cos(f)*Math.sin(d),-(cos*Math.sin(f)-sin*Math.cos(f)*Math.cos(d))];
  });
  const xs=local.map(p=>p[0]),ys=local.map(p=>p[1]),left=Math.min(...xs),right=Math.max(...xs),top=Math.min(...ys),bottom=Math.max(...ys);
  const scale=Math.min(168/Math.max(1e-12,right-left),84/Math.max(1e-12,bottom-top));
  return local.map(([x,y])=>[+(90+(x-(left+right)/2)*scale).toFixed(2),+(48+(y-(top+bottom)/2)*scale).toFixed(2)]);
}
