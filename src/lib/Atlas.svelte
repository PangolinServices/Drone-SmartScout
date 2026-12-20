<script lang="ts">
  import { compareText, type BriefLanguage } from './compare-language';
  export let lang: BriefLanguage = 'en';
  $: tr = (value: string) => compareText(lang,value);
  import type { Walk } from './walking';
  import type { Idea, Result } from './planner';
  export let field = false;
  export let coastal = false;
  export let explore = false;
  export let ready = true;
  export let ideas: Idea[] = [];
  export let result: Result | undefined = undefined;
  export let focus = '';
  export let selected: string[] = [];
  export let pin: () => void;
  export let locate: (id: string) => void;
  let compact = false,
    pinned = false;
  const coords: Record<string, [number, number]> = {
    A: [20, 34],
    B: [74, 39],
    C: [63, 71],
    D: [31, 55],
    S: [51, 51], K: [34, 30], P: [47, 42],
  };
  $: destination = coords[result?.id ?? 'A'];
  $: stops = result?.approaches.length === 2 ? [destination, [33, 22]] : [destination];
  function trace(walk: Walk) {
    const first = walk.legs[0].points;
    const points = walk.legs.find((l) => l.key === 'direct')?.points ?? first;
    const [lat, lon] = points[0];
    const xy = points.map(([y, x]) => [(x - lon) * 111200 * Math.cos(lat * Math.PI / 180), (lat - y) * 111200]);
    const xs = xy.map(p => p[0]), ys = xy.map(p => p[1]);
    const xmin = Math.min(...xs), xmax = Math.max(...xs), ymin = Math.min(...ys), ymax = Math.max(...ys);
    const scale = Math.min(230 / Math.max(1, xmax - xmin), 100 / Math.max(1, ymax - ymin));
    const line = xy.map(([x, y]) => [160 + (x - (xmin + xmax) / 2) * scale, 80 + (y - (ymin + ymax) / 2) * scale]);
    return {
      line: line.map((p) => p.join(',')).join(' '),
      markers: [
        line[0],
        line[first.length - 1],
        ...(first === points ? [] : [line[line.length - 1]]),
      ],
    };
  }
</script>

<aside lang={lang} class:compact aria-label={tr('Illustrated map')}>
  {#if result?.walk}
    {@const path = trace(result.walk)}
    <div class="surface mapped">
      <svg
        viewBox="0 0 320 180"
        role="img"
        aria-label={tr('Mapped walking route from S to numbered stops, north up')}
      >
        <polyline
          points={path.line}
          stroke="#164aca"
          stroke-width="4"
          fill="none"
          stroke-linejoin="round"
        />
        {#each path.markers as point, i}
          <g transform={'translate(' + point.join(' ') + ')'}>
            <circle r="13" fill={i ? '#164aca' : '#17294b'} stroke="white" stroke-width="2" />
            <text text-anchor="middle" y="5" font-weight="bold" font-size="14" fill="white"
              >{i || 'S'}</text
            >
          </g>
        {/each}
      </svg>
      <span class="label"
        >{tr('S · Start · North up')}<br /><a
          href="https://www.openstreetmap.org/copyright"
          target="_blank"
          rel="noreferrer">© OpenStreetMap contributors</a
        ></span
      >
    </div>
  {:else}
    <div class="surface" class:field class:coastal>
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        {#if field}
          <path fill="#9abb88" d="M0 0H100V100H0Z" />
          <path fill="#85ad83" d="M0 15L100 82V92L0 25ZM0 55L65 100H45L0 67Z" />
          <path fill="none" stroke="#ffe2a8" stroke-width="4" d="M70 -5Q60 55 20 110" />
          <path fill="#c93424" d="M37 42L50 42L41 29Z" />
        {:else if result}
          <polyline
            points={'51,56 ' +
              stops.map((s) => s.join(',')).join(' ') +
              (result.back ? ' 51,56' : '')}
            stroke="white"
            stroke-width="1.7"
            fill="none"
          />
          <polyline
            points={'51,56 ' +
              stops.map((s) => s.join(',')).join(' ') +
              (result.back ? ' 51,56' : '')}
            stroke="#164aca"
            stroke-width=".8"
            stroke-dasharray="1.5 1"
            fill="none"
          />
        {/if}
      </svg>
      {#if explore}
        <button
          class="anchor"
          disabled={!ready}
          aria-label={tr('Pin this sample starting point')}
          on:click={() => {
            pin();
            pinned = true;
          }}
        >
          <strong>{field ? tr('Fictional field') : coastal ? 'Wejście 24' : 'Rynek Główny'}</strong>
          <span>{pinned ? tr('Pinned') : tr('Start')} · {field ? tr('Poland') : coastal ? 'Krynica Morska' : 'Kraków'}</span>
        </button>
      {/if}
      {#if !field || explore}<span class="pin" aria-hidden="true"></span>{/if}
      {#if result}
        {#each stops as p, i}<span
            class="marker active"
            style:left={p[0] + '%'}
            style:top={p[1] + '%'}>{i + 1}</span
          >{/each}
      {:else}
        {#each ideas as idea}
          <button
            class="marker"
            disabled={!ready}
            style:left={coords[idea.id][0] + '%'}
            style:top={coords[idea.id][1] + '%'}
            class:active={focus === idea.id || selected.includes(idea.id)}
            aria-label={(lang==='pl'?'Pokaż na mapie: ':'Locate ') + tr(idea.title)}
            on:click={() => locate(idea.id)}>{idea.id}</button
          >
        {/each}
      {/if}
      <span class="label">{tr('Illustrated map · Not to scale')}<br />{tr('Unverified locations')}</span>
    </div>
  {/if}
  <button disabled={!ready} class="collapse" aria-expanded={!compact} on:click={() => (compact = !compact)}
    >{compact ? tr('Show map') : tr('Hide map')}</button
  >
</aside>

<style>
  aside {
    height: calc(100dvh - var(--header));
    position: sticky;
    top: 0;
    background: #f2e6ce;
    overflow: hidden;
  }
  .surface {
    width: 100%;
    height: 100%;
    background: center / cover url('/art/atlas-v2/Square.webp');
    position: relative;
  }
  .mapped {
    background:
      radial-gradient(#bdc9dc 1px, transparent 1px) 0 0 / 18px 18px,
      #edf2fa;
  }
  .mapped svg {
    height: calc(100% - 44px);
  }
  .coastal { background: center / cover url('/art/atlas-v2/Coast.svg'); }
  .field {
    background: none;
  }
  svg {
    position: absolute;
    width: 100%;
    height: 100%;
    inset: 0;
  }
  .anchor,
  .label,
  .marker,
  .collapse {
    background: white;
    color: var(--ink);
    box-shadow: 0 2px 9px #14274a30;
  }
  .anchor,
  .pin,
  .marker {
    position: absolute;
    transform: translate(-50%, -50%);
    left: 51%;
    top: 56%;
  }
  .anchor {
    top: auto;
    bottom: calc(44% + 28px);
    transform: translateX(-50%);
    padding: 10px 20px;
    display: grid;
    border-radius: 14px;
    line-height: 1.28;
  }
  .anchor span {
    font-size: 0.875rem;
    font-weight: 400;
  }
  .pin {
    width: 38px;
    height: 38px;
    border: 3px solid white;
    border-radius: 50% 50% 50% 0;
    background: var(--blue);
    transform: translate(-50%, -50%) rotate(-45deg);
    box-shadow: 0 2px 8px #14274a60;
  }
  .pin:before {
    content: '';
    position: absolute;
    inset: 9px;
    border-radius: 50%;
    background: white;
  }
  .marker {
    display: grid;
    place-items: center;
    width: 44px;
    height: 44px;
    background: var(--ink);
    color: white;
    border: 3px solid white;
    border-radius: 50%;
    font:
      bold 1.15rem Menlo,
      monospace;
    padding: 0;
  }
  .marker.active,
  .marker:hover,
  .marker:focus-visible {
    background: var(--blue);
    outline: 6px solid #164aca44;
    z-index: 2;
  }
  .label,
  .collapse {
    position: absolute;
    bottom: 16px;
    left: 16px;
    padding: 7px 12px;
    border-radius: 10px;
    font-size: 0.81rem;
    font-weight: 600;
    line-height: 1.3;
  }
  .collapse {
    display: none;
  }
  @media (max-width: 850px) {
    aside {
      height: clamp(182px, 28vh, 268px);
      position: relative;
    }
    .compact {
      height: 54px;
      background: var(--paper);
    }
    .compact .surface {
      display: none;
    }
    .collapse {
      display: block;
      left: auto;
      right: 8px;
      bottom: 6px;
    }
    .label {
      bottom: 6px;
      left: 8px;
      font-size: 0.75rem;
      padding: 5px;
    }
    .anchor {
      padding: 5px 12px;
      bottom: calc(44% + 21px);
    }
    .pin {
      width: 30px;
      height: 30px;
    }
    .pin:before {
      inset: 6px;
    }
    .marker {
      max-height: 44px;
    }
  }
</style>
