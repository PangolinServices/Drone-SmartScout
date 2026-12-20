<script lang="ts">
  import { tick } from 'svelte';
  import { recogniseGroundBrief, type GroundFields } from './ground-brief';
  import {
    type Brief,
    aircraft,
    example,
    builtInBriefLanguage,
    field,
    initialBrief,
    needsFixtureReview,
    reconcile,
    resolvePlace,
    square, coast, isMapped,
  } from './brief';

  import { outingWindow } from './local-time';
  import { briefDate, briefWords, defaultBriefText, polishExample, type BriefCopy, type BriefLanguage } from './brief-language';
  export let lang: BriefLanguage = 'en';
  export let ready = false;
  $: t = (key: BriefCopy, values: Record<string, string|number> = {}) => briefWords(lang, key, values);
  export let brief: Brief;
  export let openTime = false;
  export let find: () => void;
  let form = false;
  let review = false;
  let conflicts: Partial<Brief> = {};
  let notice: BriefCopy | '' = '';
  let locationNote: BriefCopy | '' = '';
  let proposal: GroundFields|undefined, reviewedPrompt: string|undefined;
  let proposalHeading: HTMLHeadingElement, findButton: HTMLButtonElement;
  $: proposedFields = Object.keys(proposal ?? {}) as (keyof GroundFields)[];
  const groundLabels: Record<keyof GroundFields, BriefCopy> = {
    place:'start', walk:'walkLimit', total:'availableTime', returnTrip:'includeReturn', mood:'mood', aerial:'proposalMode',
  };
  let editor: HTMLTextAreaElement;
  const icons = {
    text: 'M4 5h16M4 12h10M4 19h14',
    preferences:
      'M3 7h3m5 0h10M3 17h10m5 0h3M11 7a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0M18 17a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0',
    place: 'M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0M15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
    date: 'M5 5h14q2 0 2 2v12q0 2-2 2H5q-2 0-2-2V7q0-2 2-2M3 10h18M8 3v4m8-4v4M8 14h1m4 0h1m-6 3h1m4 0h1',
    walk: 'M16 4a2 2 0 1 1-4 0 2 2 0 1 1 4 0M4 13l3-4 5-1 4 4h4M12 8l-2 6 5 3 1 5M10 14l-2 5-4 3',
    time: 'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 6v6l4 2',
    gem: 'M6 4h12l4 6-10 12L2 10zM2 10h20M10 4l-3 6 5 12 5-12-3-6',
    arrow: 'M2 12h20m-8-8 8 8-8 8',
  };
  $: mini = brief.model === 'Mini 3 Pro';
  $: suggestion = /mini 3 pro/i.test(brief.prompt) && !mini;
  $: date = briefDate(brief.date, lang);
  const fields: Partial<Record<keyof Brief, BriefCopy>> = {
    place:'start', date:'date', start:'startTime', end:'endTime', walk:'walkLimit',
    total:'availableTime', target:'filmLength', returnTrip:'includeReturn', hidden:'hidden', mood:'mood',
  };
  function valueShown(value: unknown, key: keyof Brief, locale: BriefLanguage) {
    if (locale === 'en') return String(value);
    if (typeof value === 'boolean') return briefWords(locale, value ? 'yes' : 'no');
    if (typeof value === 'number') return new Intl.NumberFormat('pl-PL').format(value);
    if (key === 'date') return briefDate(String(value), locale);
    if (key === 'place' && value === field) return briefWords(locale, 'fieldDisplay');
    return String(value);
  }
  $: differences = Object.keys(conflicts) as (keyof Brief)[];
  const mark = (key: keyof Brief) => {
    brief.manual = [...new Set([...(brief.manual ?? []), key])];
  };
  function editCreativeField(key: 'mood' | 'subject', value: string) {
    brief = { ...brief, [key]: value };
    mark(key);
  }
  function edit(prompt: string) {
    if (prompt === brief.prompt) return;
    review = false;
    proposal = reviewedPrompt = undefined;
    notice = '';
    if (needsFixtureReview(prompt)) {
      // Unrecognised wording is a note, not a way to silently change a field.
      brief = { ...brief, prompt };
      conflicts = {};
      return;
    }
    const next = reconcile(brief, prompt, conflicts);
    brief = next.brief;
    conflicts = next.conflicts;
    notice = '';
  }
  function reset() {
    proposal = reviewedPrompt = undefined;
    review = false;
    brief = initialBrief(brief.place === coast || brief.demo === 'coast' ? 'coast' : brief.demo === 'mapped' ? 'mapped' : 'krakow', lang);
    conflicts = {};
    locationNote = notice = '';
    editor.focus();
  }
  function toggleAerial(value: boolean) {
    proposal = reviewedPrompt = undefined;
    review = false;
    brief = { ...aircraft(brief, 'Generic'), aerial: value, flight: null };
    notice = value
      ? 'aerialGeneric'
      : 'groundCleared';
  }
  function profile(model: string) {
    brief = aircraft(brief, model);
    notice = 'profileChanged';
  }
  function locate() {
    const fail = () =>
      (locationNote = 'locationUnavailable');
    if (!navigator.geolocation) return fail();
    locationNote = 'locating';
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        // Only offer the demo anchor. Never retain device coordinates.
        const close =
          Math.abs(coords.latitude - 50.06) < 0.1 && Math.abs(coords.longitude - 19.94) < 0.15;
        locationNote = close
          ? 'nearKrakow'
          : Math.abs(coords.latitude - 54.3866) < 0.02 && Math.abs(coords.longitude - 19.4452) < 0.03
            ? 'nearCoast'
          : 'noNearby';
      },
      fail,
      { timeout: 8000 },
    );
  }
  async function reviewGround(apply: boolean) {
    if (!proposal || editor.value !== brief.prompt) return;
    if (apply) {
      // Match the existing explicit Ground shots control when switching away
      // from an aircraft profile. Keep existing prohibitions and private notes.
      const source = brief.aerial && proposal.aerial === false
        ? { ...aircraft(brief,'Generic'), flight:null }
        : brief;
      brief = { ...source, ...proposal };
      // An explicitly accepted mood is a catalogue value, not the user's old custom wording.
      if (proposal.mood && brief.manual?.includes('mood')) brief.manual = brief.manual.filter(key=>key!=='mood');
    }
    reviewedPrompt = brief.prompt;
    proposal = undefined;
    await tick();
    findButton?.focus();
  }
  async function submit(useSample = false) {
    if (editor.value !== brief.prompt) {
      edit(editor.value);
      if (Object.keys(conflicts).length) return;
    }
    if (proposal) return;
    const newText = needsFixtureReview(brief.prompt) && reviewedPrompt !== brief.prompt;
    const parsed = newText ? recogniseGroundBrief(brief.prompt) : undefined;
    if (parsed && (!brief.aerial || parsed.aerial === false)) {
      proposal = parsed;
      notice = '';
      await tick();
      proposalHeading?.focus();
      return;
    }
    brief.place = resolvePlace(brief.place);
    if (differences.length) {
      notice = 'resolveChanges';
      return;
    }
    if (![square, field, coast].includes(brief.place)) {
      notice =
        'supportedStart';
      return;
    }
    if (isMapped(brief) && ![coast, square].includes(brief.place)) {
      notice = 'mappedField';
      return;
    }
    if (isMapped(brief) && !outingWindow(brief)) {
      notice = 'warsawWindow';
      return;
    }
    if (!isMapped(brief) && brief.date !== '2026-12-19') {
      notice =
        'simulatedDate';
      return;
    }
    if (brief.start >= brief.end) {
      notice = 'endAfterStart';
      return;
    }
    if (brief.aerial && brief.place !== field) {
      notice =
        'aerialStart';
      return;
    }
    if (![15, 30].includes(brief.target)) {
      notice =
        'durationSupport';
      return;
    }
    if (brief.place === field && brief.target !== 15) {
      notice = 'sailLength';
      return;
    }
    if (!useSample && newText) {
      notice = '';
      review = true;
      return;
    }
    find();
  }
</script>

{#snippet icon(name: keyof typeof icons)}
  <svg aria-hidden="true" viewBox="0 0 24 24"><path d={icons[name]} /></svg>
{/snippet}

<form on:submit|preventDefault={(e) => {if(ready)submit(e.submitter?.getAttribute('value') === 'sample');}}>
  <fieldset class="brief-fields" disabled={!ready}>
  {#if brief.place === coast}
    <p><strong>{t('coastTitle')}</strong><br />{t('coastIntro')}</p>
  {:else if isMapped(brief) && brief.place === square}
    <p>
      <strong>{t('krakowTitle')}</strong><br />{t('krakowIntro')}
    </p>
  {/if}
  <h1>{t('heading')}<span>?</span></h1>
  <div class="modes">
    <button type="button" aria-pressed={!form} on:click={() => (form = false)}
      >{@render icon('text')} {t('describe')}</button
    >
    <button type="button" aria-pressed={form} on:click={() => (form = true)}
      >{@render icon('preferences')} {t('preferences')}</button
    >
  </div>
  <div class="prompt">
    <label for="prompt">{t('brief')}</label>
    <button class="link" type="button" on:click={reset}>{t('tryExample')}</button>
  </div>
  <textarea
    id="prompt"
    bind:this={editor}
    rows={form ? 2 : 5}
    lang={builtInBriefLanguage(brief.prompt) ?? lang}
    placeholder={lang==='pl' ? polishExample : example}
    value={brief.prompt}
    on:change={(e) => edit(e.currentTarget.value)}
  ></textarea>
  <details>
    <summary>{t('promptHelp')}</summary>
    <p>{t('promptScope')}</p>
    <p><code>{t('promptExample')}</code></p>
  </details>
  {#if proposal}
    <section class="review" aria-labelledby="ground-proposal-heading">
      <h2 tabindex="-1" id="ground-proposal-heading" bind:this={proposalHeading}>{t('proposalTitle')}</h2>
      <p>{t('proposalInfo')}</p>
      {#each proposedFields as key}
        {@const value = key==='aerial' ? t('proposalGround')
          : key==='mood' ? defaultBriefText(String(proposal[key]),lang)
          : key==='returnTrip' ? t(proposal.returnTrip?'yes':'no')
          : valueShown(proposal[key],key,lang)}
        {@const current = key==='aerial' ? t(brief.aerial?'proposalAerial':'proposalGround')
          : key==='mood' ? defaultBriefText(brief.mood,lang,brief.manual?.includes('mood'))
          : typeof brief[key]==='boolean' ? t(brief[key]?'yes':'no') : valueShown(brief[key],key,lang)}
        <p>{brief[key]===proposal[key]
          ? t('proposalField',{field:t(groundLabels[key]),value})
          : t('changes',{field:t(groundLabels[key]),before:current,after:value})}</p>
      {/each}
      <button type="button" on:click={()=>reviewGround(true)}>{t('useGroundFields')}</button>
      <button type="button" on:click={()=>reviewGround(false)}>{t('keepGroundFields')}</button>
    </section>
  {/if}
  {#if differences.length}
    <div class="review" role="status">
      <strong>{t('confirmChanges')}</strong>
      {#each differences as key}
        <p>{t('changes',{field:lang==='pl' && fields[key] ? t(fields[key]!) : key, before:valueShown(brief[key],key,lang), after:key==='mood' ? defaultBriefText(String(conflicts[key]),lang) : valueShown(conflicts[key],key,lang)})}</p>
      {/each}
      <button
        type="button"
        on:click={() => {
          conflicts = {};
          notice = '';
        }}>{t('keepCurrent')}</button
      >
      <button
        type="button"
        on:click={() => {
          brief = { ...brief, ...conflicts };
          conflicts = {};
          notice = '';
        }}>{t('useProposed')}</button
      >
    </div>
  {/if}
  {#if form}
    <div class="fields">
      <label>{t('mood')}<input value={defaultBriefText(brief.mood,lang,brief.manual?.includes('mood'))}
        on:input={(e)=>editCreativeField('mood',e.currentTarget.value)} /></label>
      <label>{t('subject')}<input value={defaultBriefText(brief.subject,lang,brief.manual?.includes('subject'))}
        on:input={(e)=>editCreativeField('subject',e.currentTarget.value)} /></label>
      <label
        >{t('equipment')}<select bind:value={brief.equipment}>
          <option value="Phone or camera">{t('phoneOrCamera')}</option><option value="Phone">{t('phone')}</option><option value="Camera">{t('camera')}</option>
        </select></label
      >
    </div>
  {/if}
  <details open={form}>
    <summary>{@render icon('place')}<strong>{brief.place === field ? t('fieldDisplay') : brief.place || t('chooseStart')}</strong></summary>
    <div class="fields">
      <label
        >{t('start')}
        <input
          type="search"
          list="places"
          bind:value={brief.place}
          on:change={(e) => {
            brief.place = resolvePlace(e.currentTarget.value);
            mark('place');
          }}
          required
        />
      </label>
      <datalist id="places"
        ><option value={square}></option><option value={field} label={t('fieldDisplay')}></option><option value={coast}></option></datalist
      >
      <div class="choices">
        {#each [square, coast, field] as place}
          <button
            type="button"
            class="link"
            on:click={() => {
              brief.place = place;
              mark('place');
            }}>{place===field?t('fieldDisplay'):place}</button
          >
        {/each}
      </div>
      <button type="button" on:click={locate}>{t('deviceLocation')}</button>
      <small role="status"
        >{locationNote ? t(locationNote) :
          t('devicePrivacy')}</small
      >
    </div>
  </details>
  <details open={form || openTime}>
    <summary
      >{@render icon('date')}
      <div><strong>{date} · {brief.start}–{brief.end}</strong> {t('local')}</div></summary
    >
    <div class="fields">
      <label
        >{t('date')}<input
          type="date"
          required
          bind:value={brief.date}
          on:change={() => mark('date')}
        /></label
      >
      <div class="pair">
        <label
          >{t('startTime')}<input id="outing-start"
            type="time"
            required
            bind:value={brief.start}
            on:change={() => mark('start')}
          /></label
        >
        <label
          >{t('endTime')}<input
            type="time"
            required
            bind:value={brief.end}
            on:change={() => mark('end')}
          /></label
        >
      </div>
      <small>{isMapped(brief)
        ? t('mappedTime')
        : t('fixtureTime')}</small>
    </div>
  </details>
  <details open={form}>
    <summary
      >{@render icon('walk')}
      <div><strong>{t('within',{n:brief.walk??'…'})}</strong> {t('fromStart')}</div></summary
    >
    <div class="fields">
      <label
        >{t('walkLimit')}<input
          type="number"
          min="0"
          required
          bind:value={brief.walk}
          on:change={() => mark('walk')}
        /></label
      >
      <small>{t('walkHelp')}</small>
    </div>
  </details>
  <details open={form}>
    <summary
      >{@render icon('time')}
      <div>
        <strong>{t('totalTime',{n:brief.total??'…'})}</strong>
        {brief.returnTrip ? t('inclReturn') : t('oneWay')}{brief.target !== 15
          ? t('targetSuffix',{n:brief.target})
          : ''}
      </div></summary
    >
    <div class="fields">
      <label
        >{t('availableTime')}<input
          type="number"
          min="1"
          required
          bind:value={brief.total}
          on:change={() => mark('total')}
        /></label
      >
      <label class="check"
        ><input
          type="checkbox"
          bind:checked={brief.returnTrip}
          on:change={() => mark('returnTrip')}
        />{t('includeReturn')}</label
      >
      {#if !brief.returnTrip}<small>{t('lastStop')}</small>{/if}
      <label
        >{t('filmLength')}<input
          type="number"
          required
          min="1"
          bind:value={brief.target}
          on:change={() => mark('target')}
        /></label
      >
      <small>{t('exampleLength')}</small>
    </div>
  </details>
  <label class="gem">
    {@render icon('gem')}
    <div><strong>{t('hidden')}</strong><small>{t('hiddenHelp')}</small></div>
    <input
      type="checkbox"
      role="switch"
      aria-label={t('hidden')}
      bind:checked={brief.hidden}
      on:change={() => mark('hidden')}
    />
  </label>
  <label class="check"
    ><input
      type="checkbox"
      checked={brief.aerial}
      on:change={(e) => toggleAerial(e.currentTarget.checked)}
    />{t('aerial')}</label
  >
  {#if suggestion}
    <button
      class="link"
      type="button"
      on:click={() => {
        brief.aerial = true;
        profile('Mini 3 Pro');
      }}>{t('useMini')}</button
    >
  {/if}
  {#if brief.aerial}
    <div class="fields aircraft">
      {#if brief.place !== field}
        <p>{t('aerialFictionOnly')}</p>
        <button
          type="button"
          on:click={() => {
            brief.place = field;
            mark('place');
          }}>{t('useField')}</button
        >
      {/if}
      <label
        >{t('drone')}
        <select value={brief.model} on:change={(e) => profile(e.currentTarget.value)}>
          <option value="Generic">{t('generic')}</option><option value="Mini 3 Pro">DJI Mini 3 Pro</option>
        </select>
      </label>
      {#if !mini}
        <label
          >{t('otherModel')}<input
            bind:value={brief.otherModel}
            on:change={() => {
              brief.endurance = null;
            }}
          /></label
        >
        <small
          >{t('genericInfo')}</small
        >
      {/if}
      <label
        >{t('shotStyle')}
        <select bind:value={brief.assisted}>
          <option value={false}>{t('manual')}</option>
          <option value={true} disabled={!mini || (!brief.circle && !brief.dronie)}
            >{t('assisted')}</option
          >
        </select>
      </label>
      {#if mini}
        <small>{t('pilotControls')}</small>
        <details>
          <summary>{t('simulatedFeatures')}</summary>
          <p>
            {t('miniProfile')}
          </p>
          <label class="check"
            ><input
              type="checkbox"
              bind:checked={brief.dronie}
              on:change={(e) => {
                if (!e.currentTarget.checked && !brief.circle) brief.assisted = false;
              }}
            />{t('dronie')}</label
          >
          <label class="check"
            ><input
              type="checkbox"
              bind:checked={brief.circle}
              on:change={(e) => {
                if (!e.currentTarget.checked && !brief.dronie) brief.assisted = false;
              }}
            />{t('circle')}</label
          >
          <small
            >{t('otherModes')}</small
          >
          <a
            target="_blank"
            rel="noreferrer"
            href="https://dl.djicdn.com/downloads/DJI_Mini_3_Pro/UM/20240105/DJI_Mini_3_Pro_User_Manual_v1.6_EN.pdf#page=26"
            >{t('djiManual')}</a
          >
          <small>{t('profileDate')}</small>
        </details>
      {/if}
      <label
        >{t('batteryType')}
        <select
          bind:value={brief.packType}
          on:change={() => {
            brief.endurance = brief.reserve = brief.recovery = null;
            notice = 'batteryReset';
          }}
        >
          <option value="Unknown">{t('unknown')}</option><option value="Standard">{t('standard')}</option><option value="Other">{t('other')}</option>
        </select>
      </label>
      <label>{t('batteryCount')}<input type="number" required min="1" bind:value={brief.packs} /></label>
      <small
        >{t('oneBattery')}</small
      >
      <label
        >{t('batteryTime')}<input
          type="number"
          min="1"
          bind:value={brief.endurance}
        /></label
      >
      {#if brief.endurance == null}<small>{t('flightUnknown')}</small>{/if}
      <div class="pair">
        <label>{t('reserve')}<input type="number" min="0" bind:value={brief.reserve} /></label>
        <label>{t('recovery')}<input type="number" min="0" bind:value={brief.recovery} /></label>
      </div>
      <label
        >{t('intendedFlight')}<input
          type="number"
          min="1"
          bind:value={brief.flight}
        /></label
      >
    </div>
  {/if}
  <div aria-live="polite">
    {#if notice}<p class="review">{t(notice)}</p>{/if}
  </div>
  {#if proposal}
    <!-- Choices are at the proposal; do not make Enter submit it implicitly. -->
  {:else if review}
    <p class="review" role="status">
      {t('unsupportedPrompt',{place:brief.place===field?t('fieldDisplay'):brief.place,date,start:brief.start,end:brief.end})}
    </p>
    <button type="submit" value="sample" class="primary">{t('useDisplayed')}</button>
    <button
      type="button"
      class="link"
      on:click={() => {
        review = false;
        editor.focus();
      }}>{t('editWording')}</button
    >
  {:else}
    <button bind:this={findButton} type="submit" class="primary">{t('findShots')} {@render icon('arrow')}</button>
  {/if}
  <small class="note"
    >{t('sampleLimit')}</small
  >
  </fieldset>
</form>

<style>
  .brief-fields { border: 0; padding: 0; margin: 0; min-inline-size: 0; }
  form {
    font-size: 1rem;
    color: #14274a;
    min-width: 0;
  }
  h1 {
    margin: 0 0 0.58em;
    line-height: 1.04;
    letter-spacing: -0.043em;
    overflow-wrap: anywhere;
  }
  h1 span,
  svg {
    color: #164aca;
  }
  svg {
    width: 1.22rem;
    height: 1.22rem;
    fill: none;
    stroke: currentColor;
    stroke-width: 1.85;
    stroke-linecap: round;
    stroke-linejoin: round;
    flex: none;
  }
  .modes,
  .choices,
  .pair,
  .prompt,
  .gem,
  .check,
  .primary,
  .modes button,
  summary {
    display: flex;
    align-items: center;
    gap: 0.72rem;
  }
  .modes button {
    min-width: 0;
    overflow-wrap: anywhere;
  }
  .modes {
    background: #eeede8;
    border-radius: 12px;
    padding: 4px;
    gap: 2px;
    margin-bottom: 10px;
  }
  .modes button {
    background: none;
    border: none;
    color: #42536d;
    flex: 1;
    padding: 6px;
    justify-content: center;
    line-height: 1.2;
    font-size: 0.95rem;
    gap: 7px;
    letter-spacing: -0.02em;
  }
  .modes button svg {
    color: inherit;
    width: 1em;
  }
  .modes [aria-pressed='true'] {
    background: white;
    color: #164aca;
    border-radius: 9px;
    box-shadow: 0 2px 6px #14274a24;
  }
  .prompt {
    justify-content: space-between;
    font-weight: 700;
  }
  .prompt button {
    font-size: 0.92em;
    padding: 0;
  }
  textarea,
  input:not([type='checkbox']),
  select {
    font: inherit;
    font-weight: 400;
    background: #fff;
    border: 1px solid #aeb9ca;
    border-radius: 10px;
    color: inherit;
    width: 100%;
    padding: 0.6em;
    min-width: 0;
    box-sizing: border-box;
  }
  textarea {
    display: block;
    line-height: 1.43;
    padding: 0.84em;
    border-radius: 14px;
    resize: vertical;
    margin-bottom: 12px;
  }
  textarea::placeholder {
    color: #53617a;
    opacity: 1;
  }
  details {
    border-bottom: 1px solid #d6d7d4;
  }
  summary {
    min-height: 48px;
    cursor: pointer;
    list-style: none;
    padding-block: 4px;
    color: #42536d;
  }
  summary::-webkit-details-marker {
    display: none;
  }
  summary::after {
    content: '';
    height: 6px;
    width: 6px;
    border: solid #42536d;
    border-width: 0 1.5px 1.5px 0;
    transform: rotate(45deg);
    margin: 0 6px 4px auto;
    flex: none;
  }
  details[open] > summary::after {
    transform: rotate(225deg);
    margin-bottom: 0;
  }
  strong {
    color: #14274a;
    letter-spacing: -0.01em;
    overflow-wrap: anywhere;
  }
  small {
    display: block;
    color: #465774;
    font-size: 0.875rem;
    line-height: 1.36;
    font-weight: 400;
  }
  .gem {
    padding-top: 10px;
    cursor: pointer;
  }
  .gem input {
    appearance: none;
    margin: 0 0 0 auto;
    min-height: 44px;
    width: 46px;
    flex-shrink: 0;
    cursor: pointer;
    background: none;
    padding: 0;
    border: none;
    position: relative;
  }
  .gem input::before,
  .gem input::after {
    content: '';
    position: absolute;
    top: 50%;
    transform: translateY(-50%);
    border-radius: 20px;
  }
  .gem input::before {
    width: 100%;
    height: 26px;
    left: 0;
    background: #63728a;
  }
  .gem input:checked::before {
    background: #164aca;
  }
  .gem input::after {
    width: 20px;
    height: 20px;
    background: white;
    left: 3px;
  }
  .gem input:checked::after {
    left: 23px;
  }
  .check {
    min-height: 44px;
    cursor: pointer;
    font-size: 0.95rem;
    font-weight: 600;
  }
  .check input {
    accent-color: #164aca;
    width: 1.15rem;
    min-height: auto;
    height: 1.15rem;
    margin: 0;
  }
  .fields {
    display: grid;
    gap: 12px;
    padding: 12px 0;
    grid-template-columns: minmax(0, 1fr);
  }
  .fields label:not(.check) {
    display: grid;
    gap: 6px;
    font-weight: 600;
    min-width: 0;
    grid-template-columns: minmax(0, 1fr);
  }
  .pair {
    align-items: end;
    flex-wrap: wrap;
  }
  .pair label {
    flex: 1 1 7rem;
  }
  .choices {
    flex-wrap: wrap;
    gap: 0.2rem 0.8rem;
  }
  .choices button {
    padding: 0;
  }
  .primary {
    justify-content: center;
    min-height: 56px;
    font-size: 1.15rem;
    margin-top: 8px;
  }
  .primary svg {
    color: white;
  }
  .review {
    border-left: 3px solid #164aca;
    background: #eef3ff;
    padding: 12px;
    margin: 12px 0;
  }
  .note {
    margin-top: 12px;
  }
  @media (forced-colors: active) {
    .gem input {
      appearance: auto;
    }
    .modes [aria-pressed='true'] {
      border: 2px solid ButtonText;
    }
  }
  @media (max-width: 600px) {
    .modes {
      margin-bottom: 4px;
    }
    .modes button {
      font-size: 0.89rem;
      gap: 4px;
      padding: 4px;
    }
    .modes button:nth-child(2) {
      flex: 1.3;
    }
    summary,
    .gem,
    .check {
      font-size: 0.95rem;
      gap: 8px;
    }
    summary {
      min-height: 44px;
    }
    textarea {
      margin-bottom: 6px;
    }
  }
</style>
