<script lang="ts">
  import { onDestroy } from 'svelte';
  import type { Prepared } from './creative';
  import { words,type WorldLanguage,type CopyKey } from './language';
  export let lang:WorldLanguage='en';
  $: t=(key:CopyKey,values:Record<string,string|number>={})=>words(lang,key,values);
  const notes={Close:'closeNote',Medium:'mediumNote',Wide:'wideNote'} as const;
  export let prepared: Prepared;
  export let mayPlay: () => boolean;
  export let claimPreview: (stop:()=>void) => void;
  export let releasePreview: (stop:()=>void) => void;
  let seconds=0, playing=false, raf=0, generation=0;
  $: beat=prepared.timeline[Math.min(Math.floor(seconds/5),prepared.timeline.length-1)];
  $: scale=beat.frame==='Close'?1.9:beat.frame==='Medium'?1.25:.72;
  function pause(){generation++;playing=false;if(raf)cancelAnimationFrame(raf);raf=0;releasePreview(pause);}
  function play(){
    if(!mayPlay())return;
    if(playing){pause();return;}
    claimPreview(pause);
    if(seconds>=15)seconds=0;
    const tickGeneration=++generation, start=performance.now(), offsetTicks=Math.round(seconds*10);playing=true;
    const frame=(now:number)=>{
      if(tickGeneration!==generation)return;
      // The first browser frame's timestamp can precede the click handler's performance.now().
      const elapsedTicks=Math.max(0,Math.floor((now-start)/100));
      seconds=Math.min(15,Math.max(seconds,(offsetTicks+elapsedTicks)/10));
      if(seconds>=15)pause();else raf=requestAnimationFrame(frame);
    };
    raf=requestAnimationFrame(frame);
  }
  function seek(t:number){if(!mayPlay())return;pause();seconds=t;}
  onDestroy(pause);
</script>
<article data-prepared-treatment={prepared.id} aria-labelledby={'treatment-'+prepared.id}>
  <h2 id={'treatment-'+prepared.id}>{t(prepared.id)}</h2><p>{t(prepared.id==='W1'?'W1desc':'W2desc')} <b>{t(prepared.subject)}.</b></p>
  <div class="scheme">
    <svg viewBox="0 0 640 360" aria-hidden="true">
      <defs><pattern id={'grid-'+prepared.id} width="32" height="32" patternUnits="userSpaceOnUse"><path d="M32 0H0V32" fill="none" stroke="#64788f" stroke-opacity=".35" /></pattern></defs>
      <rect width="640" height="360" fill="#192943"/>
      <rect width="640" height="360" fill={'url(#grid-'+prepared.id+')'}/>
      <g transform={'translate(320 180) scale('+scale+')'}>
        <path d="M-166 87Q-34 25 142 44L169 92Z" fill="#507488" opacity=".8"/>
        <path d="M-88 38L-34-72 70-89 118 24 49 75Z" fill="#dcb26e"/>
        <path d="M-34-72L70-89 22 17-88 38Z" fill="#f3d9a1"/>
        <path d="M70-89L118 24 49 75 22 17Z" fill="#b77c47"/>
      </g>
      <path d="M30 54V28H58M582 28H610V54M30 306V332H58M582 332H610V306" fill="none" stroke="#e8e1ce" stroke-width="2"/>
      <text x="44" y="316" fill="#e8e1ce" font-family="monospace" font-size="15">{t('scheme')} / {t(beat.frame).toLocaleUpperCase(lang)}</text>
    </svg>
  </div>
  <p class="controls"><button type="button" on:click={play} aria-label={t(playing?'pause':'play')+' · '+t(prepared.id)}>{t(playing?'pause':'play')}</button><span>0:{Math.floor(seconds).toString().padStart(2,'0')} / 0:15</span></p>
  <ol>{#each prepared.timeline as shot}
    <li><button type="button" aria-label={t('jump',{frame:t(shot.frame)})+' · '+t(prepared.id)} on:click={()=>seek(shot.start)}>{shot.start}–{shot.end}s · {t(shot.frame)}</button> <small>{t(notes[shot.frame])}</small></li>
  {/each}</ol>
</article>

<style>
  article{border:1px solid #cbc4b4;padding:16px;background:#fffdf7;min-width:0}
  h2{margin:.05em 0;letter-spacing:-.03em}p{margin:.5em 0}.scheme svg{width:100%;height:auto;display:block}
  button{font:inherit;min-height:44px;background:white;color:#1c4097;border:1px solid #8997aa;border-radius:6px;padding:8px 10px;cursor:pointer}
  .controls{display:flex;align-items:center;gap:10px;flex-wrap:wrap}.controls span{font: .85rem monospace}
  ol{padding-left:1.55em;margin-bottom:0}li{margin:8px 0}li small{display:block;color:#465773;margin-top:3px}
</style>
