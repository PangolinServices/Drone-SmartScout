import type { Point } from './location';

export const subjects = {
  texture: 'A texture or small detail',
  light: 'Light and shadow',
  object: 'An everyday object',
  landscape: 'A natural landscape',
} as const;
export type Subject = keyof typeof subjects;
export function isSubject(s: string): s is Subject { return Object.hasOwn(subjects,s); }

export const treatments = [
  { id: 'W1', title: 'Start close', synopsis: 'Begin with one detail, then reveal a little context.' },
  { id: 'W2', title: 'Start wide', synopsis: 'Set the visual rhythm first, then settle on a detail.' },
] as const;
type Treatment = (typeof treatments)[number];
export type StudyDraft = Readonly<{ id: symbol; revision: number; a: Readonly<Point>; b: Readonly<Point> }>;
export function createStudyDraft(revision: number, a: Point, b: Point): StudyDraft {
  return Object.freeze({id:Symbol(),revision,a:Object.freeze({lat:a.lat,lon:a.lon}),b:Object.freeze({lat:b.lat,lon:b.lon})});
}
export function matchesStudy(draft:StudyDraft|undefined,revision:number,a:Point|undefined,b:Point|undefined) {
  return !!draft&&draft.revision===revision&&draft.a.lat===a?.lat&&draft.a.lon===a?.lon&&draft.b.lat===b?.lat&&draft.b.lon===b?.lon;
}
type Framing = 'Close'|'Medium'|'Wide';
export type Beat=Readonly<{start:number;end:number;frame:Framing;note:string}>;
export type Prepared = Readonly<Treatment & { subject: Subject; timeline: readonly Beat[] }>;
const notes:Record<Framing,string>={
  Close:'Use a simple frame with one shape carrying the attention.',
  Medium:'Leave negative space around the subject and keep the frame still.',
  Wide:'Use more context without assuming any landmark, viewpoint or sightline.',
};
export function prepareSelection(ids:readonly string[],subject:string):readonly Prepared[]|undefined {
  if(!isSubject(subject)||ids.length===0||ids.length>3||new Set(ids).size!==ids.length)return;
  const requested=ids.map(id=>treatments.find(t=>t.id===id));if(requested.some(t=>!t))return;
  return Object.freeze(requested.map(t=>{
    const row=t!;
    const cuts:Framing[]=row.id==='W1'?['Close','Medium','Wide']:['Wide','Medium','Close'];
    const timeline=Object.freeze(cuts.map((frame,i)=>Object.freeze({start:i*5,end:(i+1)*5,frame,note:notes[frame]})));
    return Object.freeze({...row,subject,timeline});
  }));
}
