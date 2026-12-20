<script lang="ts">
  import { flushSync, onMount, tick } from 'svelte';
  import { dev } from '$app/env';
  import { replaceState } from '$app/navigation';
  import { page } from '$app/state';
  import { briefLanguage, briefLink, briefWords, type BriefCopy, type BriefLanguage } from '../lib/brief-language';
  import { initialBrief, field, square, coast, isMapped, type Brief } from '../lib/brief';
  import { discover, Planner, type Idea, type Result } from '../lib/planner';
  import { listPlans, savePlan, removePlan, type Guide } from '../lib/saved';
  import Explore from '../lib/Explore.svelte';
  import Atlas from '../lib/Atlas.svelte';
  import Card from '../lib/Card.svelte';
  import GuideView from '../lib/Guide.svelte';
  import Restrictions from '../lib/Restrictions.svelte';
  import { compareSourceLang, numberText } from '../lib/compare-language';
  import { fieldText, savedStamp } from '../lib/field-language';
  import { briefDate } from '../lib/brief-language';
  import { parseRestrictions, recommendationBlock, restrictionKey, updateRestriction, type RestrictionBook, type SiteRestriction } from '../lib/recommendations';
  import './style.css';

  const demos: Record<string, string> = {
    krakow: 'Kraków at first light',
    mapped: 'Kraków · mapped walks',
    coast: 'Krynica Morska · mapped walk',
    four: 'Four ideas',
    dry: 'Dry paving',
    barrier: 'Walking barrier',
    retry: 'Sample retry',
    long: '30-second edit',
    sail: 'Red sail',
    generic: 'Generic drone',
    blocked: 'Prohibited area',
  };
  type Screen = 'explore' | 'select' | 'compare' | 'film' | 'field' | 'saved';
  let lang: BriefLanguage = 'en', ready = false;
  $: tr = (value: string) => fieldText(lang,value);
  $: briefText = (key: BriefCopy) => briefWords(lang, key);
  function chooseBriefLanguage(choice: BriefLanguage) {
    if (!ready || lang === choice) return;
    const url = new URL(location.href);
    if (choice === 'pl') url.searchParams.set('lang', choice);
    else url.searchParams.delete('lang');
    replaceState(url, page.state);
    lang = choice;
  }
  let screen: Screen = 'explore',
    demo = '',
    revision = 0;
  let brief = initialBrief(''),
    ideas: Idea[] = [],
    selected: string[] = [],
    focus = '',
    slow = '',
    failRoute = '';
  let editingDeparture = false;
  let planner = new Planner(brief, 0),
    guide: Guide | undefined,
    library: Guide[] = [];
  let menu: HTMLDetailsElement;
  let saving = false,
    offline = false,
    cached = false,
    autoplay = false,
    message = '',
    fromLibrary = false;
  let scroll = 0,
    last = '',
    confirmDelete = '',
    sort = false;
  let restrictions: RestrictionBook = {};
  let storedRestrictions: RestrictionBook = {};
  let sessionRestrictions: RestrictionBook = {};
  function effectiveRestrictions() {
    const effective = { ...storedRestrictions };
    for (const [place, report] of Object.entries(sessionRestrictions))
      effective[place] = { ...effective[place], ...report };
    return effective;
  }
  $: ruling = recommendationBlock(brief, restrictions[brief.place]);
  $: guideRuling = guide && recommendationBlock(guide.brief, restrictions[guide.brief.place]);
  $: display = guide?.brief ?? brief;
  $: answers = planner.results;
  $: eligible = answers.filter((r) => r.status === 'Eligible').length;
  $: heading = planner.busy
    ? tr('Checking your ideas')
    : eligible === selected.length
      ? tr(['', 'Your film plan', 'Two ways to film', 'Three ways to film'][eligible])
      : answers.map((r) => r.id + ' · ' + tr(r.status)).join(' / ');
  $: rows = sort ? [...ideas].sort((a, b) => a.first - b.first) : ideas;
  $: shown =
    ruling || guideRuling ? [] : screen === 'select'
      ? rows
      : screen === 'compare'
        ? ideas.filter((i) => selected.includes(i.id))
        : [];
  const guideNotices = ['Local storage unavailable. Print your guide before leaving.', 'Could not save on this device. Print a copy.', 'Save failed. Print a copy for offline use.', 'Could not delete the saved plan.'];
  let libraryMessage = '';
  const briefNotices = new Map<string, BriefCopy>(
    (['reportSaved', 'reportUnavailable', 'reportUnreadable', 'fixtureInvalid'] as const)
      .map(key => [briefWords('en', key), key]),
  );
  async function refresh() {
    try {
      library = (await listPlans()).sort((a, b) => b.savedAt.localeCompare(a.savedAt));
    } catch {
      message = 'Local storage unavailable. Print your guide before leaving.';
    }
  }
  onMount(() => {
    const query = new URLSearchParams(location.search);
    const name = query.get('demo') ?? '';
    lang = briefLanguage(query.get('lang'));
    demo = Object.hasOwn(demos, name) ? name : '';
    brief = initialBrief(demo, lang);
    try {
      storedRestrictions = parseRestrictions(localStorage.getItem(restrictionKey));
      restrictions = effectiveRestrictions();
    } catch {
      message = 'Site reports cannot be read in this browser.';
    }
    function readLatestRestrictions() {
      try {
        storedRestrictions = parseRestrictions(localStorage.getItem(restrictionKey));
      } catch {
        return; // Do not discard restrictions already known in this tab.
      }
      const latest = effectiveRestrictions();
      let changed = false;
      for (const place of new Set([...Object.keys(restrictions), ...Object.keys(latest)])) {
        const previous = restrictions[place];
        const next = latest[place];
        if (previous?.flight !== next?.flight || previous?.ground !== next?.ground) changed = true;
        else if (previous) latest[place] = previous;
      }
      if (!changed) return;
      const before = recommendationBlock(brief, restrictions[brief.place])?.reason;
      const after = recommendationBlock(brief, latest[brief.place])?.reason;
      restrictions = latest;
      // Preserve current selection and results if the effective restriction for them did not change.
      if (before !== after && (screen === 'select' || screen === 'compare')) find(brief);
    }
    const syncRestrictions = (event: StorageEvent) => {
      if (event.key === restrictionKey || event.key === null) readLatestRestrictions();
    };
    // A suspended document may miss a storage event. Commit changes before the print snapshot, too.
    const recheckBeforePrint = () => flushSync(readLatestRestrictions);
    window.addEventListener('storage', syncRestrictions);
    window.addEventListener('focus', readLatestRestrictions);
    window.addEventListener('pageshow', readLatestRestrictions);
    window.addEventListener('beforeprint', recheckBeforePrint);
    if (name && !demo) message = 'Unknown demo. Choose an example from Sample data.';
    refresh();
    const network = () => (offline = !navigator.onLine);
    network();
    ready = true;
    window.addEventListener('offline', network);
    window.addEventListener('online', network);
    if (!dev && 'serviceWorker' in navigator) {
      navigator.serviceWorker
        .register('/service-worker.js', { type: 'module' })
        .then(() => navigator.serviceWorker.ready)
        .then(() => (cached = true))
        .catch(() => (cached = false));
    }
    return () => {
      planner.cancel();
      window.removeEventListener('offline', network);
      window.removeEventListener('online', network);
      window.removeEventListener('storage', syncRestrictions);
      window.removeEventListener('focus', readLatestRestrictions);
      window.removeEventListener('pageshow', readLatestRestrictions);
      window.removeEventListener('beforeprint', recheckBeforePrint);
    };
  });
  async function move(to: Screen, anchor = '', align: ScrollLogicalPosition = 'center', restoreScroll?: number) {
    if (menu) menu.open = false;
    screen = to;
    message = '';
    focus = '';
    confirmDelete = '';
    await tick();
    if (restoreScroll !== undefined) window.scrollTo(0, restoreScroll);
    const dest = document.getElementById(anchor || 'panel');
    dest?.focus({ preventScroll: true });
    if (anchor && dest) {
      if (restoreScroll !== undefined) {
        // Keep the saved scroll only when both the choice and its focus ring fit.
        const { left, top, width, bottom } = dest.getBoundingClientRect();
        const { outlineWidth, outlineOffset } = getComputedStyle(dest);
        const ring = Math.max(0, parseFloat(outlineWidth) + parseFloat(outlineOffset));
        const x = left + width / 2;
        if (top >= ring && bottom + ring <= window.innerHeight &&
            dest.contains(document.elementFromPoint(x, top + 1)) &&
            dest.contains(document.elementFromPoint(x, bottom - 1))) return;
      }
      dest.scrollIntoView({ block: align });
    } else if (restoreScroll === undefined) window.scrollTo(0, 0);
  }
  function edit() {
    planner.cancel();
    guide = undefined;
    selected = [];
    move('explore');
  }
  function reset() {
    brief = initialBrief(demo, lang);
    revision++;
    edit();
    planner = new Planner(brief, revision);
  }
  function editDeparture() {
    if (!guide) return;
    const next = structuredClone(guide.brief);
    planner.cancel();
    selected = [];
    guide = undefined;
    fromLibrary = false;
    brief = next;
    revision++;
    editingDeparture = true;
    move('explore', 'outing-start');
  }
  function find(next = brief) {
    editingDeparture = false;
    planner.cancel();
    brief = next;
    ideas = discover(brief, restrictions[brief.place]);
    selected = [];
    sort = false;
    slow = failRoute = '';
    last = '';
    planner = new Planner(brief, ++revision, () => (planner = planner), restrictions[brief.place]);
    // Center the focused result heading so its outline stays visible on short screens.
    move('select', 'results-heading', 'center');
  }
  function setRestriction(place: string, value: SiteRestriction, flightOnly = false) {
    try {
      storedRestrictions = parseRestrictions(localStorage.getItem(restrictionKey));
      const next = updateRestriction(storedRestrictions, place, flightOnly
        ? { ...storedRestrictions[place], flight: true } : value);
      localStorage.setItem(restrictionKey, JSON.stringify(next));
      storedRestrictions = next;
      // Do not write an earlier session-only ground report when applying only an airspace report.
      const ground = sessionRestrictions[place]?.ground;
      sessionRestrictions = updateRestriction(sessionRestrictions, place, flightOnly && ground ? { ground } : {});
      restrictions = effectiveRestrictions();
      return true;
    } catch {
      // Failed writes can only add session safeguards. Do not clear any known restriction
      // or serialize temporary entries on a subsequent action for another place.
      sessionRestrictions = updateRestriction(sessionRestrictions, place, { ...sessionRestrictions[place], ...value });
      restrictions = effectiveRestrictions();
      return false;
    }
  }
  function reportSite(value: SiteRestriction) {
    const persisted = setRestriction(brief.place, value);
    brief = { ...brief, prohibited: brief.demo === 'blocked' || Boolean(value.flight) };
    if (screen !== 'explore') find(brief);
    message = persisted ? 'Site report saved on this device.' : 'Storage unavailable. Any known restrictions remain in effect for this session.';
  }
  function reviseReview(next: Brief) {
    const persisted = next.prohibited
      ? setRestriction(next.place, { flight: true }, true)
      : true;
    find(next);
    if (!persisted) message = 'Storage unavailable. Any known restrictions remain in effect for this session.';
  }
  function tryGround() {
    find({ ...brief, aerial: false, assisted: false, flight: null });
  }
  function fitSelectionDock(node: HTMLDivElement) {
    if (!window.ResizeObserver) return;
    const viewport = window.visualViewport;
    function fit() {
      const height = Math.min(window.innerHeight, viewport?.height ?? window.innerHeight);
      // Leave room beneath a centered 44px control and its focus outline.
      node.classList.toggle('fits-viewport', node.getBoundingClientRect().height + 32 <= height / 2);
    }
    const observer = new ResizeObserver(fit);
    observer.observe(node);
    window.addEventListener('resize', fit);
    viewport?.addEventListener('resize', fit);
    fit();
    return { destroy() {
      observer.disconnect();
      window.removeEventListener('resize', fit);
      viewport?.removeEventListener('resize', fit);
    } };
  }
  function toggle(id: string) {
    last = id;
    if (selected.includes(id)) selected = selected.filter((x) => x !== id);
    else if (selected.length < 3) selected = [...selected, id];
  }
  function locate(id: string) {
    focus = id;
    const element = document.getElementById('idea-' + id);
    if (element?.matches(':disabled')) element.closest('label')?.focus({ preventScroll: true });
    else element?.focus({ preventScroll: true });
    element?.scrollIntoView({ block: 'center' });
  }
  function confirm() {
    if (recommendationBlock(brief, restrictions[brief.place])) return;
    planner.slow = slow;
    planner.failRoute = failRoute;
    if (screen !== 'select' || !planner.confirm(selected, revision)) return;
    scroll = window.scrollY;
    failRoute = '';
    move('compare');
  }
  function change() {
    planner.cancel();
    move('select', last ? 'idea-' + last : 'results-heading', 'center', scroll);
  }
  function open(idea: Idea, r: Result, play: boolean, fieldView = false) {
    if (recommendationBlock(brief, restrictions[brief.place]) || !r.shots.length || (fieldView && (brief.aerial || r.status !== 'Eligible'))) return;
    autoplay = play;
    fromLibrary = false;
    guide = {
      key: '',
      savedAt: '',
      brief: structuredClone(brief),
      idea,
      result: r,
      elapsed: 0,
      next: 0,
      skipped: [],
      finished: false,
      started: false,
    };
    move(fieldView ? 'field' : 'film', play ? 'player' : '');
  }
  function choose() {
    if (!guide || guide.brief.aerial || guide.result.status !== 'Eligible' || recommendationBlock(guide.brief, restrictions[guide.brief.place])) return;
    autoplay = false;
    move('field');
  }
  function back() {
    const id = guide?.idea.id;
    guide = undefined;
    move(fromLibrary ? 'saved' : 'compare', fromLibrary ? '' : 'idea-' + id);
  }
  async function persist(g: Guide) {
    try {
      await savePlan(g);
      await refresh();
    } catch {
      message = 'Could not save on this device. Print a copy.';
      if (guide?.key === g.key) guide = { ...guide, key: '', savedAt: '' };
    }
  }
  const saveFailure = 'Save failed. Print a copy for offline use.';
  async function save() {
    if (!guide || guide.key || saving || recommendationBlock(guide.brief, restrictions[guide.brief.place])) return;
    if (message === saveFailure) message = '';
    saving = true;
    const original = guide;
    try {
      const snapshot = { ...original, key: crypto.randomUUID(), savedAt: new Date().toISOString() };
      await savePlan(snapshot);
      if (guide?.result === original.result && !guide.key) {
        const changed = guide !== original;
        guide = { ...guide, key: snapshot.key, savedAt: snapshot.savedAt };
        if (changed) await persist(guide);
      }
      await refresh();
    } catch {
      message = saveFailure;
    } finally {
      saving = false;
    }
  }
  function update(g: Guide) {
    if (recommendationBlock(g.brief, restrictions[g.brief.place])) return;
    guide = g;
    if (g.key) persist(g);
  }
  function saved() {
    planner.cancel();
    guide = undefined;
    libraryMessage = '';
    move('saved', 'saved-heading');
    refresh();
  }
  async function selectDelete(key: string) {
    confirmDelete = key;
    libraryMessage = '';
    await tick();
    document.getElementById('confirm-delete-'+key)?.focus();
  }
  async function cancelDelete(key: string) {
    confirmDelete = '';
    await tick();
    document.getElementById('delete-'+key)?.focus();
  }
  async function erase(key: string) {
    try {
      await removePlan(key);
      confirmDelete = '';
      await refresh();
      libraryMessage = 'Plan deleted.';
      await tick();
      document.getElementById('saved-heading')?.focus();
    } catch {
      message = 'Could not delete the saved plan.';
    }
  }
</script>

<svelte:head
  ><title
    >Drone SmartScout by Pangolin Services · {screen === 'explore'
      ? (lang === 'pl' ? 'Formularz planowania' : 'Explore')
      : screen === 'compare'
        ? heading
        : screen === 'saved'
          ? tr('Saved plans')
          : (guide ? tr(guide.idea.title) : tr('Choose up to 3 ideas'))}</title
  ></svelte:head
>
<svelte:window
  on:keydown={(e) => {
    if (e.key === 'Escape' && menu.open) {
      menu.open = false;
      menu.querySelector('summary')?.focus();
    }
  }}
  on:click={(e) => {
    if (!menu.contains(e.target as Node)) menu.open = false;
  }}
  on:focusin={(e) => {
    if (!menu.contains(e.target as Node)) menu.open = false;
  }}
/>
<header lang={lang}>
  <button disabled={!ready} class="brand" on:click={edit} aria-label="Drone SmartScout by Pangolin Services">
    <img src="/mark.svg" alt="" width="44" height="44" />
    <span>Drone SmartScout<small>{tr('by Pangolin Services')}</small></span>
  </button>
  <nav aria-label={tr('Project')}>
    <details class="examples" bind:this={menu}>
      <summary>{tr('Sample data')}</summary>
      <div>
        <strong>{tr('Local examples')}</strong>
        {#each Object.entries(demos) as [key, title]}
          <a data-sveltekit-reload href={briefLink('/',lang,key)}>{tr(title)}</a>
        {/each}
        <button
          class="link"
          disabled={!ready}
          on:click={(e) => {
            e.currentTarget.closest('details')?.removeAttribute('open');
            reset();
          }}>{tr('Reset demo')}</button>
        >
        <small
          >{tr('Marcin Zaranski · Pangolin Services · Design B illustrations from the project archive. MIT for original code.')}</small
        >
      </div>
    </details>
    <span class="equipment">{tr(display.aerial ? 'Aerial study' : 'Ground shots')}</span>
    <button disabled={!ready} class="link saved" on:click={saved}
      aria-label={lang==='pl' ? ('Zapisane plany' + (library.length ? ' (' + library.length + ')' : '')) : undefined}
      >{lang==='pl'?'Zapisane':'Saved'}{library.length ? ' (' + library.length + ')' : ''}</button
    >
  </nav>
</header>
{#if offline}<div role="status" class="notice" lang={lang}>{briefText('offline')}</div>{/if}
{#if message}
  {@const localized = briefNotices.get(message)}
  {@const guideNotice = guideNotices.includes(message)}
  <div role="alert" class="notice" lang={localized || guideNotice ? lang : 'en'}>{localized ? briefText(localized) : guideNotice ? tr(message) : message}</div>
{/if}
<main class:explore={screen === 'explore' && !ruling} class:single={screen === 'saved' || Boolean(guideRuling) || Boolean(ruling)}>
  {#if screen !== 'saved' && !ruling && !guideRuling}
    <Atlas
      field={display.place === field}
      coastal={display.place === coast}
      explore={screen === 'explore'}
      {ready}
      lang={lang}
      ideas={shown}
      result={guide?.result}
      {focus}
      {selected}
      {locate}
      pin={() => {
        brief.place = display.place === field ? field : display.place === coast ? coast : square;
        brief.manual = [...new Set([...(brief.manual ?? []), 'place'])];
      }}
    />
  {/if}
  <div id="panel" tabindex="-1" lang={lang}>
      <div class="brief-language" role="group" aria-label={screen==='explore'?briefText('language'):tr('Display language')}>
        <button type="button" disabled={!ready} lang="en" aria-pressed={lang==='en'} on:click={()=>chooseBriefLanguage('en')}>English</button>
        <button type="button" disabled={!ready} lang="pl" aria-pressed={lang==='pl'} on:click={()=>chooseBriefLanguage('pl')}>Polski</button>
      </div>
    {#if screen === 'explore'}
      {#if lang === 'pl'}<p class="brief-locale-note">{briefText('coverage')}</p>{/if}
      <a href={briefLink('/world',lang)} style="display:inline-block;margin-bottom:12px">{briefText('worldChoose')}</a>
      {#if lang === 'en'} · <a href="/world?lang=pl" lang="pl">Atlas świata po polsku →</a>{/if}
      {#if !ready}<p class="brief-locale-note" role="status"><span lang="en">{briefWords('en','starting')}</span> <span lang="pl">{briefWords('pl','starting')}</span></p>{/if}
      {#key revision}<Explore bind:brief {lang} {ready} openTime={editingDeparture} find={() => find()} />{/key}
      <Restrictions place={brief.place} restriction={restrictions[brief.place]} submit={reportSite} {lang} {ready} />
    {:else if screen === 'saved'}
      <button class="link" on:click={edit}>{tr('Back to Explore')}</button>
      <h1 id="saved-heading" tabindex="-1">{lang==='pl' ? tr('Saved library title') : 'Saved on this device'}</h1>
      <p>{tr('These are local snapshots. Browser storage can be cleared. Print a copy for the field.')}</p>
      <details>
        <summary>{tr('Practice and offline storage')}</summary>
        <p>{tr('A saved guide is a local snapshot, not an access, weather or airspace update. Recheck conditions and local restrictions before use.')}</p>
        <p>{tr('Saved timestamp uses the device clock.')}</p>
      </details>
      <p role="status">{tr(libraryMessage)}</p>
      {#if !library.length}<p>{tr('No saved plans yet.')}</p>{/if}
      {#each library as item (item.key)}
        {@const blocked = recommendationBlock(item.brief, restrictions[item.brief.place])}
        <section class="box">
          {#if blocked}<h2>{tr('Saved recommendation withheld')}</h2><p lang={compareSourceLang(lang,blocked.reason)}>{tr(blocked.reason)}</p>{:else}
          <h2>{tr(item.idea.title)}</h2>
          <p>
            {tr(item.result.status)} · {item.brief.place} · {tr('Saved')} {savedStamp(item.savedAt,lang)}
          </p>
          {/if}
          <div class="actions">
            {#if !blocked}<button
              on:click={() => {
                if (recommendationBlock(item.brief, restrictions[item.brief.place])) return;
                guide = item;
                autoplay = false;
                fromLibrary = true;
                move(!item.brief.aerial && item.result.status === 'Eligible' ? 'field' : 'film');
              }}>{tr(!item.brief.aerial && item.result.status === 'Eligible' ? 'Open field guide' : 'Open study')}</button
            >{/if}
            {#if confirmDelete === item.key}
              <button id={'confirm-delete-'+item.key} on:click={() => erase(item.key)}>{tr('Confirm delete')}</button><button
                on:click={() => cancelDelete(item.key)}>{tr('Cancel')}</button
              >
            {:else}<button id={'delete-'+item.key} class="link" on:click={() => selectDelete(item.key)}>{tr('Delete')}</button
              >{/if}
          </div>
        </section>
      {/each}
    {:else if guide}
      <button class="link" on:click={back}
        >{tr(fromLibrary ? 'Back to saved' : 'Back to comparison')}</button
      >
      {#if guideRuling}<h1>{tr('Saved recommendation withheld')}</h1><p lang={compareSourceLang(lang,guideRuling.reason)}>{tr(guideRuling.reason)}</p>{:else}
      {#key screen + guide.idea.id}
        <GuideView
          g={guide}
          fieldView={screen === 'field'}
          {lang}
          {autoplay}
          {offline}
          {cached}
          {saving}
          {save}
          {update}
          {choose}
          {editDeparture}
        />
      {/key}{/if}
    {:else}
      {#if screen === 'select'}
        <h1 id="results-heading" tabindex="-1">{tr('Choose up to 3 ideas')}</h1>
      {:else}
        <h1>{heading}</h1>
      {/if}
      <div class="spread">
        <strong>{brief.place}</strong><button class="link" on:click={edit}>{tr('Edit brief')}</button>
      </div>
      <div class="context">
        {lang === 'pl' ? briefDate(brief.date, lang) : isMapped(brief) ? brief.date : '19 Dec 2026'} · {brief.start}–{brief.end} Europe/Warsaw<br />
        {lang==='pl' ? `Do ${numberText(brief.walk,lang)} min pieszo · ${numberText(brief.total,lang)} min ${brief.returnTrip?'z powrotem':'bez powrotu'} · film ${brief.target} s`
          : `Within ${brief.walk} min on foot · ${brief.total} min ${brief.returnTrip ? 'including return' : 'one-way'} · ${brief.target} sec film`}
      </div>
      {#if screen === 'select'}
        <Restrictions place={brief.place} restriction={restrictions[brief.place]} submit={reportSite} {lang} />
        {#if ruling}
          <h2>{ruling.kind === 'site' ? tr('Recommendations withheld') : tr('Aerial recommendations withheld')}</h2>
          <p lang={compareSourceLang(lang,ruling.reason)}>{tr(ruling.reason)}</p>
          {#if ruling.kind === 'aerial'}<button on:click={tryGround}>{tr('Try ground shots')}</button>
            <p>{tr('Separate ground access, site rules and photography restrictions still apply.')}</p>{/if}
        {:else if !ideas.length}
          <h2>{tr('No matches')}</h2>
          <p>
            {brief.place === coast ? tr('Try the 15-second coastal idea with at least four minutes from the start to the first stop. Additional stops are checked after you choose.') : isMapped(brief)
              ? tr('Try the mapped Kraków example with a walk of at least one minute.')
              : brief.walk < 2
                ? tr('The nearest first stop needs a 2-minute walk.')
                : tr('Try the Kraków example with a 15-second film and a five-minute walk.')}
          </p>
        {:else}
          {#if isMapped(brief)}
            <p>{tr('Mapped walks · Access unknown. Confirm an idea to inspect the route and enter a scout report. Sunlight is calculated after confirmation; subjects are illustrative.')}
            </p>
          {:else}<p>{tr('We’ll check timing and light, then make a sample film and shot list for each idea you choose.')}
            </p>{/if}
          {#if ideas.length > 1}<button class="link" on:click={() => (sort = !sort)}
              >{sort ? tr('Original order') : tr('Shortest walk first')}</button
            >{/if}
          {#each rows as idea (idea.id)}
            <label
              tabindex="-1"
              class="choice"
              class:checked={selected.includes(idea.id)}
              class:focused={focus === idea.id}
              on:focusin={() => (focus = idea.id)}
              on:mouseenter={() => (focus = idea.id)}
            >
              <span class="key">{idea.id}</span>
              <span
                ><strong>{tr(idea.title)}</strong><span>{tr(idea.story)}</span>
                <small
                  >{brief.aerial ? tr('Aerial requested') : tr(brief.equipment)} · {lang==='pl' ? `Około ${idea.first} min pieszo` : `About ${idea.first} min on foot`}</small
                >
                <small>{tr(idea.condition)}</small>
                {#if brief.hidden}<small
                    >{tr('Angle tip')} · {tr({
                      A: 'Follow a single slat into the street.',
                      B: 'Use the curve as a frame inside the frame.',
                      C: 'Let the sky appear below your feet.',
                      D: 'Repeat the dial in the tower silhouette.',
                      P: 'Find the same diagonal in two different surfaces.',
                      K: 'Let the paving line become a ripple in sand.',
                      S: 'Match the seam to the edge of the sail.',
                    }[idea.id] ?? '')}</small
                  >{/if}</span
              >
              <input
                id={'idea-' + idea.id}
                type="checkbox"
                aria-label={idea.id + ' · ' + tr(idea.title)}
                checked={selected.includes(idea.id)}
                disabled={selected.length >= 3 && !selected.includes(idea.id)}
                on:change={() => toggle(idea.id)}
              />
            </label>
          {/each}
          {#if demo}
            <details>
              <summary>{tr('Demo controls')}</summary>
              <label
                >{tr('Slow result')} <select bind:value={slow}
                  ><option value="">{tr('None')}</option>{#each ideas as i}<option>{i.id}</option
                    >{/each}</select
                ></label
              >
              <label
                >{tr('Fail route once')} <select bind:value={failRoute}
                  ><option value="">{tr('None')}</option>{#each ideas as i}<option>{i.id}</option
                    >{/each}</select
                ></label
              >
            </details>
          {/if}
          <div class="dock" use:fitSelectionDock>
            <div class="spread">
              <strong aria-live="polite">{selected.length} {lang === 'pl' ? 'z' : 'of'} 3</strong>
              {#if selected.length}<button class="link" on:click={() => (selected = [])}
                  >{tr('Clear selection')}</button
                >{:else}{tr('Choose at least one idea.')}{/if}
            </div>
            {#if selected.length === 3}<small>{tr('Remove one idea to choose another.')}</small>{/if}
            <div class="picks">
              {#each selected as id}<button
                  title={tr(ideas.find((i) => i.id === id)?.title ?? '')}
                  aria-label={(lang==='pl'?'Usuń ':'Remove ') + id}
                  on:click={() => toggle(id)}
                  >{id} · {tr(ideas.find((i) => i.id === id)?.title ?? '')} ×</button
                >{/each}
            </div>
            <button class="primary" disabled={!selected.length || planner.busy} on:click={confirm}
              >{selected.length === 1
                ? tr('Analyse 1 idea')
                : selected.length
                  ? tr('Analyse & compare') + ' (' + selected.length + ')'
                  : tr('Analyse & compare')}</button
            >
          </div>
        {/if}
      {:else}
        <div class="spread">
          <span role="status"
            >{lang === 'pl'
              ? `Sprawdzono ${answers.length} z ${selected.length} · gotowe próbki: ${answers.filter((r)=>r.sample).length}`
              : `${answers.length} of ${selected.length} checked · ${answers.filter((r)=>r.sample).length} samples ready`}</span
          >
          <button class="link" on:click={change}
            >{planner.busy ? tr('Cancel') : tr('Change selection')}</button
          >
        </div>
        {#each selected as id (id)}
          {@const idea = ideas.find((i) => i.id === id)!}
          {@const result = answers.find((r) => r.id === id)}
          <Card
            {lang}
            {idea}
            {brief}
            {result}
            recommended={planner.recommended === id}
            active={focus === id}
            stage={planner.stages[id]}
            mark={() => (focus = id)}
            open={(play) => result && open(idea, result, play)}
            choose={() => result && open(idea, result, false, true)}
            observe={(report) => planner.observe(id, report)}
            retry={() => planner.retry(id)}
            refine={() => planner.refine(id)}
            revise={reviseReview}
          />
        {/each}
      {/if}
    {/if}
    {#if demo && screen !== 'saved'}
      <details class="trace">
        <summary >{tr('Demo trace')}</summary><output
          >{planner.trace.join(' · ') || tr('No detailed work')}</output
        >
      </details>
    {/if}
  </div>
</main>
