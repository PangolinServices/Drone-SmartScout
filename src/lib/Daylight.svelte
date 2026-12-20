<script lang="ts">
  import { type Daylight, estimatedClock, lightLabels, solarSource, solarVersion } from './daylight';
  import { localDate, localClock, itineraryClock } from './local-time';
  export let evidence: Daylight | undefined;
  export let returns: boolean;
  export let saved: boolean = false;
  export let ended: boolean = false;
  export let fallback: string;
  const direction = ({ elevation, azimuth }: { elevation: number; azimuth: number }) =>
    ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'][Math.round(azimuth / 45) % 8] +
    ' ' + (Math.round(azimuth) % 360) + '° · ' + (Math.round(elevation) || 0) + '° elevation';
</script>

<section aria-label="Daylight estimate">
  <strong>Daylight estimate</strong>
  {#if !evidence || evidence.version !== solarVersion}
    <p>Unavailable for this {saved ? 'saved snapshot' : 'plan'}. Reanalyse to get an estimate.</p>
  {:else}
    <p>
      {evidence.date} · Europe/Warsaw · Approx. sunrise {estimatedClock(evidence.day.rise)},
      sunset {estimatedClock(evidence.day.set)}. Civil twilight from {estimatedClock(evidence.day.dawn)}
      and until {estimatedClock(evidence.day.dusk)}.
    </p>
    {#each evidence.stops as stop}
      <p class="stop">
        <strong>Stop {stop.number} · {lightLabels[stop.light]}</strong><br />
        Arrive {itineraryClock(stop.arrive)} · Film {itineraryClock(stop.filmFrom)}–{itineraryClock(stop.filmUntil)}.<br />
        Sun at start {direction(stop.opening)}; at end {direction(stop.closing)} (true north).
        {#if stop.nearBoundary} Near a light transition; allow for uncertainty.{/if}
      </p>
    {/each}
    <p>
      {returns ? 'Planned return' : 'Planned finish'} {itineraryClock(evidence.returnBy)} ·
      Contingency through {itineraryClock(evidence.bufferBy)} · Deadline {itineraryClock(evidence.deadline)}.
      {#if evidence.returnLight !== 'daylight'} May finish after sunset or before sunrise.{/if}
    </p>
    <p><small>
      Computed on this device {localDate(evidence.computedAt)} at {localClock(evidence.computedAt)} Warsaw time.
      <a href={solarSource} target="_blank" rel="noreferrer">Standard-horizon solar model</a>.
      Valid for the listed place/date/times only. Not a field observation.
      {#if ended} The planning window has passed.{/if}
    </small></p>
  {/if}
  <p>
    <strong>Local shade: unknown. Weather: unavailable.</strong>
    No weather observations or forecast are loaded. Buildings, terrain, and cloud may block direct light.
    Recheck before setting up. {fallback}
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
