<script lang="ts">
  import type { Walk, Observation } from './walking';
  export let walk: Walk;
  export let date: string;
  export let observe: ((report: Observation) => void) | undefined = undefined;
  let access: Observation['access'] = walk.report?.access ?? 'unknown';
  let checked = walk.report?.checked ?? '';
  let checkedDate = walk.report?.date ?? date;
  let times = { ...walk.report?.times };
  const coords = (point: number[]) => point.map((n) => n.toFixed(5)).join(', ');
</script>

<section aria-label="Mapped walk">
  <strong>Mapped walk · {walk.city ?? 'Kraków'}</strong>
  <p>Start · {walk.start} ({coords(walk.legs[0].points[0])})</p>
  {#each walk.legs as leg}
    <div class="leg">
      <strong>{leg.label}</strong>
      <span
        >{leg.metres} m · {leg.estimate} min estimated{leg.observed != null
          ? ' · ' + leg.observed + ' observed'
          : ''}</span
      >
      <b>{leg.minutes} min budget</b>
      {#if leg.key === 'first' || leg.key === 'direct'}
        <small>{coords(leg.points[leg.points.length - 1])}</small>
      {/if}
    </div>
  {/each}
  <p>Finish · {walk.end}</p>
  <small
    >Map snapshot {walk.revision} ·
    <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer"
      >© OpenStreetMap contributors</a
    > · ODbL 1.0. {walk.city === 'Krynica Morska' ? 'Paving estimated at 60 m/min; soft sand at 40 m/min. Neither pace was field measured.' : 'Estimate at 60 m/min.'} Allow the slower time rounded up. Shared sections use the slower
    report. No live closure feed or verified sightlines.</small
  >
  {#if walk.report}
    <p>
      Scout report · {walk.report.access === 'closed' ? 'closed or private' : walk.report.access} · {walk
        .report.checked
        ? (walk.reportDate || (date === '2026-12-19' ? date : 'Unknown report date')) + ' ' + walk.report.checked + ' Warsaw time.'
        : 'Time unknown.'}
      {#if Number.isFinite(walk.age) && walk.age >= 0}{walk.age} min before departure.{/if}
    </p>
  {/if}
  {#if observe}
    <details open={!walk.report}>
      <summary>{walk.report ? 'Revise access and times' : 'Add a scout report'}</summary>
      <form on:submit|preventDefault={() => observe?.({ access, checked, date: checkedDate, times })}>
        <label
          >Paths and viewpoints on this route
          <select bind:value={access}>
            <option value="unknown">Access unknown</option>
            <option value="open">All open on foot</option>
            <option value="closed">Closed or private section</option>
          </select>
        </label>
        <label
          >Report date <input type="date" required={access === 'open'} bind:value={checkedDate} />
        </label>
        <label
          >Checked at · Warsaw time
          <input type="time" required={access === 'open'} bind:value={checked} />
        </label>
        <small>Report what you observed within 60 minutes before departure. For a test replay, enter synthetic times only.</small
        >
        <details>
          <summary>Observed walks in minutes (optional)</summary>
          {#each walk.legs as leg}
            <label
              >{leg.label}<input
                type="number"
                min="0.01"
                step="any"
                bind:value={times[leg.key]}
              /></label
            >
          {/each}
        </details>
        <button>Recheck this walk</button>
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
