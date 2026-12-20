<script lang="ts">
  import { compareText, type BriefLanguage, compareSourceLang, comparisonBreakdown, numberText } from './compare-language';
  export let lang: BriefLanguage = 'en';
  $: tr = (value: string) => compareText(lang,value);
  import type { Brief } from './brief';
  import { type Result, type Idea } from './planner';
  import Airspace from './Airspace.svelte';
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
  const clock = (minute: number) =>
    String(8 + Math.floor(minute / 60)).padStart(2, '0') +
    ':' +
    String(minute % 60).padStart(2, '0');
  $: arrival =
    Math.max(0, Number(brief.start.slice(0, 2)) * 60 + Number(brief.start.slice(3)) - 480) +
    (result?.first ?? idea.first);
  $: airMinutes = result?.airMinutes ?? 0;
</script>

<article id={'idea-' + idea.id} tabindex="-1" on:focusin={mark} class:active class:recommended>
  {#if recommended}<div class="eyebrow">{tr('Recommended')}</div>{/if}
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
          >{tr('Illustration')}{result.sample ? (lang==='pl'?' · 15 s':' · 15 sec') : ''}</small
        >
      </div>
    {/if}
    <div class="copy">
      <h2>{!result?.shots.length ? idea.id + ' · ' : ''}{tr(idea.title)}</h2>
      {#if !result}<p role="status">{tr(stage)}…</p>
      {:else}
        <strong class="status">{tr(result.status)}</strong> · {brief.aerial
          ? tr(brief.model)
          : tr(brief.equipment)}
        <p lang={result.shots.length ? lang : compareSourceLang(lang,result.reason)}>
          {result.shots.length
            ? result.quiet
              ? tr('Hold on the towers above the paving.')
              : tr(idea.story)
            : tr(result.reason)}
        </p>
        {#if result.shots.length}
          <dl>
            <div>
              <dt>{tr('Arrive')}</dt>
              <dd>{result.window
                ? itineraryClock(result.window.start + result.first * minute)
                : clock(arrival) + '–' + clock(result.first + 5)}</dd>
            </div>
            <div>
              <dt>{tr('First walk')}</dt>
              <dd>{numberText(result.first,lang)} min</dd>
            </div>
            <div>
              <dt>{tr('Total')}</dt>
              <dd>{numberText(result.total,lang)} min</dd>
            </div>
          </dl>
          <p>{tr(idea.condition)}</p>
          {#if brief.aerial}
            <p>{tr('Creative storyboard only. Aerial instructions unavailable.')}
            </p>
          {/if}
          <p lang={compareSourceLang(lang,result.reason)}>{tr(result.reason)}</p>
          <details>
            <summary>{tr('Why this works')}</summary>
            {#if result.walk}
              {tr('The creative subject is illustrative. Actual sightlines need a field check.')}
            {:else}
              {tr('Simulated access and low side light · 07:55 local, 19 Dec 2026.')}
              {brief.demo === 'dry' ? tr('Dry stone, glass reflection.') : tr('Weather and sightlines unverified.')}
            {/if}
            <p>{tr('Minutes')} · {comparisonBreakdown(lang,result.breakdown)}.</p>
            <p>
              {tr('Walk from start')} · {result.approaches
                .map((n, i) => lang==='pl' ? `Punkt ${i+1}: ${numberText(n,lang)} min` : 'Stop ' + (i + 1) + ' in ' + n + ' min')
                .join(', ')}.
            </p>
          </details>
        {/if}
      {/if}
    </div>
  </div>
  {#if result}
    {#if result.walk}
      {#if result.shots.length}<Daylight evidence={result.daylight} returns={brief.returnTrip} fallback={idea.condition} {lang} />{/if}
      <Walking walk={result.walk} date={brief.date} {observe} {lang} />
    {/if}
    {#if result.status === 'Check failed' && !result.walk?.issue}<button on:click={retry}
        >{tr('Retry')}</button
      >{/if}
    {#if result.shots.length}
      <div class="actions">
        {#if result.sample}<button class="primary" on:click={() => open(true)}>{tr('Play sample')}</button>
        {:else}<strong>{tr('Sample unavailable')}</strong><button on:click={retry}>{tr('Retry sample')}</button
          >{/if}
        <button on:click={() => open(false)}>{tr('View shots')}</button>
        <button disabled={brief.aerial || result.status !== 'Eligible'} on:click={choose}>{tr('Choose this plan')}</button>
      </div>
      {#if idea.id === 'B' && !result.quiet}
        <button class="link" on:click={() => (proposal = !proposal)}>{tr('Make it quieter')}</button>
        {#if proposal}<p>{tr('Crop above the paving and hold on both towers. Keep all time limits.')}</p>
          <button
            on:click={() => {
              proposal = false;
              refine();
            }}>{tr('Reanalyse this idea')}</button
          >{/if}
      {/if}
    {/if}
    {#if brief.aerial}
      <Airspace {brief} {lang} {revise} interval={brief.start + '–' + brief.end + ' outing'} />
      {#if !brief.prohibited && brief.assisted && brief.circle && brief.dronie && brief.window != null && brief.window < airMinutes && brief.window >= airMinutes - 4}
        <p>{tr('Try a different edit with an ending filmed from the ground. Official review stays unresolved; this does not supply aerial instructions.')}
        </p>
        <button on:click={() => revise({ ...brief, circle: false })}>{tr('Accept ground ending')}</button>
      {/if}
      <button class="link" on:click={() => (ground = !ground)}>{tr('View ground alternative')}</button>
      {#if ground}
        <p>{tr('Stay at S1. Match the seam to a wide view, then cut to a second angle on foot. Replace the airborne block with 12 minutes on the ground. Select and check this revised brief separately.')}
        </p>
        <button on:click={() => revise({ ...brief, aerial: false, assisted: false, flight: null })}
          >{tr('Accept ground brief')}</button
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
