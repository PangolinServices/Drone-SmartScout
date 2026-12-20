<script lang="ts">
  import { compareText, type BriefLanguage, compareSourceLang, numberText } from './compare-language';
  export let lang: BriefLanguage = 'en';
  $: tr = (value: string) => compareText(lang,value);
  import { onMount } from 'svelte';
  import { applyReview, draftFor, jurisdictionNotice, officialSites, reviewState } from './airspace';
  import { briefDate, briefWords } from './brief-language';
  import type { Brief } from './brief';
  export let brief: Brief;
  export let saved = false;
  export let interval: string;
  export let revise: ((v: Brief) => void) | undefined = undefined;
  let d = draftFor(brief);
  let online = false;
  let now = Date.now();
  onMount(() => {
    const refresh = () => { online = navigator.onLine; now = Date.now(); };
    refresh();
    window.addEventListener('online', refresh); window.addEventListener('offline', refresh);
    window.addEventListener('focus', refresh);
    const tick = window.setInterval(refresh,60_000);
    return () => { window.clearInterval(tick); window.removeEventListener('online',refresh); window.removeEventListener('offline',refresh); window.removeEventListener('focus',refresh); };
  });
  $: state = reviewState(brief, now, !online, saved);
  $: sites = officialSites(brief.place);
</script>

<section aria-label={tr('Official airspace review')} class="airspace">
  <h3>{tr('Pilot’s airspace review')}</h3>
  <p><strong>{tr(state.label)}</strong> · <span lang={compareSourceLang(lang,state.reason)}>{tr(state.reason)}</span></p>
  {#if !online}<p><strong>{tr('Offline: official check pending.')}</strong> {tr('The checklist stays on this device.')}</p>{/if}
  {#if brief.window != null || brief.notes}<p>{tr('Reported constraints need a fresh official check. No aerial instructions are available here.')}</p>{/if}
  {#if brief.pilotReport || brief.notes}
    <p class="note"><strong>{tr('Recorded locally.')}</strong>
    {#if brief.pilotReport?.source}{brief.pilotReport.source}. {/if}
    {#if brief.pilotReport?.checked}{lang==='pl'?'Sprawdzono:':'Checked'} {brief.pilotReport.checked.replace('T',' ')} {lang==='pl'?'czasu warszawskiego.':'Warsaw time.'} {/if}
    {#if brief.window != null}{lang==='pl'?'Przedział:':'Window:'} {numberText(brief.window,lang)} min. {/if}{brief.notes}</p>
  {/if}
  <details>
    <summary>{revise ? tr('Review inputs') : tr('Review checklist and recorded details')}</summary>
    <p>{brief.place} · {lang==='pl'?briefDate(brief.date,lang):brief.date} · {interval} {lang==='pl'?'(przykład, czas warszawski).':'(illustrative, Warsaw time).'} {tr('A camera subject or walking pin is not a flight area. The fictional study is not a real site check.')}</p>
    {#if sites}
      <ol>
        <li>{tr('Review the whole area and return, time, height, category and configured mass. Check current notices and site consent separately: the NOTAM display can lag, and some ground restrictions are absent.')}</li>
        <li>{tr('Use the official app for Check-In and any required mission approval or tower clearance. SmartScout cannot submit a flight or grant permission.')}</li>
        <li>{tr('Monitor official messages. Recheck changed limits or end the flight as instructed; close the Check-In after landing.')}</li>
      </ol>
      {#if online}<a href={sites.dronemap} target="_blank" rel="noopener noreferrer" referrerpolicy="no-referrer">{tr('Open official DroneMap')}</a> · <a href={sites.dronetower} target="_blank" rel="noopener noreferrer" referrerpolicy="no-referrer">{tr('Review in DroneTower')}</a>
        <p>{tr('Opens PANSA’s guidance, not a live check for this site. No plan, pin or notes are sent. Use the official app separately.')}</p>{/if}
    {:else}
      <p>{lang==='pl'?briefWords(lang,'jurisdiction'):jurisdictionNotice} {tr('Use the aviation authority for the location. No verified regional link is available here.')}</p>
    {/if}
    {#if revise && sites}
      <form on:submit|preventDefault={() => revise?.(applyReview(brief,d))}>
        <p>{tr('Record what you checked, not credentials or private contact details. Changes return to selection; choose and analyse the idea again.')}</p>
        <label>{tr('Proposed area including return')}<input maxlength="240" bind:value={d.area}/></label>
        <label>{tr('Height above ground (m)')}<input type="text" inputmode="decimal" maxlength="12" bind:value={d.height}/></label>
        <label>{tr('Actual mass (g)')}<input type="text" inputmode="decimal" maxlength="12" bind:value={d.mass}/></label>
        {#if lang==='pl'}<small>Ułamki w polach wysokości i masy wpisuj z kropką, np. 20.5.</small>{/if}
        <label>{tr('Operating category')}<input maxlength="60" bind:value={d.category}/></label>
        <label>{tr('Reported window (min)')}<input type="number" min="0" step="any" bind:value={d.windowLimit}/></label>
        <label><input type="checkbox" disabled={brief.demo==='blocked'} bind:checked={d.prohibition}/> {tr('Prohibition reported')}</label>
        <label>{tr('Source')}<input maxlength="180" bind:value={d.source}/></label>
        <label>{tr('Checked at (Warsaw time)')}<input type="datetime-local" bind:value={d.checked}/></label>
        <label>{tr('Affected shots')}<input maxlength="120" bind:value={d.affected}/></label>
        <label>{tr('Reported constraints')}<textarea maxlength="1200" bind:value={d.notes}></textarea></label>
        <button>{tr('Apply and return to selection')}</button>
      </form>
    {:else if brief.pilotReport}
      <dl>
        <dt>{tr('Reported area including return')}</dt><dd>{brief.pilotReport.area || tr('Not recorded')}</dd>
        <dt>{tr('Height / configured mass / category')}</dt><dd>{brief.pilotReport.height || '?'} m / {brief.pilotReport.mass || '?'} g / {brief.pilotReport.category || tr('Not recorded')}</dd>
        <dt>{tr('Affected shots')}</dt><dd>{brief.pilotReport.affected || tr('Not recorded')}</dd>
      </dl>
    {/if}
  </details>
</section>
<style>
  .airspace {margin:1rem 0;padding:.85rem 1rem;border-left:3px solid var(--blue);background:#f4f6fb;overflow-wrap:anywhere}
  h3 {margin:.15rem 0} label {display:block;margin:.7rem 0}
  input:not([type=checkbox]),textarea {display:block;max-width:100%;width:100%;box-sizing:border-box}
  input[type=checkbox] {vertical-align:middle} ol {padding-left:1.35rem}
  li {margin:.45rem 0} dt {font-weight:600} dd {margin:0 0 .45rem}
</style>
