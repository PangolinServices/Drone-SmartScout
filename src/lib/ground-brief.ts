import { coast, resolvePlace, square, type Brief } from './brief';
import { exactBrief } from './brief-language';

export type GroundFields = Partial<Pick<Brief,'place'|'walk'|'total'|'returnTrip'|'mood'>> & { aerial?: false };

const words: Readonly<Record<string, number>> = {
  zero:0, one:1, two:2, three:3, four:4, five:5, six:6, seven:7, eight:8, nine:9, ten:10,
  jedna:1, jedną:1, jednej:1, dwie:2, dwóch:2, dwu:2, trzy:3, trzech:3, cztery:4, czterech:4,
  pięć:5, pięciu:5, sześć:6, sześciu:6, siedem:7, siedmiu:7, osiem:8, ośmiu:8, dziewięć:9, dziewięciu:9, dziesięć:10, dziesięciu:10,
};
const number = (raw: string) => /^\d{1,3}$/u.test(raw) ? Number(raw) : Object.hasOwn(words,raw) ? words[raw] : NaN;
const amount = '(\\d{1,3}|[\\p{L}]+) (?:min|minutes?|minut(?:a|y|ę)?)';
const walk = new RegExp(`^(?:(?:walk|dojście): ${amount}|(?:within|at most) ${amount} (?:on foot|walk)|(?:do|maksymalnie) ${amount} pieszo)$`, 'u');
const total = new RegExp(`^(?:(?:total|łącznie): ${amount}|(?:i have|mam|łącznie) ${amount}|${amount} (?:total|łącznie))$`, 'u');

const moods: Readonly<Record<string,string>> = {
  'quiet mood':'Quiet','spokojny klimat':'Quiet',spokojnie:'Quiet',
  'moody look':'Moody','nastrojowy klimat':'Moody',nastrojowo:'Moody',
  'bright light':'Bright','jasne światło':'Bright',
  'melancholic mood':'Melancholic','melancholijny klimat':'Melancholic',
};

function clause(text: string): GroundFields | undefined {
  const place = resolvePlace(text.replace(/^(?:start|punkt startowy):\s*/u,''));
  if(place === square || place === coast) return {place};
  if(/^(?:ground shots(?: only)?|ground only|from the ground|ujęcia z ziemi|z ziemi)$/u.test(text))return {aerial:false};
  if(/^(?:including return|round trip|z powrotem|łącznie z powrotem)$/u.test(text))return {returnTrip:true};
  if(/^(?:one[- ]way|no return|bez powrotu|w jedną stronę)$/u.test(text))return {returnTrip:false};
  if(Object.hasOwn(moods,text))return {mood:moods[text]};
  for(const [key,pattern,min,max] of [['walk',walk,0,120],['total',total,1,480]] as const){
    const match = pattern.exec(text);
    if(!match) continue;
    const value = number(match.slice(1).find(Boolean) ?? '');
    if(Number.isFinite(value) && value>=min && value<=max)return {[key]:value};
  }
}

// Every whole clause must match exactly once. Unknown or repeated fields leave the
// original wording as notes rather than quietly substituting a demo or implying access.
export function recogniseGroundBrief(raw: string): GroundFields | undefined {
  if(raw.length>500)return;
  const lines=raw.split(/[.;\n]/u).map(exactBrief).filter(Boolean);
  if(!lines.length || lines.length>6)return;
  const result:GroundFields={};
  for(const line of lines){
    const item=clause(line);
    if(!item || Object.keys(item).some(key=>Object.hasOwn(result,key)))return;
    Object.assign(result,item);
  }
  return result;
}
