<script lang="ts">
  import {onDestroy} from 'svelte';
  import {GPX_BYTES,matchSegment,parseWalkingGPX,thumbnail,type ImportedWalk,type TrackError} from './walking-track';
  import {displayNumber,type WorldLanguage} from './language';
  import type {Point} from './location';

  export let lang:WorldLanguage, a:Point, b:Point, walk:ImportedWalk|undefined;
  export let allowed:()=>boolean, change:(value:ImportedWalk|undefined)=>void;
  let error:TrackError|undefined, reading=false, ticket=0;
  onDestroy(()=>{ticket++;});
  async function pick(event:Event){
    const input=event.currentTarget as HTMLInputElement,file=input.files?.[0];input.value='';
    if(!file||!allowed())return;
    const run=++ticket;change(undefined);error=undefined;reading=true;
    try{
      if(file.size>GPX_BYTES){error='size';return;}
      const bytes=await file.arrayBuffer();if(ticket!==run||!allowed())return;
      const parsed=parseWalkingGPX(bytes);
      if('error' in parsed){error=parsed.error;return;}
      const result=matchSegment(parsed.segments,a,b);
      if(!result){error='unmatched';return;}
      change(result);
    }catch{if(ticket===run)error='invalid';}
    finally{if(ticket===run)reading=false;}
  }
  $: pl=lang==='pl';
  $: shape=walk?thumbnail(walk.points):[];
  $: feedback=pl?{
    size:'Plik przekracza limit: 1 MiB, 4096 punktów lub 128 odcinków.',
    invalid:'Nie można odczytać tego pliku jako poprawnego śladu GPX 1.1 w kodowaniu UTF-8.',
    empty:'Nie znaleziono odcinka śladu. Trasy planowane i punkty orientacyjne nie są śladem.',
    unmatched:'Nie znaleziono jednego ciągłego, dostatecznie szczegółowego odcinka łączącego oba punkty. Przerwy nie są uzupełniane.'
  }:{
    size:'File exceeds a limit: 1 MiB, 4,096 points or 128 segments.',
    invalid:'This file could not be read as a valid UTF-8 GPX 1.1 track.',
    empty:'No track segment found. Planned routes and waypoints are not recorded tracks.',
    unmatched:'No single, sufficiently detailed segment connects both pins. Missing sections are never filled in.'
  };
</script>
<div class="track">
  <div class="picker"><label for="local-walk-gpx">{pl?'Wczytaj ślad pieszy':'Import a walking track'}</label>
    <input id="local-walk-gpx" type="file" accept=".gpx,application/gpx+xml" aria-describedby="track-help" on:change={pick}/>
  </div>
  <p id="track-help">{pl?'Wybierz zapis własnego przejścia (GPX 1.1). Tylko na tym urządzeniu: bez wysyłania i zapisywania. Oba końce odcinka muszą leżeć w promieniu 10 m od pinezek.':'Choose a GPX 1.1 recording of a walk you made. Read on this device only, never uploaded or saved. The segment ends must be within 10 m of the two pins.'}</p>
  <div role="status" aria-live="polite">
    {#if reading}<p>{pl?'Odczytywanie pliku…':'Reading local file…'}</p>{/if}
    {#if error}<p data-testid="track-feedback">{feedback[error]}</p>{/if}
  </div>
  {#if walk}
    <div class="summary" aria-live="polite">
      <b data-testid="track-source">{pl?'Ślad z lokalnego pliku GPX':'Recorded track from a local GPX file'}</b>
      <p data-testid="track-length">{displayNumber(Math.round(walk.length),lang)} m · {pl?'szacowany czas przejścia':'estimated walking time'} {walk.min===walk.max?walk.min:walk.min+'–'+walk.max} min</p>
      <svg viewBox="0 0 180 96" role="img" aria-label={pl?'Kształt wczytanego odcinka, bez mapy':'Shape of imported segment, not a basemap'} data-testid="track-geometry">
        <polyline points={shape.map(p=>p.join(',')).join(' ')} fill="none" stroke="#286454" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>
        <circle cx={shape[0][0]} cy={shape[0][1]} r="3" fill="#2045a1"/>
        <rect x={shape[shape.length-1][0]-2.5} y={shape[shape.length-1][1]-2.5} width="5" height="5" fill="#8a481c"/>
      </svg>
      <p data-testid="track-snap">{pl?'Odległość od końców śladu (zaokrąglona w górę)':'Offset from track ends (rounded up)'}: A ≤ {walk.startGap} m, B ≤ {walk.endGap} m.</p>
      <p>{pl?'Dystans tylko wzdłuż wczytanego odcinka; brak dojścia do pinezek. Czas przy założeniu 3–4,5 km/h, bez postojów i przewyższeń. To nie jest trasa z mapy ani potwierdzenie obecnego dostępu czy bezpieczeństwa.':'Distance follows only the recorded segment, without links to either pin. Time assumes 3–4.5 km/h, without stops or elevation. This is not a mapped route or confirmation of current access or safety.'}</p>
      <button type="button" on:click={()=>{ticket++;change(undefined);error=undefined;reading=false;}}>{pl?'Usuń wczytany ślad':'Forget imported track'}</button>
    </div>
  {/if}
</div>
<style>
  .track{border-top:1px solid #d5ccba;margin-top:1rem;padding-top:.7rem}.track label{display:block;font-weight:650}.track p{font-size:.875rem;line-height:1.45;margin:.45rem 0}.picker{display:inline-block;position:relative}.picker input{position:absolute;inset:0;width:100%;height:100%;opacity:0;cursor:pointer}.picker:focus-within{outline:3px solid #2354ce;outline-offset:3px}.picker label,.track button{display:inline-flex;align-items:center;min-height:44px;background:#fffdf8;color:#142d57;border:1px solid #8490a2;border-radius:6px;padding:.4rem .7rem}.summary{padding:1rem;background:#e8eee8;border-left:4px solid #466a57;margin:.6rem 0}.summary svg{width:100%;max-width:18rem;height:7rem;background:#f9f8f2}.track :focus-visible{outline:3px solid #2354ce;outline-offset:3px}
</style>
