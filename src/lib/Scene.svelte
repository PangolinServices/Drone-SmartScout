<script lang="ts">
  export let id: string;
  export let index: number;
  export let progress: number;
  export let dry = false;
  export let quiet = false;
  export let ground = false;
  export let poster = false;

  import { artVersion, frameAt, posterAt, type Clip } from './frames';
  export let prepared: Clip[number] | undefined = undefined;
  $: ({ t, backdrop, scale, opacity } = poster
    ? posterAt(id, quiet, dry, ground)
    : prepared?.artVersion === artVersion
      ? prepared
      : frameAt(id, index, progress, quiet, dry, ground));
  const plates = '/art/atlas-v2/';
</script>

<svg
  viewBox={backdrop}
  preserveAspectRatio={poster ? 'xMidYMid slice' : 'xMidYMid meet'}
  aria-hidden="true"
  width="640"
  height="360"
  style:opacity
>
  {#if id === 'A'}
    <image href={plates + 'Shutters.webp'} width="720" height="360" />
    {#if !poster}
      <path
        d="M151 186l1 7 6 1-6 2-1 6-1-6-6-1 6-2Z"
        fill="#fff5c3"
        opacity={index === 0 ? Math.pow(prepared?.progress ?? progress, 5) : index === 1 ? Math.max(0, 1 - t * 9) : 0}
      />
    {/if}
  {:else if id === 'K' || id === 'P'}
    <image href={plates + 'Coast.svg'} width="720" height="360" />
  {:else if id === 'B'}
    <image href={plates + 'Arch.webp'} width="720" height="360" />
  {:else if id === 'C'}
    {#if dry && (poster || index !== 2)}
      <image href={plates + 'Glass.webp'} width="720" height="360" />
    {:else}
      <image href={plates + 'Skyline.webp'} width="720" height="655" />
    {/if}
  {:else if id === 'D'}
    <image href={plates + 'Tower.webp'} width="720" height="360" />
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
