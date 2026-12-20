<script lang="ts">
  export let id: string;
  export let index: number;
  export let progress: number;
  export let dry = false;
  export let quiet = false;
  export let ground = false;

  import { frameAt, type Clip } from './frames';
  export let prepared: Clip[number] | undefined = undefined;
  $: ({ t, backdrop, scale, opacity } =
    prepared ?? frameAt(id, index, progress, quiet, dry, ground));
</script>

<svg viewBox={backdrop} aria-hidden="true" width="640" height="360" style:opacity>
  {#if id === 'A'}
    <image href="/art/Shutters.png" width="720" height="360" />
    <path d="M139 203H211V207H139Z M170 198H180V214H170Z M195 198H205V214H195Z" fill="#071836" />
    <path d="M140 203H210M170 199H180M195 199H205" stroke="#ffc583" stroke-width="1.5" />
    <path
      d="M189 193L191 201L201 203L191 205L189 213L187 205L177 203L187 201Z"
      fill="#fff9cd"
      opacity={index === 0 ? Math.pow(prepared?.progress ?? progress, 5) : Math.max(0, 1 - t * 6)}
    />
  {:else if id === 'B' || (id === 'C' && index === 2)}
    <image href="/art/Arch.png" width="720" height="360" />
  {:else if id === 'C'}
    {#if dry}
      <image
        href="/art/Arch.png"
        width="720"
        height="360"
        transform="translate(720 0) scale(-1 1)"
      />
      <path d="M24 0H107L42 360H0ZM385 0H418L328 360H295Z" fill="#fff" opacity=".24" />
      <path d="M90 0V360M570 0V360" stroke="#11244a" stroke-width="25" />
      <path d="M102 0V360M582 0V360" stroke="#ffb483" stroke-width="4" />
    {:else}
      <image href="/art/Skyline.png" width="720" height="360" />
      <image href="/art/Arch.png" y="-359" width="720" height="360" />
      <path d="M0 -34 L720 -62V5H0Z" fill="#13294d" />
      <ellipse
        cx="433"
        cy="139"
        rx={30 + 25 * t}
        ry={5 + 4 * t}
        stroke="#ffcda2"
        fill="none"
        opacity={1 - t}
      />
    {/if}
  {:else if id === 'D'}
    <image href="/art/Square.png" width="720" height="720" />
    <g transform="translate(214 287)">
      <circle r="9" stroke="#102547" fill="#ffe1a3" stroke-width="1.2" />
      {#each Array(12) as _, i}
        <path
          d="M0 -8V-6"
          stroke="#102547"
          stroke-width=".8"
          transform={'rotate(' + i * 30 + ')'}
        />
      {/each}
      <path d="M-4 3L0 0L4 -5" stroke="#102547" fill="none" stroke-width="1.3" />
    </g>
  {:else}
    <rect width="640" height="360" fill="#a2c6a9" />
    <g transform={'translate(320 180) rotate(' + (index === 2 ? (ground ? 36 : 36 * t) : 0) + ')'}>
      <path d="M-600 -100L600 -440V-80L-600 230ZM-600 290L600 -20V360H-600Z" fill="#739e8f" />
      <path d="M-610 320L600 -30" stroke="#fae0aa" stroke-width="27" />
      {#each Array(90) as _, i}
        <path
          d="M0 0L3 -6L4 -3L8 -10L6 0Z"
          transform={'translate(' +
            (((i * 137) % 800) - 400) +
            ' ' +
            (((i * 73) % 500) - 250) +
            ')'}
          fill="#254e55"
          opacity=".35"
        />
      {/each}
      {#each [-287, -244, -195, 180, 215, 254, 293] as x}
        <path d={'M' + x + ' -129l-65 61 48 -8 34 -33Z'} fill="#335b61" />
        <circle cx={x} cy="-119" r="25" fill="#193659" />
        <circle cx={x + 7} cy="-124" r="18" fill="#39686b" />
      {/each}
    </g>
    <g transform={'translate(320 ' + (193 - (scale - 1) * 15) + ') scale(' + scale + ')'}>
      <path d="M-201 76L72 -124L162 120Z" fill="#65344a" opacity=".48" />
      <path d="M-190 68L76 -132L172 108Z" fill="#f34134" />
      <path d="M-190 68L76 -132L-42 85Z" fill="#ff7956" />
      <path d="M-190 68L126 -8L172 108Z" fill="#b41e38" />
      <path d="M-190 68L126 -8M-42 85L76 -132" stroke="#ffe0a4" stroke-width="3" />
    </g>
  {/if}
</svg>

<style>
  svg {
    display: block;
    width: 100%;
    height: auto;
    aspect-ratio: 16/9;
    overflow: hidden;
  }
</style>
