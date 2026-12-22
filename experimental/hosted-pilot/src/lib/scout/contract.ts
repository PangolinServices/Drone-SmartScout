export type Point={lat:number;lon:number};
export type Place=Point&{id:string;name:string;context:string;precision?:'area'};
export type Category='park'|'square'|'landmark'|'culture'|'water';
export type Treatment='wide'|'detail'|'layers'|'contrast';
export type Language='en'|'pl';
export type Cue='quiet'|'architecture'|'texture'|'water'|'wide';
export type BriefIntent={place:string;walk?:number;total?:number;cue?:Cue};
export type FramingItem={id:string;category:Category;nearness:'near'|'within-limit'};
export type FramingChoice={id:string;treatment:Treatment};
export const freeWalkMax=15; // Geoapify Free feature limit for a single walking isochrone.
export const scoutCues=['quiet','architecture','texture','water','wide'] as const;
export const scoutCats=['park','square','landmark','culture','water'] as const;
export const scoutTreatments=['wide','detail','layers','contrast'] as const;
export type ScoutIdea={place:Place;walking:{kind:'mapped'|'estimate'|'area';low:number;high:number};category:Category;treatment?:Treatment;attribution:string;sourceUrl:string};
export type ScoutCode='invalid'|'unavailable'|'offline'|'empty'|'origin'|'denied'|'limited'|'failed';
export type ScoutResult={state:'interpreted';intent:BriefIntent}|{state:'framed';choices:FramingChoice[]}|{state:'anchors';anchors:Place[]}|{state:'ideas';ideas:ScoutIdea[];model:'used'|'unavailable'|'not-requested'}|{state:'error';code:ScoutCode};
export type SearchAnchor=({kind:'point'}&Point)|{kind:'place';id:string};
export type Lookup={op:'resolve';text:string;lang:Language}|{op:'interpret';text:string;lang:Language}|
  {op:'frame';items:FramingItem[];cue?:Cue;lang:Language}|
  {op:'discover';anchor:SearchAnchor;lang:Language;walk:number;total?:number;returnTrip:boolean};

export function object(x:unknown):Record<string,unknown>|undefined {
  return typeof x==='object'&&x!==null&&!Array.isArray(x)?x as Record<string,unknown>:undefined;
}
const finite=(x:unknown):x is number=>typeof x==='number'&&Number.isFinite(x);
export function point(x:unknown):Point|undefined{
  const p=object(x), a=p?.lat,b=p?.lon;
  if(finite(a)&&finite(b)&&Math.abs(a)<=90&&Math.abs(b)<=180)return {lat:a,lon:b};
}
export function placeId(x:unknown):x is string{return typeof x==='string'&&/^[\w.:-]{1,160}$/u.test(x);}
export function publicPlaceText(text:unknown):string|undefined {
  if(typeof text!=='string')return;
  const s=text.normalize('NFC').trim().replace(/\s+/gu,' ');
  if(s.length>0&&s.length<=160&&/[\p{L}\p{N}]/u.test(s)&&/^[\p{L}\p{M}\p{N}\p{Zs}.,:，。、’'ʻʼ\-–—_/()&+·#/]+$/u.test(s))return s;
}
export function parseScoutBrief(raw:string):{text:string;walk?:number;total?:number;point?:Point;needsPlace?:true}{
  if(raw.length>320)return {text:''};
  let text=raw.trim();
  const totalMatch=/(?:[;,.]|\s)\s*(\d{1,3})\s*(?:mins?|minutes?|minut(?:a|y|ę)?)\s*(?:total|łącznie)\s*$/iu.exec(text);
  let total:number|undefined;
  if(totalMatch){total=+totalMatch[1]; text=text.slice(0,totalMatch.index).trim();}
  const within=/^(.*?)\b(?:within|do|maksymalnie|w odległości|w promieniu)\s+(?:a\s+)?(\d{1,3})(?:\s*[-–]\s*|\s*)(?:mins?|minutes?|minut(?:a|y|ę)?)\s+(?:(?:walk(?:ing)?|on foot)\s+(?:of|from)|pieszo\s+od)\s+(.+)$/iu.exec(text);
  let walk:number|undefined;
  if(within){walk=+within[2];const city=within[1].trim().replace(/[,:;]+$/u,'');text=within[3].trim()+(city?', '+city:'');}
  if(!within&&(/^(?:please|find me|look for|i want|can you|szukam|chcę|znajdź|pokaż)\b/iu.test(text)||/\b(?:within|w promieniu|w odległości|walk of|walk from|pieszo od)\b/iu.test(text)))return {text:'',needsPlace:true};
  const pin=/^([+-]?\d{1,3}(?:\.\d{1,8})?)\s*[,;]\s*([+-]?\d{1,3}(?:\.\d{1,8})?)$/u.exec(text);
  const pos=pin?point({lat:+pin[1],lon:+pin[2]}):undefined;
  return {text:pin?'':publicPlaceText(text)??'',...(walk===undefined?{}:{walk}),...(total===undefined?{}:{total}),...(pos===undefined?{}:{point:pos})};
}
const keys=(o:object, allowed:string[])=>Object.keys(o).every(k=>allowed.includes(k));
export const int=(k:unknown,min:number,max:number):k is number=>typeof k==='number'&&Number.isInteger(k)&&k>=min&&k<=max;
const namedMinutes:Record<string,number>={one:1,two:2,three:3,four:4,five:5,six:6,seven:7,eight:8,nine:9,ten:10,fifteen:15,twenty:20,thirty:30,forty:40,fifty:50,
  jedna:1,dwie:2,trzy:3,cztery:4,pięć:5,sześć:6,siedem:7,osiem:8,dziewięć:9,dziesięć:10,dziesięciu:10,piętnaście:15,dwadzieścia:20,trzydzieści:30,czterdzieści:40,pięćdziesiąt:50};
export function publicModelBrief(raw:unknown):string|undefined {
  if(typeof raw!=='string'||raw.length>320||/[\u0000-\u0008\u000e-\u001f\u007f]/u.test(raw))return;
  const text=raw.normalize('NFC').trim().replace(/\s+/gu,' ');
  if(text.length<2||new TextEncoder().encode(text).length>960||!/[\p{L}]/u.test(text))return;
  if(/@|https?:|www\.|(?:\+?[0-9][ ().-]*){7,}|[+-]?\d{1,3}\.\d+\s*[,;/]\s*[+-]?\d{1,3}\.\d+|\b(?:gps|coordinates|współrzędne|saved notes?|private notes?|home address|notatki prywatne|adres domowy)\b/iu.test(text))return;
  const noMinutes=text.replace(/\p{Nd}{1,3}\s*(?:[-–]\s*)?(?:(?:minutes?|mins?|minut(?:a|y|ę)?|minutos?|minuten|دقائق|دقيقة|मिनट)(?!\p{L})|分|分钟|分鐘|분|นาที)/giu,'');
  if(/\p{Nd}/u.test(noMinutes)||/\b(?:i live|my house|home address|mieszkam|adres domowy|postal code|postcode|zip code|adres zamieszkania)\b/iu.test(text))return;
  return text;
}
const isCue=(x:unknown):x is Cue=>scoutCues.includes(x as Cue);
const textKey=(s:string)=>s.normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase().replace(/ł/gu,'l');
export function readIntent(raw:unknown,source:string):BriefIntent|undefined{
  const o=object(raw);if(!o||Object.keys(o).length!==4||!keys(o,['place','walk','total','cue']))return;
  const name=publicPlaceText(o.place);
  // A proposal can reorder extracted name pieces, but not introduce new country,
  // address or place words that did not appear in the confirmed public brief.
  const bits=name?textKey(name).match(/[\p{L}\p{N}]+/gu):undefined;
  const confirmed=textKey(source);
  const originals:string[]=confirmed.match(/[\p{L}\p{N}]+/gu)??[];
  if(!name||!bits||!bits.every(x=>originals.includes(x)||/^[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Thai}]{2,}$/u.test(x)&&confirmed.includes(x)))return;
  const asciiDigits=confirmed.replace(/[٠-٩۰-۹०-९]/gu,d=>String(d.charCodeAt(0)%16-(d>='०'&&d<='९'?6:0)));
  const mentioned=new Set((asciiDigits.match(/(?<![0-9])[0-9]{1,3}(?![0-9])/gu)??[]).map(Number));
  const vocabulary=Object.entries(namedMinutes);
  const number=originals.map(x=>vocabulary.find(([w])=>textKey(w)===x)?.[1]);
  number.forEach((value,i)=>{
    if(value===undefined)return;mentioned.add(value);
    const next=number[i+1];
    if(value>=20&&value%10===0&&next!==undefined&&next<10)mentioned.add(value+next);
  });
  if(o.walk!==null&&(!int(o.walk,1,120)||!mentioned.has(o.walk)))return;
  if(o.total!==null&&(!int(o.total,1,480)||!mentioned.has(o.total)))return;
  if(o.cue!==null&&!isCue(o.cue))return;
  return {place:name,...(typeof o.walk==='number'?{walk:o.walk}:{}),...(typeof o.total==='number'?{total:o.total}:{}),...(isCue(o.cue)?{cue:o.cue}:{})};
}
export function readLookup(raw:unknown):Lookup|undefined{
  const o=object(raw);if(!o||o.lang!=='en'&&o.lang!=='pl')return;
  const lang=o.lang;
  if(o.op==='resolve'&&keys(o,['op','lang','text'])){
    const text=publicPlaceText(o.text);if(text)return {op:'resolve',text,lang};
  }
  if(o.op==='interpret'&&keys(o,['op','lang','text'])){
    const text=publicModelBrief(o.text);if(text)return {op:'interpret',text,lang};
  }
  if(o.op==='frame'&&keys(o,['op','lang','items','cue'])&&Array.isArray(o.items)&&o.items.length>0&&o.items.length<=3&&(o.cue===undefined||isCue(o.cue))){
    const items:FramingItem[]=[];
    for(const entry of o.items){
      const row=object(entry);
      if(!row||Object.keys(row).length!==3||!keys(row,['id','category','nearness'])||row.id!=='P'+(items.length+1)||
        !scoutCats.includes(row.category as Category)||row.nearness!=='near'&&row.nearness!=='within-limit')return;
      items.push({id:row.id,category:row.category as Category,nearness:row.nearness});
    }
    return {op:'frame',lang,items,...(isCue(o.cue)?{cue:o.cue}:{})};
  }
  if(o.op!=='discover'||!keys(o,['op','lang','anchor','walk','total','returnTrip','creative'])||!int(o.walk,1,freeWalkMax)||
    o.total!==undefined&&!int(o.total,1,480)||typeof o.returnTrip!=='boolean'||o.creative!==undefined&&o.creative!==false)return;
  const p=object(o.anchor);let anchor:SearchAnchor|undefined;
  if(p?.kind==='place'&&keys(p,['kind','id'])&&placeId(p.id))anchor={kind:'place',id:p.id};
  if(p?.kind==='point'&&keys(p,['kind','lat','lon'])){const result=point(p);if(result)anchor={kind:'point',...result};}
  if(anchor)return {op:'discover',anchor,lang,walk:o.walk,total:o.total,returnTrip:o.returnTrip};
}
