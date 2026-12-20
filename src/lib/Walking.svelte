<script lang="ts">
  import { compareText, type BriefLanguage, numberText, walkText } from './compare-language';
  export let lang: BriefLanguage = 'en';
  $: tr = (value: string) => compareText(lang,value);
  import { briefDate } from './brief-language';
  import type { Walk, Observation } from './walking';
  export let walk: Walk;
  export let date: string;
  export let observe: ((report: Observation) => void) | undefined = undefined;
  let access: Observation['access'] = walk.report?.access ?? 'unknown';
  let checked = walk.report?.checked ?? '';
  let checkedDate = walk.report?.date ?? date;
  let times = { ...walk.report?.times };
  const coords = (point: number[], locale: BriefLanguage) => locale==='pl' ? point.map(n=>numberText(n,locale,5)).join('; ') : point.map(n=>n.toFixed(5)).join(', ');
</script>

<section aria-label={tr('Mapped walk')}>
  <strong>{tr('Mapped walk')} · {walk.city ?? 'Kraków'}</strong>
  <p>{tr('Start')} · {walkText(lang,walk.start)} ({coords(walk.legs[0].points[0],lang)})</p>
  {#each walk.legs as leg}
    <div class="leg">
      <strong>{walkText(lang,leg.label)}</strong>
      <span
        >{leg.metres} m · {numberText(leg.estimate,lang)} {lang==='pl'?'min (szacunek)':'min estimated'}{leg.observed != null
          ? ' · ' + (lang==='pl'?numberText(leg.observed,lang)+' min (obserwacja)':leg.observed+' observed')
          : ''}</span
      >
      <b>{numberText(leg.minutes,lang)} {lang==='pl'?'min w planie':'min budget'}</b>
      {#if leg.key === 'first' || leg.key === 'direct'}
        <small>{coords(leg.points[leg.points.length - 1],lang)}</small>
      {/if}
    </div>
  {/each}
  <p>{tr('Finish')} · {walkText(lang,walk.end)}</p>
  <small
    >{tr('Map snapshot')} {walk.revision} ·
    <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer"
      >© OpenStreetMap contributors</a
    > · ODbL 1.0. {walk.city === 'Krynica Morska' ? tr('Paving estimated at 60 m/min; soft sand at 40 m/min. Neither pace was field measured.') : tr('Estimate at 60 m/min.')} {tr('Allow the slower time rounded up. Shared sections use the slower report. No live closure feed or verified sightlines.')}</small
  >
  {#if walk.report}
    <p>
      {tr('Scout report')} · {tr(walk.report.access === 'closed' ? 'closed or private' : walk.report.access)} · {walk
        .report.checked
        ? (walk.reportDate || date==='2026-12-19' ? (lang==='pl'?briefDate(walk.reportDate || date,lang):walk.reportDate || date) : tr('Unknown report date')) + ' ' + walk.report.checked + (lang==='pl'?' czasu warszawskiego.':' Warsaw time.')
        : tr('Time unknown.')}
      {#if Number.isFinite(walk.age) && walk.age >= 0}{numberText(walk.age,lang)} {lang==='pl'?'min przed wyjściem.':'min before departure.'}{/if}
    </p>
  {/if}
  {#if observe}
    <details open={!walk.report}>
      <summary>{walk.report ? tr('Revise access and times') : tr('Add a scout report')}</summary>
      <form on:submit|preventDefault={() => observe?.({ access, checked, date: checkedDate, times })}>
        <label
          >{tr('Paths and viewpoints on this route')}
          <select bind:value={access}>
            <option value="unknown">{tr('Access unknown')}</option>
            <option value="open">{tr('All open on foot')}</option>
            <option value="closed">{tr('Closed or private section')}</option>
          </select>
        </label>
        <label
          >{tr('Report date')} <input type="date" required={access === 'open'} bind:value={checkedDate} />
        </label>
        <label
          >{tr('Checked at · Warsaw time')}
          <input type="time" required={access === 'open'} bind:value={checked} />
        </label>
        <small>{tr('Report what you observed within 60 minutes before departure. For a test replay, enter synthetic times only.')}</small
        >
        <details>
          <summary>{tr('Observed walks in minutes (optional)')}</summary>
          {#each walk.legs as leg}
            <label
              >{walkText(lang,leg.label)}<input
                type="number"
                min="0.01"
                step="any"
                bind:value={times[leg.key]}
              /></label
            >
          {/each}
        </details>
        <button>{tr('Recheck this walk')}</button>
      </form>
    </details>
  {/if}
</section>

<style>
  section {
    margin: 1rem 0;
    padding: 1rem;
    border-radius: 12px;
    background: #f1f5fb;
    overflow-wrap: anywhere;
  }
  .leg {
    border-left: 3px solid var(--blue);
    padding: 0 0 0 12px;
    margin: 14px 0;
  }
  .leg > *,
  label,
  input,
  select {
    display: block;
  }
  input,
  select {
    width: 100%;
    min-width: 0;
    margin: 4px 0 12px;
    background: white;
    border: 1px solid #75849c;
    border-radius: 8px;
    padding: 8px;
    min-height: 44px;
  }
  summary {
    color: var(--blue);
    padding: 12px 0;
    cursor: pointer;
    font-weight: 600;
  }
  small {
    font-size: 0.85rem;
  }
  @media print {
    .leg {
      break-inside: avoid;
    }
  }
</style>
