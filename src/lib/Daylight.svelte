<script lang="ts">
  import { compareText, type BriefLanguage, numberText } from './compare-language';
  export let lang: BriefLanguage = 'en';
  $: tr = (value: string) => compareText(lang,value);
  import { type Daylight, estimatedClock, lightLabels, solarSource, solarVersion } from './daylight';
  import { briefDate } from './brief-language';
  import { localDate, localClock, itineraryClock } from './local-time';
  export let evidence: Daylight | undefined;
  export let returns: boolean;
  export let saved: boolean = false;
  export let ended: boolean = false;
  export let fallback: string;
  const direction = ({ elevation, azimuth }: { elevation: number; azimuth: number }, locale:BriefLanguage) =>
    (locale==='pl' ? ['Pn.','Pn.-Wsch.','Wsch.','Pd.-Wsch.','Pd.','Pd.-Zach.','Zach.','Pn.-Zach.'] : ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'])[Math.round(azimuth / 45) % 8] +
    ' ' + numberText(Math.round(azimuth) % 360,locale) + '° · ' + numberText(Math.round(elevation) || 0,locale) + (locale==='pl' ? '° nad horyzontem' : '° elevation');
</script>

<section aria-label={tr('Daylight estimate')}>
  <strong>{tr('Daylight estimate')}</strong>
  {#if !evidence || evidence.version !== solarVersion}
    <p>{lang==='pl' ? (saved ? 'Brak oszacowania dla tego zapisu.' : 'Brak oszacowania dla tego planu.') + ' Przeanalizuj ponownie.' : `Unavailable for this ${saved ? 'saved snapshot' : 'plan'}. Reanalyse to get an estimate.`}</p>
  {:else}
    <p>
      {lang==='pl' ? briefDate(evidence.date,lang) : evidence.date} · Europe/Warsaw ·
      {lang==='pl' ? `Wschód około ${estimatedClock(evidence.day.rise)}, zachód około ${estimatedClock(evidence.day.set)}. Świt cywilny od ${estimatedClock(evidence.day.dawn)}, zmierzch cywilny do ${estimatedClock(evidence.day.dusk)}.` : `Approx. sunrise ${estimatedClock(evidence.day.rise)}, sunset ${estimatedClock(evidence.day.set)}. Civil twilight from ${estimatedClock(evidence.day.dawn)} and until ${estimatedClock(evidence.day.dusk)}.`}
    </p>
    {#each evidence.stops as stop}
      <p class="stop">
        <strong>{lang==='pl'?'Punkt':'Stop'} {stop.number} · {tr(lightLabels[stop.light])}</strong><br />
        {lang==='pl'?'Dojście':'Arrive'} {itineraryClock(stop.arrive)} · {lang==='pl'?'Zdjęcia':'Film'} {itineraryClock(stop.filmFrom)}–{itineraryClock(stop.filmUntil)}.<br />
        {lang==='pl'?'Słońce na początku':'Sun at start'} {direction(stop.opening,lang)}; {lang==='pl'?'na końcu':'at end'} {direction(stop.closing,lang)} {lang==='pl'?'(względem północy geograficznej).':'(true north).'}
        {#if stop.nearBoundary} {tr('Near a light transition; allow for uncertainty.')}{/if}
      </p>
    {/each}
    <p>
      {returns ? tr('Planned return') : tr('Planned finish')} {itineraryClock(evidence.returnBy)} ·
      {tr('Contingency through')} {itineraryClock(evidence.bufferBy)} · {tr('Deadline')} {itineraryClock(evidence.deadline)}.
      {#if evidence.returnLight !== 'daylight'} {tr('May finish after sunset or before sunrise.')}{/if}
    </p>
    <p><small>
      {lang==='pl' ? `Obliczono na tym urządzeniu: ${briefDate(localDate(evidence.computedAt),lang)} o ${localClock(evidence.computedAt)} czasu warszawskiego.` : `Computed on this device ${localDate(evidence.computedAt)} at ${localClock(evidence.computedAt)} Warsaw time.`}
      <a href={solarSource} target="_blank" rel="noreferrer">{tr('Standard-horizon solar model')}</a>.
      {tr('Valid for the listed place/date/times only. Not a field observation.')}
      {#if ended} {tr('The planning window has passed.')}{/if}
    </small></p>
  {/if}
  <p>
    <strong>{tr('Local shade: unknown. Weather: unavailable.')}</strong>
    {tr('No weather observations or forecast are loaded. Buildings, terrain, and cloud may block direct light. Recheck before setting up.')} {tr(fallback)}
  </p>
</section>

<style>
  section {
    margin: 1rem 0;
    padding: 1rem;
    border: 1px solid #cdd4df;
    border-radius: 12px;
    background: white;
  }
  .stop { break-inside: avoid; }
</style>
