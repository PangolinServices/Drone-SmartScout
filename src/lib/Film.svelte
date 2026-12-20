<script lang="ts">
  import { compareText, type BriefLanguage, compareSourceLang } from './compare-language';
  export let lang: BriefLanguage = 'en';
  $: tr = (value: string) => compareText(lang,value);
  import { onMount } from 'svelte';
  import Scene from './Scene.svelte';
  import type { Shot } from './shots';

  import { fps, type Clip } from './frames';
  export let clips: Clip[] | undefined = undefined;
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
  let generation = 0;
  let reduced = false;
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
  function clearFrame() {
    generation++;
    if (frame) cancelAnimationFrame(frame);
    frame = 0;
  }
  function pause() {
    clearFrame();
    playing = false;
  }
  function scheduleFrames() {
    const currentGeneration = ++generation;
    const began = performance.now(), offset = position;
    const tick = (now: number) => {
      if (currentGeneration !== generation || !playing) return;
      // A RAF delivered just after Play/seek can still carry an earlier timestamp.
      position = Math.min(duration, Math.max(position, offset + Math.max(0, now - began) / 1000));
      if (position >= duration) pause();
      else frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
  }
  function seek(value: number) {
    clearFrame();
    position = value;
    if (position >= duration) pause();
    else if (playing) scheduleFrames();
  }
  function play() {
    if (!available || !mounted || playing) return;
    if (position >= duration) position = 0;
    playing = true;
    scheduleFrames();
  }
  onMount(() => {
    mounted = true;
    reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (autoplay && !reduced) play();
    return pause;
  });
</script>

<section lang={lang} class="sample" aria-label={tr('Sample film')}>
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
    <span>{tr('Illustration')} · {time(position)} / {time(duration)}</span>
  </div>
  <strong
    >{tr(available ? 'Illustrative sample' : 'Sample unavailable · Storyboard')} · {lang==='pl' ? `${duration} s z ${edit} s filmu` : `${duration} sec of a ${edit} sec film`}</strong
  >
  {#if available}
    <div class="transport">
      <button class="play" on:click={playing ? pause : play}
        >{tr(playing ? 'Pause' : position >= duration ? 'Replay' : 'Play')}</button
      >
      <input
        type="range"
        min="0"
        max={duration}
        step="0.1"
        value={position}
        aria-label={tr('Seek sample')}
        aria-valuetext={time(position)}
        on:input={(e) => seek(e.currentTarget.valueAsNumber)}
      />
    </div>
  {/if}
  {#if reduced && !playing}<p>{tr('Reduced motion · Step through the storyboard or press Play for motion.')}
    </p>{/if}
  <div class="strip" role="group" aria-label={tr('Storyboard')}>
    {#each excerpts as s, i}
      <button
        class:selected={current === s}
        aria-label={(lang==='pl'?'Przejdź do ujęcia ':'Jump to shot ') + (i + 1)}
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
        {i + 1} · {tr(['Opening', 'Middle', 'Closing'][i])}
      </button>
    {/each}
  </div>
  <p>{tr('Original illustrated scenes · Simulated framing and light. Locations and access unverified.')}</p>
</section>
<h2>{tr(ground ? 'Shot list' : 'Edit storyboard')}</h2>
<p>{tr(ground ? equipment : 'Creative storyboard only · Official review unresolved')} · {lang==='pl' ? `montaż ${edit} s` : `${edit} sec edit`}</p>
{#each shots as s, i}
  <article aria-current={current === s ? 'step' : undefined}>
    <small>{ground ? (lang==='pl'?'Punkt ':'Stop ') + s.stop + ' · ' : ''}{time(s.start)}–{time(s.end)} {lang==='pl'?'montaż':'edit'}</small>
    <h3>{i + 1} · {tr(s.title)}</h3>
    {#if ground}
    <strong>{lang==='pl'?`Nagraj ${s.take} s`:`Record ${s.take} sec`} · {tr(s.allowance)}</strong>
    <p lang={compareSourceLang(lang,s.cue)}>{tr(s.cue)}</p>
    <p><b>{tr('Fallback')}</b> · <span lang={compareSourceLang(lang,s.fallback)}>{tr(s.fallback)}</span></p>
    {/if}
    {#if s.sampleStart != null}
      <button class="jump" on:click={() => seek(s.sampleStart!)}
        >{lang==='pl'?'Próbka':'Sample'} {time(s.sampleStart)}–{time(s.sampleEnd!)}</button
      >
    {:else}
      <strong>{tr('Full guide only')}</strong>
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
  .jump {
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
  h3 {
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
  @media print {
    .transport,
    .jump,
    .screen {
      display: none;
    }
    article {
      border: none;
      padding: 0;
    }
  }
</style>
