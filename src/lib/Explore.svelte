<script lang="ts">
  import {
    type Brief,
    aircraft,
    example,
    field,
    initialBrief,
    needsFixtureReview,
    reconcile,
    resolvePlace,
    square, coast, isMapped,
  } from './brief';

  import { outingWindow } from './local-time';
  export let brief: Brief;
  export let openTime = false;
  export let find: () => void;
  let form = false;
  let review = false;
  let conflicts: Partial<Brief> = {};
  let notice = '';
  let locationNote = '';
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
  $: date =
    brief.date && Number.isFinite(Date.parse(brief.date))
      ? new Date(brief.date).toLocaleDateString('en-GB', {
          weekday: 'short',
          day: 'numeric',
          month: 'short',
          year: 'numeric',
          timeZone: 'UTC',
        })
      : 'Choose date';
  $: differences = Object.keys(conflicts) as (keyof Brief)[];
  const mark = (key: keyof Brief) => {
    brief.manual = [...new Set([...(brief.manual ?? []), key])];
  };
  function edit(prompt: string) {
    review = false;
    const next = reconcile(brief, prompt, conflicts);
    brief = next.brief;
    conflicts = next.conflicts;
    notice = '';
  }
  function reset() {
    review = false;
    brief = initialBrief(brief.place === coast || brief.demo === 'coast' ? 'coast' : brief.demo === 'mapped' ? 'mapped' : 'krakow');
    conflicts = {};
    locationNote = notice = '';
    editor.focus();
  }
  function toggleAerial(value: boolean) {
    brief = { ...aircraft(brief, 'Generic'), aerial: value, flight: null };
    notice = value
      ? 'Generic profile · no assumed flight time.'
      : 'Ground shots only. Aircraft settings cleared.';
  }
  function profile(model: string) {
    brief = aircraft(brief, model);
    notice = 'Profile changed. Flight estimates and shot style reset.';
  }
  function locate() {
    const fail = () =>
      (locationNote = 'Location unavailable. Search by place instead. Your brief is unchanged.');
    if (!navigator.geolocation) return fail();
    locationNote = 'Checking location on this device…';
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        // Only offer the demo anchor. Never retain device coordinates.
        const close =
          Math.abs(coords.latitude - 50.06) < 0.1 && Math.abs(coords.longitude - 19.94) < 0.15;
        locationNote = close
          ? 'Near Kraków. Select Rynek Główny to use the example start.'
          : Math.abs(coords.latitude - 54.3866) < 0.02 && Math.abs(coords.longitude - 19.4452) < 0.03
            ? 'Near Krynica Morska. Select the Wejście 24 example start; this does not route from your device.'
          : 'No nearby fixture. Choose a sample location instead.';
      },
      fail,
      { timeout: 8000 },
    );
  }
  function submit(useSample = false) {
    brief.place = resolvePlace(brief.place);
    if (editor.value !== brief.prompt) {
      edit(editor.value);
      if (Object.keys(conflicts).length) return;
    }
    if (differences.length) {
      notice = 'Resolve the proposed changes before continuing.';
      return;
    }
    if (![square, field, coast].includes(brief.place)) {
      notice =
        'Choose a supported start: Rynek Główny, Krynica Morska (Wejście 24), or the fictional field.';
      return;
    }
    if (isMapped(brief) && ![coast, square].includes(brief.place)) {
      notice = 'Mapped walks are available at Rynek Główny and Krynica Morska. For the fictional field, choose a separate sample.';
      return;
    }
    if (isMapped(brief) && !outingWindow(brief)) {
      notice = 'Choose a valid same-day Warsaw window (2000–2099). Start and end must exist once; avoid the repeated or skipped hour when clocks change.';
      return;
    }
    if (!isMapped(brief) && brief.date !== '2026-12-19') {
      notice =
        'Only 19 December 2026 has simulated light and access data. Edit the date to continue.';
      return;
    }
    if (brief.start >= brief.end) {
      notice = 'Choose an end time after the start.';
      return;
    }
    if (brief.aerial && brief.place !== field) {
      notice =
        'Only the fictional field has an aerial study. Change the start or turn off aerial shots.';
      return;
    }
    if (![15, 30].includes(brief.target)) {
      notice =
        'Select a 15-second film or the 30-second arch example. Other lengths are unavailable in this demo.';
      return;
    }
    if (brief.place === field && brief.target !== 15) {
      notice = 'The red sail study supports a 15-second film only.';
      return;
    }
    if (!useSample && needsFixtureReview(brief.prompt)) {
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

<form on:submit|preventDefault={(e) => submit(e.submitter?.getAttribute('value') === 'sample')}>
  {#if brief.place === coast}
    <p><strong>Krynica Morska · Mapped walk</strong><br />Start at the mapped footway for Wejście 24 on Janusza Korczaka. This is a fixed example start, not a route from an arbitrary pin. The route crosses from paving to sand. A scout must check access, conditions and sightlines.</p>
  {:else if isMapped(brief) && brief.place === square}
    <p>
      <strong>Kraków · Mapped walks</strong><br />Start at the west entrance to the Rynek passage.
      Mapped paths and offline daylight estimates. Access needs a scout report. Viewpoints and film ideas are illustrative.
    </p>
  {/if}
  <h1>What would you like to capture<span>?</span></h1>
  <div class="modes">
    <button type="button" aria-pressed={!form} on:click={() => (form = false)}
      >{@render icon('text')} Describe it</button
    >
    <button type="button" aria-pressed={form} on:click={() => (form = true)}
      >{@render icon('preferences')} Choose preferences</button
    >
  </div>
  <div class="prompt">
    <label for="prompt">Your brief</label>
    <button class="link" type="button" on:click={reset}>Try this example</button>
  </div>
  <textarea
    id="prompt"
    bind:this={editor}
    rows={form ? 2 : 5}
    placeholder={example}
    value={brief.prompt}
    on:change={(e) => edit(e.currentTarget.value)}
  ></textarea>
  {#if differences.length}
    <div class="review" role="status">
      <strong>Use the new values?</strong>
      {#each differences as key}
        <p>{key} · current {String(brief[key])} → proposed {String(conflicts[key])}</p>
      {/each}
      <button
        type="button"
        on:click={() => {
          conflicts = {};
          notice = '';
        }}>Keep current</button
      >
      <button
        type="button"
        on:click={() => {
          brief = { ...brief, ...conflicts };
          conflicts = {};
          notice = '';
        }}>Use proposed</button
      >
    </div>
  {/if}
  {#if form}
    <div class="fields">
      <label>Mood<input bind:value={brief.mood} on:change={() => mark('mood')} /></label>
      <label>Subject<input bind:value={brief.subject} /></label>
      <label
        >Equipment<select bind:value={brief.equipment}>
          <option>Phone or camera</option><option>Phone</option><option>Camera</option>
        </select></label
      >
    </div>
  {/if}
  <details open={form}>
    <summary>{@render icon('place')}<strong>{brief.place || 'Choose a start'}</strong></summary>
    <div class="fields">
      <label
        >Start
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
        ><option value={square}></option><option value={field}></option><option value={coast}></option></datalist
      >
      <div class="choices">
        {#each [square, coast, field] as place}
          <button
            type="button"
            class="link"
            on:click={() => {
              brief.place = place;
              mark('place');
            }}>{place}</button
          >
        {/each}
      </div>
      <button type="button" on:click={locate}>Use my location</button>
      <small role="status"
        >{locationNote ||
          'Checks for a nearby example only. Coordinates stay on this device.'}</small
      >
    </div>
  </details>
  <details open={form || openTime}>
    <summary
      >{@render icon('date')}
      <div><strong>{date} · {brief.start}–{brief.end}</strong> local</div></summary
    >
    <div class="fields">
      <label
        >Date<input
          type="date"
          required
          bind:value={brief.date}
          on:change={() => mark('date')}
        /></label
      >
      <div class="pair">
        <label
          >Start time<input id="outing-start"
            type="time"
            required
            bind:value={brief.start}
            on:change={() => mark('start')}
          /></label
        >
        <label
          >End time<input
            type="time"
            required
            bind:value={brief.end}
            on:change={() => mark('end')}
          /></label
        >
      </div>
      <small>{isMapped(brief)
        ? 'Europe/Warsaw · same-day starts and deadlines. Sunlight estimates cannot see local shade or weather.'
        : 'Europe/Warsaw · simulated outing from 08:00 to 08:45 on 19 December 2026.'}</small>
    </div>
  </details>
  <details open={form}>
    <summary
      >{@render icon('walk')}
      <div><strong>Within {brief.walk ?? '…'} min on foot</strong> from start</div></summary
    >
    <div class="fields">
      <label
        >Walking limit (min)<input
          type="number"
          min="0"
          required
          bind:value={brief.walk}
          on:change={() => mark('walk')}
        /></label
      >
      <small>One-way walk from the start to each stop separately.</small>
    </div>
  </details>
  <details open={form}>
    <summary
      >{@render icon('time')}
      <div>
        <strong>{brief.total ?? '…'} min total</strong>
        {brief.returnTrip ? 'including return' : 'one way'}{brief.target !== 15
          ? ' · ' + brief.target + 's film'
          : ''}
      </div></summary
    >
    <div class="fields">
      <label
        >Time available (min)<input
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
        />Include return</label
      >
      {#if !brief.returnTrip}<small>End at the final filming stop of the chosen idea.</small>{/if}
      <label
        >Finished film length (seconds)<input
          type="number"
          required
          min="1"
          bind:value={brief.target}
          on:change={() => mark('target')}
        /></label
      >
      <small>Examples cover 15 seconds or 30 seconds for the arch.</small>
    </div>
  </details>
  <label class="gem">
    {@render icon('gem')}
    <div><strong>Hidden Gems</strong><small>Show an angle tip for each sample idea.</small></div>
    <input
      type="checkbox"
      role="switch"
      aria-label="Hidden Gems"
      bind:checked={brief.hidden}
      on:change={() => mark('hidden')}
    />
  </label>
  <label class="check"
    ><input
      type="checkbox"
      checked={brief.aerial}
      on:change={(e) => toggleAerial(e.currentTarget.checked)}
    />Include aerial shots</label
  >
  {#if suggestion}
    <button
      class="link"
      type="button"
      on:click={() => {
        brief.aerial = true;
        profile('Mini 3 Pro');
      }}>Use my Mini 3 Pro</button
    >
  {/if}
  {#if brief.aerial}
    <div class="fields aircraft">
      {#if brief.place !== field}
        <p>Aerial studies are only available at the fictional field.</p>
        <button
          type="button"
          on:click={() => {
            brief.place = field;
            mark('place');
          }}>Use fictional field</button
        >
      {/if}
      <label
        >Drone
        <select value={brief.model} on:change={(e) => profile(e.currentTarget.value)}>
          <option>Generic</option><option value="Mini 3 Pro">DJI Mini 3 Pro</option>
        </select>
      </label>
      {#if !mini}
        <label
          >Other model (optional)<input
            bind:value={brief.otherModel}
            on:change={() => {
              brief.endurance = null;
            }}
          /></label
        >
        <small
          >Generic · recording formats, tracking and sensing unconfirmed. Assisted modes
          unavailable.</small
        >
      {/if}
      <label
        >Shot style
        <select bind:value={brief.assisted}>
          <option value={false}>Manual</option>
          <option value={true} disabled={!mini || (!brief.circle && !brief.dronie)}
            >Partly autonomous</option
          >
        </select>
      </label>
      {#if mini}
        <small>You start and supervise each shot in your drone app.</small>
        <details>
          <summary>Features · simulated profile</summary>
          <p>
            Supported in this example · DJI Fly, MP4, 16:9 landscape, 4K at 30 fps. Subject
            recognition is unconfirmed. No sideways obstacle detection during QuickShots.
          </p>
          <label class="check"
            ><input
              type="checkbox"
              bind:checked={brief.dronie}
              on:change={(e) => {
                if (!e.currentTarget.checked && !brief.circle) brief.assisted = false;
              }}
            />Dronie · distance</label
          >
          <label class="check"
            ><input
              type="checkbox"
              bind:checked={brief.circle}
              on:change={(e) => {
                if (!e.currentTarget.checked && !brief.dronie) brief.assisted = false;
              }}
            />Circle · direction</label
          >
          <small
            >Other moves unconfirmed for this story. App and firmware limits require pilot review.</small
          >
          <a
            target="_blank"
            rel="noreferrer"
            href="https://dl.djicdn.com/downloads/DJI_Mini_3_Pro/UM/20240105/DJI_Mini_3_Pro_User_Manual_v1.6_EN.pdf#page=26"
            >DJI manual v1.6 · p. 25</a
          >
          <small>Example profile dated 18 Dec 2026.</small>
        </details>
      {/if}
      <label
        >Battery type
        <select
          bind:value={brief.packType}
          on:change={() => {
            brief.endurance = brief.reserve = brief.recovery = null;
            notice = 'Battery estimates cleared.';
          }}
        >
          <option>Unknown</option><option>Standard</option><option>Other</option>
        </select>
      </label>
      <label>Usable packs<input type="number" required min="1" bind:value={brief.packs} /></label>
      <small
        >One continuous sequence on one pack. Values below are estimates in minutes, never
        recommended margins.</small
      >
      <label
        >Flight time per battery before reserve<input
          type="number"
          min="1"
          bind:value={brief.endurance}
        /></label
      >
      {#if brief.endurance == null}<small>Flight time unknown</small>{/if}
      <div class="pair">
        <label>Reserve<input type="number" min="0" bind:value={brief.reserve} /></label>
        <label>Recovery<input type="number" min="0" bind:value={brief.recovery} /></label>
      </div>
      <label
        >Intended flight including recovery<input
          type="number"
          min="1"
          bind:value={brief.flight}
        /></label
      >
    </div>
  {/if}
  <div aria-live="polite">
    {#if notice}<p class="review">{notice}</p>{/if}
  </div>
  {#if review}
    <p class="review" role="status">
      Only the displayed sample is available for this wording. Use {brief.place} on {date}, {brief.start}–{brief.end}
      Europe/Warsaw? Your text stays in the brief. The demo uses the limits shown above.
    </p>
    <button type="submit" value="sample" class="primary">Use displayed sample</button>
    <button
      type="button"
      class="link"
      on:click={() => {
        review = false;
        editor.focus();
      }}>Edit wording</button
    >
  {:else}
    <button type="submit" class="primary">Find shots {@render icon('arrow')}</button>
  {/if}
  <small class="note"
    >Local examples only. Check the fields before continuing. Other wording is kept as creative
    notes.</small
  >
</form>

<style>
  form {
    font-size: 1rem;
    color: #14274a;
    min-width: 0;
  }
  h1 {
    margin: 0 0 0.58em;
    line-height: 1.04;
    letter-spacing: -0.043em;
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
