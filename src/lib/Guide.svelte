<script lang="ts">
  import { type BriefLanguage, comparisonBreakdown, walkText, compareSourceLang } from './compare-language';
  import { fieldText, savedStamp } from './field-language';
  export let lang: BriefLanguage = 'en';
  $: tr = (value: string) => fieldText(lang,value);
  import { onMount, tick } from 'svelte';
  import { briefDate, defaultBriefText } from './brief-language';
  import type { Guide } from './saved';
  import { remaining } from './saved';
  import Airspace from './Airspace.svelte';
  import Daylight from './Daylight.svelte';
  import { currentLight, finishLight, lightLabels } from './daylight';
  import { itineraryClock, minute } from './local-time';
  import Walking from './Walking.svelte';
  import Film from './Film.svelte';
  export let g: Guide;
  export let saving: boolean,
    fieldView: boolean,
    autoplay: boolean,
    offline: boolean,
    cached: boolean;
  export let update: (v: Guide) => void, save: () => void, choose: () => void, editDeparture: () => void;
  let previous: number | undefined;
  $: r = g.result;
  $: b = g.brief;
  $: budget = remaining(g);
  $: shot = r.shots[previous ?? g.next];
  let wall = Date.now();
  // Refresh at civil-minute boundaries and on return from a suspended tab.
  onMount(() => {
    let timer: ReturnType<typeof setTimeout>;
    function refresh() {
      clearTimeout(timer);
      wall = Date.now();
      timer = setTimeout(refresh, minute - wall % minute);
    }
    refresh();
    document.addEventListener('visibilitychange', refresh);
    return () => { clearTimeout(timer); document.removeEventListener('visibilitychange', refresh); };
  });
  const missedDeparture = (at: number) => Boolean(g.result.window && !g.started && at >= g.result.window.start + minute);
  function rehearsalAt(at: number) {
    return Boolean(g.result.walk && (g.savedAt || offline || !g.result.window ||
      at >= g.result.window.deadline || missedDeparture(at) || g.startedAsRehearsal));
  }
  $: ended = Boolean(r.window && wall >= r.window.deadline);
  $: late = Boolean(r.window && !g.started && wall >= r.window.start + minute);
  $: rehearsal = Boolean(r.walk && (g.savedAt || offline || !r.window || ended || late || g.startedAsRehearsal));
  let stepHeading: HTMLHeadingElement;
  let announceShot = false;
  $: ordinal = (previous ?? g.next) + 1;
  $: progress = announceShot && shot
    ? lang==='pl' ? `Ujęcie ${ordinal} z ${r.shots.length}: ${tr(shot.title)}.`
      : `Showing shot ${ordinal} of ${r.shots.length}: ${shot.title}.`
    : '';
  async function changeStep(change: () => void) {
    const control = document.activeElement;
    change();
    await tick();
    if (!stepHeading?.isConnected) return;
    if (control && !control.isConnected && document.activeElement === document.body) {
      // The action disappeared. Read its new heading once, then Tab from there.
      announceShot = false;
      stepHeading.focus();
    } else if (shot && !g.finished) {
      // Next/Skip may survive the update. Keep focus and announce only the new shot.
      announceShot = true;
    }
  }
  function startGuide() {
    // A click can be delivered before the wall-clock timer or visibility event.
    // Do not convert a click on "Start outing" into an implicit rehearsal.
    const before = rehearsal;
    const at = Date.now();
    const mustRehearse = rehearsalAt(at);
    wall = at;
    if (mustRehearse && !before) return;
    changeStep(() => update({ ...g, started: true, startedAsRehearsal: mustRehearse }));
  }
  $: now = (r.window?.start ?? 0) + budget.elapsed * minute;
  $: nextLight = (() => {
    if (!r.daylight || !budget.stop || !budget.left || budget.cut) return;
    const arrive = now + budget.currentWalk * minute;
    const filmFrom = arrive + budget.setup * minute;
    const dwell = Math.min(budget.stopDwell, budget.available);
    return dwell > 0 ? currentLight(r.daylight, { number: budget.stop, arrive, filmFrom, filmUntil: filmFrom + dwell * minute }) : undefined;
  })();
  $: finish = r.window && g.started && !g.finished && budget.stop && budget.left && !budget.cut
    ? now + (budget.walking + budget.setup + Math.min(budget.available, budget.filming) + r.back) * minute
    : undefined;
  $: endingLight = finish && r.daylight ? finishLight(r.daylight, finish) : undefined;
  let sampleOpen = autoplay;
  function advance(skip = false) {
    if (!shot) return;
    let next = g.next + 1;
    while (skip && r.shots[next]?.stop === shot.stop) next++;
    changeStep(() => update({
      ...g,
      next,
      nextAt: g.elapsed,
      skipped: skip ? [...g.skipped, shot.stop] : g.skipped,
    }));
  }
</script>

<div class="eyebrow">{tr(fieldView ? 'Field guide' : 'Shot list')} · {tr(r.status)} · {r.id}</div>
<h1>{tr(g.idea.title)}</h1>
<p><strong>{b.place}</strong> · {lang==='pl'?briefDate(b.date,lang):b.date} · {b.start}–{b.end} Europe/Warsaw</p>
<p>
  {defaultBriefText(b.mood,lang,b.manual?.includes('mood'))} · {defaultBriefText(b.subject,lang,b.manual?.includes('subject'))} · {tr(b.equipment)} ·
  {lang==='pl' ? `${b.walk} min od startu · ${r.total} min ${b.returnTrip?'z powrotem':'bez powrotu'} · film ${b.target} s` : `${b.walk} min from start · ${r.total} min ${b.returnTrip?'including return':'one-way'} · ${b.target} sec film`}
</p>
{#if g.savedAt}<p>
    {tr('Saved snapshot')} · {savedStamp(g.savedAt,lang)} · {tr('Recheck before reuse.')}
  </p>{/if}
{#if r.walk}
  <Daylight evidence={r.daylight} returns={b.returnTrip} saved={Boolean(g.savedAt)} {ended} fallback={g.idea.condition} {lang} />
  {#if late}<p>{lang==='pl'?'Planowana godzina wyjścia minęła. To czas próby, a nie czas pozostały na rzeczywiste wyjście. Wybierz nową godzinę i ponownie sprawdź dostęp.':'The planned departure minute has passed. These are rehearsal minutes, not time left for a live outing. Choose a new start and get a fresh access report.'}</p>
    <button class="link" on:click={editDeparture}>{lang==='pl'?'Zmień godzinę wyjścia i sprawdź ponownie':'Edit departure and recheck'}</button>
  {/if}
  {#if rehearsal}<p>{lang==='pl'?'Nieaktualne. Sprawdź dostęp i warunki ponownie. Wcześniejszy zapis służy wyłącznie do próby, nie potwierdza bieżących warunków.':'Stale · Recheck access and conditions. The scout report is not a live check; use this snapshot to rehearse, not to verify conditions.'}</p>{/if}
{:else}
  <p>
    {lang==='pl'?'Symulacja światła i pogody: 19 grudnia 2026 r., 07:55.':'Simulated light and weather · 19 Dec 2026, 07:55.'} {offline || g.savedAt
      ? (lang==='pl'?'Nieaktualne. Sprawdź dostęp i warunki.':'Stale · Recheck access and conditions.')
      : (lang==='pl'?'Niepotwierdzone lokalizacje.':'Unverified locations.')}
  </p>
{/if}
{#if b.aerial}
  <section>
    <strong>{tr('Creative only')} · {tr(b.model)} · {lang==='pl'?`liczba akumulatorów: ${b.packs}`:`${b.packs} pack(s)`}</strong>
    <p><strong>{lang==='pl'?'Brak instrukcji lotu':'Aerial instructions unavailable'}</strong></p>
    <p>{lang==='pl'?'Wciąż trzeba sprawdzić oficjalne ograniczenia. Ten fikcyjny scenorys pokazuje montaż, nie sposób wykonania lotu.':'Official review unresolved. This fictional storyboard shows an edit, not a way to fly it.'}</p>
    <Airspace brief={b} {lang} saved={Boolean(g.savedAt)} interval={b.start + '–' + b.end + ' outing'} />
  </section>
{/if}
{#if fieldView}
  <section class="clock">
    <span class="sr-only" role="status" aria-label={tr('Shot progress')}>{progress}</span>
    <strong
      >{tr(r.window ? (rehearsal ? 'Rehearsal clock' : 'Outing clock (manual)') : 'Demo clock')} · {r.window
        ? itineraryClock(now)
        : '08:' + String(budget.deadline - budget.left - 480).padStart(2, '0')} · {lang==='pl'?`Pozostało ${budget.left} min`:`${budget.left} min left`}</strong
    >
    {#if r.window}
      <p>{lang==='pl'?'Najpóźniej do':'Deadline'} {itineraryClock(r.window.deadline)} {lang==='pl'?'czasu warszawskiego.':'Warsaw time.'}</p>
      {#if nextLight}<p>
        {lang==='pl'?'Następny punkt':'Next stop'} {nextLight.number} · {lang==='pl'?'Przewidywane zdjęcia':'Estimated filming'} {itineraryClock(nextLight.filmFrom)}–{itineraryClock(nextLight.filmUntil)} · {tr(lightLabels[nextLight.light])}.
        {#if nextLight.nearBoundary} {tr('Stay flexible at the light transition.')}{/if}
      </p>{/if}
      {#if finish}<p>
        {lang==='pl' ? (r.back?'Nowy czas powrotu':'Nowy czas zakończenia') : 'Revised '+(r.back?'return':'finish')} {itineraryClock(finish)} ·
        {tr('Contingency through')} {itineraryClock(finish + r.contingency * minute)}.
        {#if endingLight && endingLight !== 'daylight'} {tr(lightLabels[endingLight])} {lang==='pl'?'przy zakończeniu.':'at the finish.'}{/if}
      </p>{/if}
    {:else if r.walk}
      <p>{lang==='pl' ? 'Pierwotna godzina zakończenia próby' : 'Original replay deadline'} 08:{String(budget.deadline - 480).padStart(2, '0')} {lang==='pl'?'czasu lokalnego. Brak zapisanego szacunku światła.':'local. No saved daylight estimate.'}</p>
    {:else}
      <p>
        {tr('Deadline')} 08:{String(budget.deadline - 480).padStart(2, '0')} {lang==='pl'?'czasu lokalnego · Najlepsze światło':'local · Best light'} 08:{String(
          r.first,
        ).padStart(2, '0')}–08:{String(r.first + 5).padStart(2, '0')}
      </p>
    {/if}
    {#if !g.started}
      <button class="primary" on:click={startGuide}>{tr(rehearsal ? 'Start rehearsal' : 'Start outing')}</button>
    {:else if g.finished || !shot}
      <h2 tabindex="-1" bind:this={stepHeading}>{tr(g.finished ? 'Finished early' : 'Shot list complete')}</h2>
      <p>
        {r.back
          ? (lang==='pl'?`Zostaw ${r.back} min na powrót.`:`Allow ${r.back} min to return.`)
          : (lang==='pl'?'Koniec: ':'Finish at ') + (r.walk?.end ? walkText(lang,r.walk.end) : tr('the last stop')) + '.'}
      </p>
    {:else}
      <div class="actions">
        {#each [1, 5] as n}<button
            disabled={budget.left === 0}
            on:click={() => update({ ...g, elapsed: g.elapsed + Math.min(n, budget.left) })}
            >{lang==='pl'?`Przesuń zegar o ${n} min`:`Advance ${n} min`}</button
          >{/each}
      </div>
      <p>
        {lang === 'pl'
          ? `Pozostało: ${budget.walking} min przejść + ${budget.setup} min przygotowań + ${Math.min(budget.available,budget.filming)} min zdjęć + ${budget.reserve} min chronionego czasu na ${r.back?'powrót i zapas':budget.wrap?'zakończenie i zapas':'zapas'}.`
          : `Remaining · ${budget.walking} min walking + ${budget.setup} setup + ${Math.min(budget.available,budget.filming)} filming + ${budget.reserve} protected for ${r.back?'return and contingency':budget.wrap?'wrap and contingency':'contingency'}.`}
      </p>
      {#if budget.shortfall && !budget.cut}<p>
          {lang==='pl'?`Skróć czas na powtórki o ${budget.shortfall} min, by zachować ${r.back?'czas na powrót':'pozostały zapas'}.`:`Trim retakes by ${budget.shortfall} min to protect the ${r.back?'return':'remaining buffer'}.`}
        </p>{/if}
      {#if budget.cut}<p role="alert">
          <strong
            >{tr('Finish early.')} {tr(r.back?'Prioritise return.':'Keep the remaining buffer.')}</strong
          >
          {lang==='pl'?'Ujęcia, na które może zabraknąć czasu':'Shots at risk'} · {budget.lost.join(', ')}. {#if r.back}{lang==='pl'?'Czas na powrót:':'Return allowance'} {r.back} min.{/if}
        </p>{/if}
      <h2 tabindex="-1" bind:this={stepHeading}>{lang==='pl'?'Punkt':'Stop'} {shot.stop} · {lang==='pl'?'Ujęcie':'Shot'} {ordinal} · {tr(shot.title)}</h2>
      <p lang={compareSourceLang(lang,shot.cue)}>{tr(shot.cue)}</p>
      <p>{lang==='pl'?`Nagraj ${shot.take} s.`:`Record ${shot.take} sec.`} <span lang={compareSourceLang(lang,shot.fallback)}>{tr(shot.fallback)}</span></p>
      <div class="actions">
        {#if (previous ?? g.next) > 0}<button on:click={() => changeStep(() => (previous = (previous ?? g.next) - 1))}
            >{tr('Back')}</button
          >{/if}
        {#if previous != null}<button on:click={() => changeStep(() => (previous = undefined))}
            >{tr('Return to current shot')}</button
          >
        {:else}
          <button disabled={budget.cut} class="primary" on:click={() => advance()}>{tr('Next shot')}</button
          >
          <button on:click={() => advance(true)}>{tr('Skip stop')}</button>
        {/if}
        <button on:click={() => changeStep(() => update({ ...g, finished: true }))}>{tr('Finish early')}</button>
      </div>
    {/if}
    {#if g.skipped.length}<p>{lang==='pl'?'Pominięte punkty':'Skipped stops'} · {g.skipped.join(', ')}</p>{/if}
  </section>
{/if}
{#if !b.aerial}<h2>{lang==='pl'?'Plan przejścia':'Walking plan'}</h2>
{#if r.walk}<Walking walk={r.walk} date={b.date} {lang} />{/if}
<p>{lang==='pl'?'Od:':'From'} {b.place} · {comparisonBreakdown(lang,r.breakdown)} min.</p>
{#each r.approaches as minutes, i}
  <p>
    <strong>{lang==='pl'?'Punkt':'Stop'} {i + 1} · {tr(r.shots.find((s) => s.stop === i + 1)?.title ?? '')}</strong> · {minutes} {lang==='pl'?'min od startu.':'min from start.'} {i ? (lang==='pl'?`Przejście z punktu 1: ${r.transfer} min.`:`Walk ${r.transfer} min from stop 1.`) : ''}
    {tr(r.shots.find((s) => s.stop === i + 1)?.cue ?? '')}
  </p>
{/each}
<p>
  {r.back
    ? (lang==='pl'?'Wróć do startu trasą powrotną · ':'Follow the return leg to the start · ') + r.back + ' min.'
    : b.returnTrip
      ? lang==='pl'?'Zakończ w punkcie startowym.':'Finish at the start.'
      : (lang==='pl'?'Zakończ w punkcie ':'Finish at stop ') + r.approaches.length + '.'}
</p>
{/if}
{#if !g.savedAt && (fieldView || b.aerial)}
  <p>
    <small
      >{tr('Saving keeps the brief, notes and progress in this browser. Anyone using this profile can reopen them, even offline.')}</small
    >
  </p>
{/if}
<div class="actions">
  {#if !fieldView}<button class="primary" disabled={b.aerial || r.status !== 'Eligible'} on:click={choose}
      >{tr('Choose this plan')}</button
    >{/if}
  {#if fieldView || b.aerial}<button aria-disabled={saving || Boolean(g.savedAt)}
      tabindex={g.savedAt ? -1 : undefined} on:click={() => !saving && !g.savedAt && save()}
      >{tr(g.savedAt ? 'Saved on this device' : saving ? 'Saving…' : b.aerial ? 'Save as a study' : 'Save on this device')}</button
    >{/if}
  {#if !b.aerial}<button on:click={() => window.print()}>{tr('Print guide')}</button>{/if}
</div>
<div role="status" aria-label={tr('Save status')}>
  {#if g.savedAt}<p>
      {tr(cached ? 'Offline guide and illustrations cached.' : 'Offline cache unconfirmed.')} {tr('Browser storage may be cleared. Keep a print copy.')}
    </p>{/if}
</div>
{#if fieldView}<button class="link" on:click={() => (sampleOpen = !sampleOpen)}
    >{sampleOpen ? tr('Hide sample') : tr('Review sample and shots')}</button
  >{/if}
<div class:fold={fieldView && !sampleOpen}>
  {#if !fieldView || sampleOpen}
    <Film
      {lang}
      equipment={b.equipment}
      shots={r.shots}
      id={r.id}
      clips={r.clips}
      {autoplay}
      available={r.sample}
      assisted={r.assisted}
      quiet={r.quiet}
      dry={b.demo === 'dry'}
      ground={!b.aerial}
    />
  {:else}
    {#each r.shots as s, i}<h3>{i + 1} · {tr(s.title)} · {lang==='pl'?'Punkt':'Stop'} {s.stop}</h3>
      <p>{lang==='pl'?'Montaż':'Edit'} {s.start}–{s.end} {lang==='pl'?'s · Nagraj':'s · Record'} {s.take} s. <span lang={compareSourceLang(lang,s.cue)}>{tr(s.cue)}</span> <span lang={compareSourceLang(lang,s.fallback)}>{tr(s.fallback)}</span></p>{/each}
  {/if}
</div>

<style>
  section {
    padding: 16px;
    border: 1px solid var(--blue);
    border-radius: 16px;
    background: white;
    margin: 20px 0;
  }
  h2 {
    margin-top: 18px;
  }
  button[aria-disabled='true'] { opacity: .55; cursor: not-allowed; }
  .sr-only { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
  @media screen {
    .fold {
      display: none;
    }
  }
</style>
