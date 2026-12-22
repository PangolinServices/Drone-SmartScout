import {object,type Point} from './contract';

type XY=[number,number];
const valid=(p:Point)=>Number.isFinite(p.lon)&&Math.abs(p.lon)<=180&&Number.isFinite(p.lat)&&Math.abs(p.lat)<=90;
const around=(lon:number,origin:number)=>((lon-origin+540)%360)-180;
const equal=(a:XY,b:XY)=>a[0]===b[0]&&a[1]===b[1];

// Returns outside, on boundary, or inside. A hole's boundary is excluded.
function relation(p:XY,ring:XY[]):0|1|2 {
 let inside=false;
 for(let i=1;i<ring.length;i++){
   const [ax,ay]=ring[i-1],[bx,by]=ring[i];
   if(ax===bx&&ay===by)continue;
   if(p[0]>=Math.min(ax,bx)&&p[0]<=Math.max(ax,bx)&&p[1]>=Math.min(ay,by)&&p[1]<=Math.max(ay,by)&&
     Math.abs((bx-ax)*(p[1]-ay)-(by-ay)*(p[0]-ax))<=1e-12)return 1;
   if((ay>p[1])!==(by>p[1])&&p[0]<(bx-ax)*(p[1]-ay)/(by-ay)+ax)inside=!inside;
 }
 return inside?2:0;
}

type Span=[number,number];
type Side=-1|1;
type Edge={a:XY;b:XY;minX:number;maxX:number;minY:number;maxY:number;ring:number;i:number;n:number;poly:number;side?:Side};
const cross=(a:XY,b:XY,c:XY)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
const sign=(x:number)=>Math.abs(x)<=1e-12?0:Math.sign(x);
const within=(p:XY,e:Edge)=>p[0]>=e.minX&&p[0]<=e.maxX&&p[1]>=e.minY&&p[1]<=e.maxY;
function touch(u:Edge,v:Edge){
 const a=sign(cross(u.a,u.b,v.a)), b=sign(cross(u.a,u.b,v.b)), c=sign(cross(v.a,v.b,u.a)), d=sign(cross(v.a,v.b,u.b));
 return a*b<0&&c*d<0 || !a&&within(v.a,u) || !b&&within(v.b,u) || !c&&within(u.a,v) || !d&&within(u.b,v);
}
function topology(polys:XY[][][],encoded:Map<XY[],Side>,seam:number):Span[]|false{
 const edges:Edge[]=[];
 let ringId=0, work=150000;
 for(const [polyIndex,poly] of polys.entries())for(const ring of poly){
   const n=ring.length-1, seen=new Set<string>();
   for(let i=0;i<n;i++){
     const a=ring[i], b=ring[i+1], c=ring[(i+2)%n], token=a[0]+','+a[1];
     if(seen.has(token)||equal(a,b))return false;
     seen.add(token);
     // Adjacent segments may meet only at their shared endpoint; no backtracks.
     if(!sign(cross(a,b,c))&&(a[0]-b[0])*(c[0]-b[0])+(a[1]-b[1])*(c[1]-b[1])>0)return false;
     edges.push({a,b,minX:Math.min(a[0],b[0]),maxX:Math.max(a[0],b[0]),minY:Math.min(a[1],b[1]),maxY:Math.max(a[1],b[1]),ring:ringId,i,n,poly:polyIndex,side:encoded.get(ring)});
   }
   ringId++;
 }
 const pair=(a:number,b:number)=>Math.min(a,b)+':'+Math.max(a,b);
 const matches=new Map<string,Span[]>();
 const vertical=edges.filter(e=>e.side&&e.minX===seam&&e.maxX===seam).sort((a,b)=>a.minY-b.minY);
 let overlaps=0;
 for(let i=0;i<vertical.length;i++){
   const a=vertical[i];
   for(let j=i+1;j<vertical.length&&vertical[j].minY<a.maxY;j++){
     if(--work<0)return false;
     const b=vertical[j];
     if(a.poly===b.poly||a.side===b.side)continue;
     if(++overlaps>512)return false;
     const k=pair(a.poly,b.poly), intervals=matches.get(k)??[];
     intervals.push([b.minY,Math.min(a.maxY,b.maxY)]);matches.set(k,intervals);
   }
 }
 // Merge only actually overlapping/touching intervals, never bridge a gap.
 for(const [key,intervals] of matches){
   const merged:Span[]=[];
   for(const [lo,hi] of intervals.sort((a,b)=>a[0]-b[0])){
     const last=merged.at(-1);
     if(last&&lo<=last[1])last[1]=Math.max(last[1],hi);else merged.push([lo,hi]);
   }
   matches.set(key,merged);
 }
 const covers=(a:number,b:number,lo:number,hi:number)=>{
   for(const span of matches.get(pair(a,b))??[]){
     if(--work<0)return false;
     if(span[0]>lo)break;
     if(span[1]>=hi)return true;
   }
   return false;
 };
 function onSeam(e:Edge):Span|undefined {
   if(e.minX===seam&&e.maxX===seam)return [e.minY,e.maxY];
   const p=e.a[0]===seam?e.a:e.b[0]===seam?e.b:undefined;
   if(p)return [p[1],p[1]];
 }
 const allowedSeamContact=(a:Edge,b:Edge)=>{
   if(a.poly===b.poly||!a.side||!b.side||a.side===b.side)return false;
   // Eligible exteriors lie in opposite closed half-planes, so all their
   // contact must be on the seam and backed by paired original ±180 edges.
   const u=onSeam(a),v=onSeam(b);
   if(!u||!v)return false;
   const lo=Math.max(u[0],v[0]),hi=Math.min(u[1],v[1]);
   return lo<=hi&&covers(a.poly,b.poly,lo,hi);
 };
 edges.sort((a,b)=>a.minX-b.minX);
 // Sweep edge bounding boxes in the already unwrapped longitude domain.
 // Excessive overlap gets no evidence rather than a partial or repaired contour.
 for(let i=0;i<edges.length;i++){
   const a=edges[i];
   for(let j=i+1;j<edges.length&&edges[j].minX<=a.maxX;j++){
     if(--work<0)return false;
     const b=edges[j];
     if(b.minY>a.maxY||b.maxY<a.minY)continue;
     const gap=Math.abs(a.i-b.i);
     if(a.ring===b.ring&&(gap===1||gap===a.n-1))continue;
     if(touch(a,b)&&!allowedSeamContact(a,b))return false;
   }
 }
 const locate=(p:XY,ring:XY[])=>{
   work-=ring.length;
   return work<0?-1:relation(p,ring);
 };
 for(const [outer,...holes] of polys){
   // Without boundary intersections, one interior representative is sufficient.
   if(holes.some(h=>locate(h[0],outer)!==2))return false;
   for(let i=0;i<holes.length;i++)for(let j=i+1;j<holes.length;j++){
     if(locate(holes[i][0],holes[j])!==0||locate(holes[j][0],holes[i])!==0)return false;
   }
 }
 const inPolygon=(p:XY,[outer,...holes]:XY[][])=>{
   const at=locate(p,outer);
   if(at<=0)return at;
   for(const h of holes){
     const result=locate(p,h);
     if(result<0)return result;
     if(result!==0)return 0;
   }
   return at;
 };
 const separate=(i:number,j:number)=>{
   const p=polys[i][0][0], at=inPolygon(p,polys[j]);
   return at===0||at===1&&p[0]===seam&&covers(i,j,p[1],p[1]);
 };
 for(let i=0;i<polys.length;i++)for(let j=i+1;j<polys.length;j++){
   if(!separate(i,j)||!separate(j,i))return false;
 }
 return [...matches.values()].flat();
}

/** Single-range walking isochrone from the Geoapify v1 response. This is only
 * an area membership predicate, not a path, duration, access or legal check. */
export function readWalkingArea(raw:unknown,anchor:Point,requestedMinutes:number):((p:Point)=>boolean)|undefined {
 if(!valid(anchor)||!Number.isInteger(requestedMinutes)||requestedMinutes<1||requestedMinutes>60)return;
 const root=object(raw),features=root?.features;
 if(root?.type!=='FeatureCollection'||!Array.isArray(features)||features.length!==1)return;
 const feature=object(features[0]),props=object(feature?.properties),geometry=object(feature?.geometry);
 if(feature?.type!=='Feature'||props?.type!=='time'||props.mode!=='walk'||props.range!==requestedMinutes*60||
   typeof props.lat!=='number'||typeof props.lon!=='number'||!valid({lat:props.lat,lon:props.lon})||
   Math.abs(props.lat-anchor.lat)>0.00001||Math.abs(around(props.lon,anchor.lon))>0.00001)return;
 const source=geometry?.type==='Polygon'?[geometry.coordinates]:geometry?.type==='MultiPolygon'?geometry.coordinates:undefined;
 if(!Array.isArray(source)||!source.length||source.length>24)return;
 const polygons:XY[][][]=[], encoded=new Map<XY[],Side>();
 const seam=around(180,anchor.lon);
 const longitude=(lon:number)=>Math.abs(lon)===180?seam:around(lon,anchor.lon);
 let count=0,rings=0;
 for(const poly of source){
   if(!Array.isArray(poly)||!poly.length||(rings+=poly.length)>64)return;
   const parsed:XY[][]=[];
   for(const points of poly){
     if(!Array.isArray(points)||points.length<4||points.length>2048||(count+=points.length)>5000)return;
     const ring:XY[]=[], seamSigns:number[]=[];
     for(const pair of points){
       if(!Array.isArray(pair)||pair.length!==2||typeof pair[0]!=='number'||typeof pair[1]!=='number'||!valid({lon:pair[0],lat:pair[1]}))return;
       const next:XY=[longitude(pair[0]),pair[1]-anchor.lat];
       seamSigns.push(Math.abs(pair[0])===180?Math.sign(pair[0]):0);
       // Reject globally ambiguous wrap or a grossly unrelated response.
       if(Math.abs(next[0])>=90||Math.abs(next[1])>=10)return;
       ring.push(next);
     }
     if(!equal(ring[0],ring[ring.length-1]))return;
     let area=0;
     for(let i=1;i<ring.length;i++)area+=ring[i-1][0]*ring[i][1]-ring[i][0]*ring[i-1][1];
     if(Math.abs(area)<1e-15)return;
     if(parsed.length===0){
       const side=seamSigns.find(x=>x!==0) as Side|undefined;
       if(side&&ring.some(([x])=>(x-seam)*side<0)&&ring.every(([x],i)=>x===seam?seamSigns[i]===side:(x-seam)*side<0))encoded.set(ring,side);
     }
     parsed.push(ring);
   }
   polygons.push(parsed);
 }
 const cut=topology(polygons,encoded,seam);
 if(cut===false)return;
 const inside=(xy:XY)=>polygons.some(([outer,...holes])=>relation(xy,outer)!==0&&!holes.some(h=>relation(xy,h)!==0));
 if(!inside([longitude(anchor.lon),0]))return;
 return (p)=>{
   if(!valid(p))return false;
   const xy:XY=[longitude(p.lon),p.lat-anchor.lat];
   // A mechanical boundary shared only because of encoding is not POI evidence.
   if(xy[0]===seam&&cut.some(([lo,hi])=>lo<=xy[1]&&xy[1]<=hi))return false;
   return inside(xy);
 };
}
