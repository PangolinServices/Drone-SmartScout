import {object, placeId, point, publicPlaceText, readLookup, readIntent, freeWalkMax, scoutTreatments, type Cue, type FramingItem, type FramingChoice, type Lookup, type Place, type Point, type Language, type ScoutResult, type Category, type Treatment, type ScoutIdea, type ScoutCode} from './contract';

export class ProviderLimited extends Error {}
export class ProviderUnavailable extends Error {}
export type Candidate={place:Place;category:Category;restricted:boolean};
type Walk={kind:'mapped';seconds:number}|{kind:'unavailable'|'blocked'};
export type Providers={
  resolve(text:string,lang:Language,signal:AbortSignal):Promise<Place[]>;
  anchor(id:string,lang:Language,signal:AbortSignal):Promise<Place|undefined>;
  nearby(anchor:Point,radius:number,lang:Language,signal:AbortSignal):Promise<Candidate[]>;
  walking(a:Point,b:Place,signal:AbortSignal):Promise<Walk>;
  area?(anchor:Point,minutes:number,signal:AbortSignal):Promise<((p:Point)=>boolean)|undefined>;
  creative?(items:FramingItem[],lang:Language,signal:AbortSignal,cue?:Cue):Promise<unknown>;
  interpret?(text:string,lang:Language,signal:AbortSignal):Promise<unknown>;
};
type Host={providers?:Providers;authorize(id:string):boolean;reserve(kind:Lookup['op']):Promise<boolean>};
const cats=new Set<Category>(['park','square','landmark','culture','water']);
const treatments=new Set<Treatment>(scoutTreatments);
function cleanedPlace(p:unknown):Place|undefined{
  const o=object(p), at=point(o);
  if(!o||!at||!placeId(o.id)||typeof o.name!=='string'||typeof o.context!=='string')return;
  const name=publicPlaceText(o.name), context=publicPlaceText(o.context)??'';
  if(name)return {id:o.id,...at,name,context,...(o.precision==='area'?{precision:'area' as const}:{})};
}
export function metres(a:Point,b:Point){
  const rad=Math.PI/180;
  const h=Math.sin((b.lat-a.lat)*rad/2)**2+Math.cos(a.lat*rad)*Math.cos(b.lat*rad)*Math.sin((b.lon-a.lon)*rad/2)**2;
  return 12742000*Math.asin(Math.sqrt(Math.max(0,Math.min(1,h))));
}
async function legs(p:Providers, a:Point, b:Place, returning:boolean, signal:AbortSignal){
  const outbound=await p.walking(a,b,signal);
  signal.throwIfAborted();
  const inbound=returning&&outbound.kind!=='blocked'?await p.walking(b,{...a,id:'origin',name:'',context:''},signal):undefined;
  signal.throwIfAborted();
  if(outbound.kind==='blocked'||inbound?.kind==='blocked')return;
  const direct=metres(a,b);
  const range=(r:Walk)=>{
    if(r.kind==='mapped'){
      if(!Number.isFinite(r.seconds)||r.seconds<=0||direct>Math.max(30,r.seconds*2.15))return;
      const minutes=Math.max(1,Math.ceil(r.seconds/60));
      return {kind:'mapped' as const,low:minutes,high:minutes};
    }
    if(r.kind==='unavailable')return {kind:'estimate' as const,low:Math.max(1,Math.ceil(direct*1.25/75)),high:Math.max(1,Math.ceil(direct*1.8/50))};
  };
  const walk=range(outbound), back=inbound?range(inbound):undefined;
  if(!walk||returning&&!back)return;
  return {walk,back};
}
export async function boundedJSON(message:Request|Response,max:number):Promise<unknown>{
  const n=message.headers.get('content-length');
  if(n!==null&&(!/^\d+$/u.test(n)||Number(n)>max))throw Error('size');
  const chunks:Uint8Array[]=[];let size=0;
  if(!message.body)throw Error('body');
  const reader=message.body.getReader();
  try{
    while(true){
      const {value,done}=await reader.read();
      if(done)break;
      size+=value.byteLength;
      if(size>max){await reader.cancel();throw Error('size');}
      chunks.push(value);
    }
  }finally{reader.releaseLock();}
  const data=new Uint8Array(size);let offset=0;
  for(const chunk of chunks){data.set(chunk,offset);offset+=chunk.length;}
  return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(data));
}
const reply=(data:ScoutResult,status=200)=>Response.json(data,{status,headers:{'cache-control':'private, no-store','x-content-type-options':'nosniff'}});
const error=(code:ScoutCode,status=200)=>reply({state:'error',code},status);
const sourcedMap=(place:Place)=>({attribution:'Geoapify · © OpenStreetMap contributors',sourceUrl:'https://www.openstreetmap.org/?mlat='+place.lat+'&mlon='+place.lon+'#map=17/'+place.lat+'/'+place.lon});


export async function handler(req:Request, host:Host):Promise<Response|undefined>{
  const url=new URL(req.url);
  if(url.pathname!=='/api/scout/v1')return;
  const identity=req.headers.get('oai-authenticated-user-id');
  if(req.method!=='POST'||url.search||req.headers.get('origin')!==url.origin||!identity||!host.authorize(identity))return error('denied',403);
  if(!host.providers)return error('unavailable',503);
  if(req.headers.get('content-type')?.split(';')[0]!=='application/json')return error('invalid',400);
  const p=host.providers;let raw:unknown;try{raw=await boundedJSON(req,2048);}catch{return error('invalid',400);}
  const lookup=readLookup(raw);if(!lookup)return error('invalid',400);
  const signal=AbortSignal.any([req.signal,AbortSignal.timeout(12000)]);
  try{
    signal.throwIfAborted();
    if(lookup.op==='interpret'&&!p.interpret||lookup.op==='frame'&&!p.creative)return error('unavailable',503);
    if(!await host.reserve(lookup.op))return error('limited',429);
    signal.throwIfAborted();
    if(lookup.op==='interpret'&&p.interpret){
      const answer=await p.interpret(lookup.text,lookup.lang,signal);
      signal.throwIfAborted();
      const intent=readIntent(answer,lookup.text);
      return intent?reply({state:'interpreted',intent}):error('failed',502);
    }
    if(lookup.op==='frame'&&p.creative){
      const answer=await p.creative(lookup.items,lookup.lang,signal,lookup.cue);
      signal.throwIfAborted();
      if(!Array.isArray(answer)||answer.length<1||answer.length>lookup.items.length)return error('failed',502);
      const valid=new Map<string,FramingChoice>();
      for(const row of answer){
        const x=object(row);
        if(!x||Object.keys(x).length!==2||typeof x.id!=='string'||!lookup.items.some(item=>item.id===x.id)||
          valid.has(x.id)||!treatments.has(x.treatment as Treatment))return error('failed',502);
        valid.set(x.id,{id:x.id,treatment:x.treatment as Treatment});
      }
      return reply({state:'framed',choices:[...valid.values()]});
    }
    if(lookup.op==='resolve'){
      const anchors=[] as Place[], seen=new Set<string>();
      for(const row of (await p.resolve(lookup.text,lookup.lang,signal)).slice(0,12)){
        const q=cleanedPlace(row);if(q&&!seen.has(q.id)){seen.add(q.id);anchors.push(q);}
      }
      signal.throwIfAborted();
      return anchors.length?reply({state:'anchors',anchors:anchors.slice(0,5)}):error('origin');
    }
    if(lookup.op!=='discover')return error('unavailable',503);
    const a=lookup.anchor;
    const candidate=a.kind==='place'?cleanedPlace(await p.anchor(a.id,lookup.lang,signal)):a;
    signal.throwIfAborted();
    if(!candidate||a.kind==='place'&&(!('id'in candidate)||candidate.id!==a.id))return error('empty');
    const budget=(lookup.total??Infinity)-1; // Reserve at least one minute on site; no itinerary timing implied.
    const cap=Math.min(lookup.walk,budget);
    if(cap<=0)return error('empty');
    const areaMinutes=Math.min(freeWalkMax,cap,Math.floor(budget/(lookup.returnTrip?2:1)));
    if(p.area&&areaMinutes<1)return error('empty');
    const area=p.area?await p.area(candidate,areaMinutes,signal):undefined;
    signal.throwIfAborted();
    if(p.area&&!area)return error('failed',502);
    const radius=Math.min(2500,(area?areaMinutes:cap)*110), seen=new Set<string>();
    const nearby=(await p.nearby(candidate,radius,lookup.lang,signal)).slice(0,30);
    signal.throwIfAborted();
    const eligibleCandidates:Candidate[]=[];
    for(const poi of nearby){
      const found=cleanedPlace(poi.place);
      if(!found||poi.restricted!==false||!cats.has(poi.category)||seen.has(found.id)||metres(candidate,found)<5||metres(candidate,found)>radius)continue;
      if(a.kind==='place'&&a.id===found.id||area&&!area(found))continue;
      seen.add(found.id);eligibleCandidates.push({place:found,category:poi.category,restricted:false});
    }
    const limited=eligibleCandidates.sort((u,v)=>metres(candidate,u.place)-metres(candidate,v.place)).slice(0,3);
    if(area){
      const ideas:ScoutIdea[]=limited.map(({place,category})=>({place,category,
        walking:{kind:'area',low:0,high:areaMinutes},...sourcedMap(place)}));
      return ideas.length?reply({state:'ideas',ideas,model:'not-requested'}):error('empty');
    }
    const routes=await Promise.all(limited.map(async({place,category})=>({place,category,result:await legs(p,candidate,place,lookup.returnTrip,signal)})));
    signal.throwIfAborted();
    const ideas:ScoutIdea[]=routes.flatMap(({place,category,result})=>{
      if(!result||result.walk.high>cap||result.back&&result.back.high>cap||result.walk.high+(result.back?.high??0)>budget)return [];
      return [{place,category,walking:result.walk,...sourcedMap(place)}];
    }).sort((u,v)=>(u.walking.kind==='estimate'?1:0)-(v.walking.kind==='estimate'?1:0)||u.walking.high-v.walking.high).slice(0,5);
    if(!ideas.length)return error('empty');
    return reply({state:'ideas',ideas,model:'not-requested'});
  }catch(e){
    if(signal.aborted)return error('failed',408);
    if(e instanceof ProviderUnavailable)return error('unavailable',503);
    return e instanceof ProviderLimited?error('limited',429):error('failed',502);
  }
}
