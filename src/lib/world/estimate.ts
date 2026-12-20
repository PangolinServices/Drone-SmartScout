// A local, opt-in adapter. Never downloads a model and never sends coordinates, labels, or a prompt to a server.
interface Session { prompt(text: string, opts: {responseConstraint: object;signal: AbortSignal}): Promise<string>; destroy(): void }
interface DeviceModel { availability(options: object): Promise<string>; create(options: object): Promise<Session> }
const options = {expectedInputs:[{type:'text',languages:['en']}], expectedOutputs:[{type:'text',languages:['en']}]};
export async function installedModelReady(host: DeviceModel|undefined) {
  try {return !!host && await host.availability(options)==='available';}
  catch {return false;}
}
export async function estimateWithModel(host: DeviceModel|undefined, range: {direct:number;lo:number;hi:number}, signal: AbortSignal) {
  if (!host || await host.availability(options)!=='available') throw new Error('No ready on-device model. Nothing was downloaded.');
  signal.throwIfAborted(); const s = await host.create({...options,signal});
  try {
    const prompt = 'For a creative time-budget study only, select a cautious integer number of minutes for a hypothetical one-way pedestrian connection. No route, terrain or access has been established. Straight-line distance: '+Math.round(range.direct)+' metres. Choose within '+range.lo+' to '+range.hi+' minutes. Return JSON with only the key minutes.';
    const json = await s.prompt(prompt,{signal,responseConstraint:{type:'object',properties:{minutes:{type:'integer',minimum:range.lo,maximum:range.hi}},required:['minutes'],additionalProperties:false}});
    const n: unknown=JSON.parse(json)?.minutes;
    if (typeof n!=='number'||!Number.isInteger(n)||n<range.lo||n>range.hi) throw new Error('The local model did not return a usable estimate.');
    return n;
  } finally { s.destroy(); }
}
export function deviceModel() { return (globalThis as unknown as {LanguageModel?:DeviceModel}).LanguageModel; }
