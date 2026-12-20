<script lang="ts">
  import { flushSync, onMount, tick } from 'svelte';
  import { dev } from '$app/env';
  import { initialBrief, field, square, coast, isMapped, type Brief } from '../lib/brief';
  import { discover, Planner, type Idea, type Result } from '../lib/planner';
  import { listPlans, savePlan, removePlan, type Guide } from '../lib/saved';
  import Explore from '../lib/Explore.svelte';
  import Atlas from '../lib/Atlas.svelte';
  import Card from '../lib/Card.svelte';
  import GuideView from '../lib/Guide.svelte';
  import Restrictions from '../lib/Restrictions.svelte';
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
    ? 'Checking your ideas'
    : eligible === selected.length
      ? ['', 'Your film plan', 'Two ways to film', 'Three ways to film'][eligible]
      : answers.map((r) => r.id + ' · ' + r.status).join(' / ');
  $: rows = sort ? [...ideas].sort((a, b) => a.first - b.first) : ideas;
  $: shown =
    ruling || guideRuling ? [] : screen === 'select'
      ? rows
      : screen === 'compare'
        ? ideas.filter((i) => selected.includes(i.id))
        : [];
  async function refresh() {
    try {
      library = (await listPlans()).sort((a, b) => b.savedAt.localeCompare(a.savedAt));
    } catch {
      message = 'Local storage unavailable. Print your guide before leaving.';
    }
  }
  onMount(() => {
    const name = new URLSearchParams(location.search).get('demo') ?? '';
    demo = Object.hasOwn(demos, name) ? name : '';
    brief = initialBrief(demo);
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
    brief = initialBrief(demo);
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
    move('select', 'results-heading', 'nearest');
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
    move('saved');
    refresh();
  }
  async function erase(key: string) {
    try {
      await removePlan(key);
      confirmDelete = '';
      await refresh();
    } catch {
      message = 'Could not delete the saved plan.';
    }
  }
</script>

<svelte:head
  ><title
    >Drone SmartScout by Pangolin Services · {screen === 'explore'
      ? 'Explore'
      : screen === 'compare'
        ? heading
        : screen === 'saved'
          ? 'Saved plans'
          : (guide?.idea.title ?? 'Choose ideas')}</title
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
<header>
  <button class="brand" on:click={edit} aria-label="Drone SmartScout by Pangolin Services">
    <img src="/mark.svg" alt="" width="44" height="44" />
    <span>Drone SmartScout<small>by Pangolin Services</small></span>
  </button>
  <nav aria-label="Project">
    <details class="examples" bind:this={menu}>
      <summary>Sample data</summary>
      <div>
        <strong>Local examples</strong>
        {#each Object.entries(demos) as [key, title]}
          <a data-sveltekit-reload href={'/?demo=' + key}>{title}</a>
        {/each}
        <button
          class="link"
          on:click={(e) => {
            e.currentTarget.closest('details')?.removeAttribute('open');
            reset();
          }}>Reset demo</button
        >
        <small
          >Marcin Zaranski · Pangolin Services · Design B illustrations from the project archive.
          MIT for original code.</small
        >
      </div>
    </details>
    <span class="equipment">{display.aerial ? 'Aerial study' : 'Ground shots'}</span>
    <button class="link saved" on:click={saved}
      >Saved{library.length ? ' (' + library.length + ')' : ''}</button
    >
  </nav>
</header>
{#if offline}<div role="status" class="notice">Offline · Recheck conditions before reuse</div>{/if}
{#if message}<div role="alert" class="notice">{message}</div>{/if}
<main class:explore={screen === 'explore' && !ruling} class:single={screen === 'saved' || Boolean(guideRuling) || Boolean(ruling)}>
  {#if screen !== 'saved' && !ruling && !guideRuling}
    <Atlas
      field={display.place === field}
      coastal={display.place === coast}
      explore={screen === 'explore'}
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
  <div id="panel" tabindex="-1">
    {#if screen === 'explore'}
      <a href="/world" style="display:inline-block;margin-bottom:12px">Choose a worldwide location →</a> · <a href="/world?lang=pl" lang="pl">Atlas świata po polsku →</a>
      {#key revision}<Explore bind:brief openTime={editingDeparture} find={() => find()} />{/key}
      <Restrictions place={brief.place} restriction={restrictions[brief.place]} submit={reportSite} />
    {:else if screen === 'saved'}
      <button class="link" on:click={edit}>Back to Explore</button>
      <h1>Saved on this device</h1>
      <p>These are local snapshots. Browser storage can be cleared. Print a copy for the field.</p>
      {#if !library.length}<p>No saved plans yet.</p>{/if}
      {#each library as item (item.key)}
        {@const blocked = recommendationBlock(item.brief, restrictions[item.brief.place])}
        <section class="box">
          {#if blocked}<h2>Saved recommendation withheld</h2><p>{blocked.reason}</p>{:else}
          <h2>{item.idea.title}</h2>
          <p>
            {item.result.status} · {item.brief.place} · Saved {new Date(
              item.savedAt,
            ).toLocaleString()}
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
              }}>{!item.brief.aerial && item.result.status === 'Eligible' ? 'Open field guide' : 'Open study'}</button
            >{/if}
            {#if confirmDelete === item.key}
              <button on:click={() => erase(item.key)}>Confirm delete</button><button
                on:click={() => (confirmDelete = '')}>Cancel</button
              >
            {:else}<button class="link" on:click={() => (confirmDelete = item.key)}>Delete</button
              >{/if}
          </div>
        </section>
      {/each}
    {:else if guide}
      <button class="link" on:click={back}
        >{fromLibrary ? 'Back to saved' : 'Back to comparison'}</button
      >
      {#if guideRuling}<h1>Saved recommendation withheld</h1><p>{guideRuling.reason}</p>{:else}
      {#key screen + guide.idea.id}
        <GuideView
          g={guide}
          fieldView={screen === 'field'}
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
        <h1 id="results-heading" tabindex="-1">Choose up to 3 ideas</h1>
      {:else}
        <h1>{heading}</h1>
      {/if}
      <div class="spread">
        <strong>{brief.place}</strong><button class="link" on:click={edit}>Edit brief</button>
      </div>
      <div class="context">
        {isMapped(brief) ? brief.date : '19 Dec 2026'} · {brief.start}–{brief.end} Europe/Warsaw<br />Within {brief.walk} min on foot · {brief.total}
        min {brief.returnTrip ? 'including return' : 'one-way'} · {brief.target} sec film
      </div>
      {#if screen === 'select'}
        <Restrictions place={brief.place} restriction={restrictions[brief.place]} submit={reportSite} />
        {#if ruling}
          <h2>{ruling.kind === 'site' ? 'Recommendations withheld' : 'Aerial recommendations withheld'}</h2>
          <p>{ruling.reason}</p>
          {#if ruling.kind === 'aerial'}<button on:click={tryGround}>Try ground shots</button>
            <p>Separate ground access, site rules and photography restrictions still apply.</p>{/if}
        {:else if !ideas.length}
          <h2>No matches</h2>
          <p>
            {brief.place === coast ? 'Try the 15-second coastal idea with at least four minutes from the start to the first stop. Additional stops are checked after you choose.' : isMapped(brief)
              ? 'Try the mapped Kraków example with a walk of at least one minute.'
              : brief.walk < 2
                ? 'The nearest first stop needs a 2-minute walk.'
                : 'Try the Kraków example with a 15-second film and a five-minute walk.'}
          </p>
        {:else}
          {#if isMapped(brief)}
            <p>
              Mapped walks · Access unknown. Confirm an idea to inspect the route and enter a scout
              report. Sunlight is calculated after confirmation; subjects are illustrative.
            </p>
          {:else}<p>
              We’ll check timing and light, then make a sample film and shot list for each idea you
              choose.
            </p>{/if}
          {#if ideas.length > 1}<button class="link" on:click={() => (sort = !sort)}
              >{sort ? 'Original order' : 'Shortest walk first'}</button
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
                ><strong>{idea.title}</strong><span>{idea.story}</span>
                <small
                  >{brief.aerial ? 'Aerial requested' : brief.equipment} · About {idea.first} min on foot</small
                >
                <small>{idea.condition}</small>
                {#if brief.hidden}<small
                    >Angle tip · {{
                      A: 'Follow a single slat into the street.',
                      B: 'Use the curve as a frame inside the frame.',
                      C: 'Let the sky appear below your feet.',
                      D: 'Repeat the dial in the tower silhouette.',
                      P: 'Find the same diagonal in two different surfaces.',
                      K: 'Let the paving line become a ripple in sand.',
                      S: 'Match the seam to the edge of the sail.',
                    }[idea.id]}</small
                  >{/if}</span
              >
              <input
                id={'idea-' + idea.id}
                type="checkbox"
                aria-label={idea.id + ' · ' + idea.title}
                checked={selected.includes(idea.id)}
                disabled={selected.length >= 3 && !selected.includes(idea.id)}
                on:change={() => toggle(idea.id)}
              />
            </label>
          {/each}
          {#if demo}
            <details>
              <summary>Demo controls</summary>
              <label
                >Slow result <select bind:value={slow}
                  ><option value="">None</option>{#each ideas as i}<option>{i.id}</option
                    >{/each}</select
                ></label
              >
              <label
                >Fail route once <select bind:value={failRoute}
                  ><option value="">None</option>{#each ideas as i}<option>{i.id}</option
                    >{/each}</select
                ></label
              >
            </details>
          {/if}
          <div class="dock" use:fitSelectionDock>
            <div class="spread">
              <strong aria-live="polite">{selected.length} of 3</strong>
              {#if selected.length}<button class="link" on:click={() => (selected = [])}
                  >Clear selection</button
                >{:else}Choose at least one idea.{/if}
            </div>
            {#if selected.length === 3}<small>Remove one idea to choose another.</small>{/if}
            <div class="picks">
              {#each selected as id}<button
                  title={ideas.find((i) => i.id === id)?.title}
                  aria-label={'Remove ' + id}
                  on:click={() => toggle(id)}
                  >{id} · {ideas.find((i) => i.id === id)?.title} ×</button
                >{/each}
            </div>
            <button class="primary" disabled={!selected.length || planner.busy} on:click={confirm}
              >{selected.length === 1
                ? 'Analyse 1 idea'
                : selected.length
                  ? 'Analyse & compare (' + selected.length + ')'
                  : 'Analyse & compare'}</button
            >
          </div>
        {/if}
      {:else}
        <div class="spread">
          <span role="status"
            >{answers.length} of {selected.length} checked · {answers.filter((r) => r.sample)
              .length} samples ready</span
          >
          <button class="link" on:click={change}
            >{planner.busy ? 'Cancel' : 'Change selection'}</button
          >
        </div>
        {#each selected as id (id)}
          {@const idea = ideas.find((i) => i.id === id)!}
          {@const result = answers.find((r) => r.id === id)}
          <Card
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
        <summary>Demo trace</summary><output
          >{planner.trace.join(' · ') || 'No detailed work'}</output
        >
      </details>
    {/if}
  </div>
</main>
