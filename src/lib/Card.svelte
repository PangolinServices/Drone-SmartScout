<script lang="ts">
  import type { Brief } from './brief';
  import { type Result, type Idea } from './planner';
  import Daylight from './Daylight.svelte';
  import { itineraryClock, minute } from './local-time';
  import Walking from './Walking.svelte';
  import type { Observation } from './walking';
  export let observe: (report: Observation) => void;
  import Scene from './Scene.svelte';
  export let idea: Idea, brief: Brief, result: Result | undefined;
  export let recommended = false,
    active = false,
    stage: string;
  export let open: (play: boolean) => void,
    choose: () => void,
    retry: () => void,
    refine: () => void;
  export let mark: () => void, revise: (b: Brief) => void;
  let proposal = false,
    ground = false;
  let windowLimit = brief.window,
    prohibition = brief.prohibited,
    notes = brief.notes;
  let height = '',
    mass = '',
    category = '',
    area = '',
    source = '',
    checked = '',
    affected = '2 and 3';
  const clock = (minute: number) =>
    String(8 + Math.floor(minute / 60)).padStart(2, '0') +
    ':' +
    String(minute % 60).padStart(2, '0');
  $: arrival =
    Math.max(0, Number(brief.start.slice(0, 2)) * 60 + Number(brief.start.slice(3)) - 480) +
    (result?.first ?? idea.first);
  $: airMinutes = result?.airMinutes ?? 0;
  function review() {
    revise({
      ...brief,
      window: windowLimit ?? null,
      prohibited: prohibition,
      notes: [
        notes,
        area,
        height && height + ' m AGL',
        mass && mass + ' g',
        category,
        source,
        checked,
        'Shots ' + affected,
      ]
        .filter(Boolean)
        .join(' · '),
    });
  }
</script>

<article id={'idea-' + idea.id} tabindex="-1" on:focusin={mark} class:active class:recommended>
  {#if recommended}<div class="eyebrow">Recommended</div>{/if}
  <div class="body">
    {#if result?.shots.length}
      <div class="poster">
        <Scene
          id={idea.id}
          index={1}
          progress={0.8}
          quiet={result.quiet}
          dry={brief.demo === 'dry'}
          ground={!brief.aerial}
          poster
        />
        <span class="key">{idea.id}</span><small
          >Illustration{result.sample ? ' · 15 sec' : ''}</small
        >
      </div>
    {/if}
    <div class="copy">
      <h2>{!result?.shots.length ? idea.id + ' · ' : ''}{idea.title}</h2>
      {#if !result}<p role="status">{stage}…</p>
      {:else}
        <strong class="status">{result.status}</strong> · {brief.aerial
          ? brief.model
          : brief.equipment}
        <p>
          {result.shots.length
            ? result.quiet
              ? 'Hold on the towers above the paving.'
              : idea.story
            : result.reason}
        </p>
        {#if result.shots.length}
          <dl>
            <div>
              <dt>Arrive</dt>
              <dd>{result.window
                ? itineraryClock(result.window.start + result.first * minute)
                : clock(arrival) + '–' + clock(result.first + 5)}</dd>
            </div>
            <div>
              <dt>First walk</dt>
              <dd>{result.first} min</dd>
            </div>
            <div>
              <dt>Total</dt>
              <dd>{result.total} min</dd>
            </div>
          </dl>
          <p>{idea.condition}</p>
          {#if brief.aerial}
            <p>
              {brief.packs} pack(s) · {brief.recovery == null
                ? 'Duration unverified'
                : airMinutes + ' min planned airborne'} · {result.shots.filter((s) => s.mode)
                .length} assisted shots
            </p>
          {/if}
          <p>{result.reason}</p>
          <details>
            <summary>Why this works</summary>
            {#if result.walk}
              The creative subject is illustrative. Actual sightlines need a field check.
            {:else}
              Simulated access and low side light · 07:55 local, 19 Dec 2026.
              {brief.demo === 'dry' ? 'Dry stone, glass reflection.' : 'Weather and sightlines unverified.'}
            {/if}
            <p>Minutes · {result.breakdown}.</p>
            <p>
              Walk from start · {result.approaches
                .map((n, i) => 'Stop ' + (i + 1) + ' in ' + n + ' min')
                .join(', ')}.
            </p>
          </details>
        {/if}
      {/if}
    </div>
  </div>
  {#if result}
    {#if result.walk}
      {#if result.shots.length}<Daylight evidence={result.daylight} returns={brief.returnTrip} fallback={idea.condition} />{/if}
      <Walking walk={result.walk} date={brief.date} {observe} />
    {/if}
    {#if result.status === 'Check failed' && !result.walk?.issue}<button on:click={retry}
        >Retry</button
      >{/if}
    {#if result.shots.length}
      <div class="actions">
        {#if result.sample}<button class="primary" on:click={() => open(true)}>Play sample</button>
        {:else}<strong>Sample unavailable</strong><button on:click={retry}>Retry sample</button
          >{/if}
        <button on:click={() => open(false)}>View shots</button>
        <button disabled={result.status !== 'Eligible'} on:click={choose}>Choose this plan</button>
      </div>
      {#if idea.id === 'B' && !result.quiet}
        <button class="link" on:click={() => (proposal = !proposal)}>Make it quieter</button>
        {#if proposal}<p>Crop above the paving and hold on both towers. Keep all time limits.</p>
          <button
            on:click={() => {
              proposal = false;
              refine();
            }}>Reanalyse this idea</button
          >{/if}
      {/if}
    {/if}
    {#if brief.aerial}
      <strong
        >{brief.prohibited
          ? 'Blocked'
          : brief.window != null
            ? 'Limits reported · Recheck'
            : 'Review needed'} · Sample data, 07:55</strong
      >
      {#if brief.notes}<p>{brief.notes}</p>{/if}
      <details>
        <summary>Review inputs</summary>
        <p>
          Fictional field, Poland · 19 Dec 2026 · {clock(arrival + 15)}–{clock(
            arrival + 15 + airMinutes,
          )} local (illustrative). Verify the whole area, return, time, height, category and actual mass.
          No flight permission.
        </p>
        <p>
          Check zones, notices, site consent, people and visibility. Handle notification, any
          mission approval and Check-In separately. Monitor messages and close Check-In after
          landing. Offline review is pending.
        </p>
        <a href="https://www.pansa.pl/en/dronetower/" target="_blank" rel="noreferrer"
          >Review in DroneTower</a
        >
        <form on:submit|preventDefault={review}>
          <label>Proposed area including return<input bind:value={area} /></label>
          <label
            >Height above ground (m)<input
              type="text"
              inputmode="decimal"
              bind:value={height}
            /></label
          >
          <label>Actual mass (g)<input bind:value={mass} /></label>
          <label>Operating category<input bind:value={category} /></label>
          <label
            >Reported window (min)<input
              type="number"
              min="0"
              step="any"
              bind:value={windowLimit}
            /></label
          >
          <label
            ><input
              type="checkbox"
              disabled={brief.demo === 'blocked'}
              bind:checked={prohibition}
            /> Prohibition reported</label
          >
          <label>Source<input bind:value={source} /></label>
          <label>Checked at (local)<input type="datetime-local" bind:value={checked} /></label>
          <label>Affected shots<input bind:value={affected} /></label>
          <label>Reported constraints<textarea bind:value={notes}></textarea></label>
          <button>Apply and return to selection</button>
        </form>
      </details>
      {#if !brief.prohibited && brief.assisted && brief.circle && brief.dronie && brief.window != null && brief.window < airMinutes && brief.window >= airMinutes - 4}
        <p>
          Replace Circle with a ground ending. Allow {airMinutes - 4} min airborne and 4 min for the ground
          shot and handoff. The outing still takes {result.total} min. Review remains unresolved.
        </p>
        <button on:click={() => revise({ ...brief, circle: false })}>Accept ground ending</button>
      {/if}
      <button class="link" on:click={() => (ground = !ground)}>View ground alternative</button>
      {#if ground}
        <p>
          Stay at S1. Match the seam to a wide view, then cut to a second angle on foot. Replace the
          airborne block with 12 minutes on the ground. Select and check this revised brief
          separately.
        </p>
        <button on:click={() => revise({ ...brief, aerial: false, assisted: false, flight: null })}
          >Accept ground brief</button
        >
      {/if}
    {/if}
  {/if}
</article>

<style>
  article {
    padding: 18px;
    border: 1px solid #cdd4df;
    border-radius: 16px;
    background: white;
    margin: 16px 0;
    font-size: 0.94rem;
  }
  article.active {
    border-color: var(--blue);
  }
  .recommended {
    box-shadow: 0 0 0 2px var(--blue);
  }
  .body {
    display: flex;
    gap: 20px;
    align-items: flex-start;
  }
  .copy {
    flex: 1;
  }
  .poster {
    width: 37%;
    min-height: 180px;
    position: relative;
    overflow: hidden;
    border-radius: 11px;
    background: var(--ink);
    align-self: stretch;
  }
  .poster :global(svg) {
    position: absolute;
    width: 100%;
    height: 100%;
    object-fit: cover;
  }
  small,
  .key {
    position: absolute;
    left: 8px;
    bottom: 8px;
    background: var(--ink);
    color: white;
    padding: 3px 8px;
    border-radius: 6px;
  }
  .key {
    top: 8px;
    bottom: auto;
    border: 2px solid white;
    border-radius: 50%;
    width: 36px;
    height: 36px;
    display: grid;
    place-items: center;
  }
  h2 {
    margin-bottom: 6px;
  }
  .status {
    color: var(--blue);
  }
  .eyebrow {
    margin-bottom: 10px;
  }
  dl {
    display: flex;
    gap: 12px;
    flex-wrap: wrap;
    margin: 12px 0;
  }
  dt {
    font-size: 0.84rem;
  }
  dd {
    font-weight: bold;
    margin: 0;
  }
  label {
    display: block;
    margin: 10px 0;
  }
  input:not([type='checkbox']),
  textarea {
    display: block;
    width: 100%;
  }
  input[type='checkbox'] {
    vertical-align: middle;
  }
  @media (max-width: 1130px) {
    .body {
      display: block;
    }
    .poster {
      width: 100%;
      min-height: 0;
      aspect-ratio: 2;
      margin-bottom: 12px;
    }
  }
</style>
