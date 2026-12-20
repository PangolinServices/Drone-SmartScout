<script lang="ts">
  import { onMount } from 'svelte';
  import Scene from './Scene.svelte';
  import type { Shot } from './shots';

  import { fps, type Clip } from './frames';
  export let clips: Clip[] | undefined = undefined;
  export let packType = 'Standard';
  export let equipment = 'Phone or camera';
  export let shots: Shot[];
  export let id: string;
  export let autoplay = false;
  export let available = true;
  export let assisted = false;
  export let quiet = false;
  export let dry = false;
  export let ground = true;

  let position = 0;
  let playing = false;
  let frame = 0;
  let mounted = false;
  let origin = 0;
  let reduced = false;
  let manual = false;
  const manualUrl =
    'https://dl.djicdn.com/downloads/DJI_Mini_3_Pro/UM/20240105/DJI_Mini_3_Pro_User_Manual_v1.6_EN.pdf#page=26';
  const time = (s: number) => '00:' + String(Math.floor(s)).padStart(2, '0');
  $: edit = shots[shots.length - 1].end;
  $: excerpts = shots.filter((s) => s.sampleStart != null);
  $: duration = excerpts[excerpts.length - 1].sampleEnd!;
  $: current = excerpts.find((s) => position < s.sampleEnd!) ?? excerpts[excerpts.length - 1];
  $: index = shots.indexOf(current);
  $: progress = (position - current.sampleStart!) / (current.sampleEnd! - current.sampleStart!);
  $: frames = clips?.[index];
  $: prepared =
    frames?.[Math.min(frames.length - 1, Math.floor((position - current.sampleStart!) * fps))];
  function pause() {
    cancelAnimationFrame(frame);
    playing = false;
  }
  function tick(now: number) {
    position = Math.min(duration, Math.max(0, (now - origin) / 1000));
    if (position >= duration) pause();
    else frame = requestAnimationFrame(tick);
  }
  function seek(value: number) {
    position = value;
    origin = performance.now() - value * 1000;
    if (position >= duration) pause();
  }
  function play() {
    if (!available || !mounted || playing) return;
    seek(position >= duration ? 0 : position);
    playing = true;
    frame = requestAnimationFrame(tick);
  }
  onMount(() => {
    mounted = true;
    reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (autoplay && !reduced) play();
    return pause;
  });
</script>

<section class="sample" aria-label="Sample film">
  <div id="player" tabindex="-1" class="screen">
    <Scene
      {id}
      {index}
      {progress}
      {prepared}
      {quiet}
      {dry}
      ground={ground || (assisted && !current.mode)}
    />
    <span>Illustration · {time(position)} / {time(duration)}</span>
  </div>
  <strong
    >{available ? 'Illustrative sample' : 'Sample unavailable · Storyboard'} · {duration} sec of a {edit}
    sec film</strong
  >
  {#if available}
    <div class="transport">
      <button class="play" on:click={playing ? pause : play}
        >{playing ? 'Pause' : position >= duration ? 'Replay' : 'Play'}</button
      >
      <input
        type="range"
        min="0"
        max={duration}
        step="0.1"
        value={position}
        aria-label="Seek sample"
        aria-valuetext={time(position)}
        on:input={(e) => seek(e.currentTarget.valueAsNumber)}
      />
    </div>
  {/if}
  {#if reduced && !playing}<p>
      Reduced motion · Step through the storyboard or press Play for motion.
    </p>{/if}
  <div class="strip" role="group" aria-label="Storyboard">
    {#each excerpts as s, i}
      <button
        class:selected={current === s}
        aria-label={'Jump to shot ' + (i + 1)}
        on:click={() => seek(s.sampleStart!)}
      >
        <Scene
          {id}
          index={i}
          progress={0.45}
          {quiet}
          {dry}
          ground={ground || (assisted && !s.mode)}
        />
        {i + 1} · {['Opening', 'Middle', 'Closing'][i]}
      </button>
    {/each}
  </div>
  <p>Original illustrated scenes · Simulated framing and light. Locations and access unverified.</p>
</section>
<h2>Shot list</h2>
<p>{ground ? equipment : 'Creative only · Ground and aerial study'} · {edit} sec edit</p>
{#if assisted}
  <button class="style" on:click={() => (manual = !manual)}
    >{manual ? 'Partly autonomous' : 'View manual alternatives'}</button
  >
  <p>
    DJI Mini 3 Pro · {packType} pack · DJI Fly · QuickShots · Landscape 4K at 30 fps, MP4. Read before
    flight. You start and supervise each shot in your drone app.
  </p>
  <p>
    Illustrative budget · 2 min positioning, 3 min per complete move and return, 1 min handoff. {shots.filter(
      (s) => s.mode,
    ).length === 1
      ? 'One move replaced by a 3 min ground take. Handoff on the ground.'
      : ''} Allow separately for recovery and protected reserve.
  </p>
{/if}
{#if id === 'S' && !ground}
  <p>
    Official review unresolved. Check current airspace, site conditions and pilot judgement. No
    flight permission or aircraft controls.
  </p>
{/if}
{#each shots as s, i}
  <article aria-current={current === s ? 'step' : undefined}>
    <small>Stop {s.stop} · {time(s.start)}–{time(s.end)} edit</small>
    <h3>{i + 1} · {s.title}</h3>
    <strong>Record {s.take} sec · {s.allowance}</strong>
    <p>{s.cue}</p>
    {#if s.mode && !manual}
      <div class="mode">
        <h4>QuickShots · {s.mode}</h4>
        <p>
          Red sail · {s.mode === 'Dronie'
            ? 'Example distance 30 m. This setting says nothing about clearance or altitude.'
            : 'Example direction clockwise. Skip if lateral clearance is uncertain.'}
        </p>
        <p>
          Confirm the actual configuration, light, positioning, subject recognition, supervision,
          official limits and clearance for the entire move and return. No side obstacle detection
          during QuickShots. If unsure, use the manual alternative.
        </p>
        <a href={'#alternative-' + id + i}>Manual alternative</a>
        <a href={manualUrl} target="_blank" rel="noreferrer"
          >Manufacturer manual · Mini 3 Pro v1.6, pp. 24–25 ↗</a
        >
      </div>
    {/if}
    <p id={'alternative-' + id + i}>
      <b>{id === 'S' ? 'Manual alternative' : 'Fallback'}</b> · {s.fallback}
    </p>
    {#if assisted}
      {#if i === 0}
        <p>
          Finish the ground shot first. The pilot independently checks the site, official conditions
          and battery allowance.
        </p>
      {:else if i === 1}
        <p>
          <b>Pilot handoff</b> · Confirm the first move has ended. Verify control and position, then recheck
          tracking, surroundings, battery, return and official time left. If anything changes, omit the
          next move. Each move needs a separate pilot decision. A cut triggers nothing.
        </p>
      {:else}
        <p>
          Supervise the full move and recovery. No loop or automatic retry. Review clips after
          landing.
        </p>
      {/if}
    {/if}
    {#if s.sampleStart != null}
      <button class="jump" on:click={() => seek(s.sampleStart!)}
        >Sample {time(s.sampleStart)}–{time(s.sampleEnd!)}</button
      >
    {:else}
      <strong>Full guide only</strong>
    {/if}
  </article>
{/each}

<style>
  .sample {
    display: grid;
    gap: 12px;
    margin: 16px 0 24px;
    min-width: 0;
  }
  .screen {
    position: relative;
    border-radius: 16px;
    overflow: hidden;
    background: #14274a;
  }
  .screen span {
    position: absolute;
    bottom: 8px;
    left: 8px;
    padding: 4px 8px;
    border-radius: 5px;
    background: #14274a;
    color: white;
    font:
      12px Menlo,
      monospace;
  }
  .transport {
    display: flex;
    gap: 16px;
    align-items: center;
  }
  .transport input {
    flex: 1;
    min-width: 0;
    accent-color: #164aca;
    padding: 0;
    height: 44px;
  }
  .strip {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 8px;
  }
  .strip button {
    display: block;
    font-size: 14px;
    padding: 2px 2px 6px;
    border: 2px solid transparent;
    overflow: hidden;
    background: white;
    color: #14274a;
    border-radius: 10px;
  }
  .strip button.selected {
    border-color: #164aca;
  }
  .strip :global(svg) {
    border-radius: 6px;
    margin-bottom: 6px;
  }
  .play,
  .jump,
  .style {
    padding: 8px 14px;
    min-height: 44px;
    border: 1px solid #164aca;
    border-radius: 10px;
    background: white;
    color: #164aca;
    font-weight: 700;
  }
  .play {
    min-width: 86px;
    background: #164aca;
    color: white;
  }
  article {
    padding: 16px;
    margin: 16px 0;
    border: 2px solid #dde1eb;
    border-radius: 16px;
    background: white;
    break-inside: avoid;
  }
  article[aria-current] {
    border-color: #164aca;
  }
  article[aria-current] small::before {
    content: '▶ ';
    color: #164aca;
  }
  small {
    font:
      14px Menlo,
      monospace;
  }
  h3,
  h4 {
    margin: 8px 0;
  }
  p {
    line-height: 1.55;
    margin: 12px 0;
  }
  .sample p {
    font-size: 14px;
    margin: 0;
  }
  .mode {
    background: #fff7e8;
    padding: 12px;
    border-radius: 10px;
  }
  .mode a {
    display: flex;
    align-items: center;
    min-height: 44px;
    color: #164aca;
  }
  @media print {
    .transport,
    .jump,
    .style,
    .screen {
      display: none;
    }
    article {
      border: none;
      padding: 0;
    }
  }
</style>
