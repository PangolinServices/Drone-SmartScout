<script lang="ts">
  import { onDestroy, onMount, tick } from 'svelte';
  import { parsePoint, bundledWalk, localEstimate, searchPlaces, indexSize, coastExample, blocked, recordedSite, metres, type SiteRecord, type Pin, type Site } from '../../lib/world/location';
  import { knownGroundRestrictionAnchor, restrictionKey, parseRestrictions, updateRestriction, groundBlock, type GroundFinding, type RestrictionBook } from '../../lib/recommendations';
  import { deviceModel, estimateWithModel, installedModelReady } from '../../lib/world/estimate';
  import Schematic from '../../lib/world/Schematic.svelte';
  import { createStudyDraft, matchesStudy, isSubject, prepareSelection, subjects, treatments, type Prepared, type StudyDraft } from '../../lib/world/creative';

  type Stage = 'pins'|'explore'|'choose'|'compare';
  let stage:Stage='pins', draft:StudyDraft|undefined, subject='', chosen:string[]=[], prepared:readonly Prepared[]=[];
  let stageHeading:HTMLHeadingElement|undefined;
  async function enter(next:Stage){stage=next;await tick();stageHeading?.focus();}
  function discardStudy(){draft=undefined;subject='';chosen=[];prepared=[];stage='pins';}
  function checkDraft(){
    // Re-read local, already granted site reports at each consequential action.
    // Unknown site facts can only yield this creative study, not field guidance.
    const issue=refreshBook();
    if(issue||blocked(site)||!matchesStudy(draft,rev,a,b)){discardStudy();return false;}
    return true;
  }
  function startStudy(){
    if(!a||!b||blocked(site)||refreshBook())return;
    clearEvidence();
    draft=createStudyDraft(rev,a,b);void enter('explore');
  }
  function exploreTreatments(){
    if(stage!=='explore'||!isSubject(subject)||!checkDraft())return;
    chosen=[];prepared=[];void enter('choose');
  }
  function compareStudies(){
    if(stage!=='choose'||!checkDraft())return;
    const picks=prepareSelection(chosen,subject);
    if(!picks)return;
    prepared=picks;
    void enter('compare');
  }
  function editStudy(){
    if(!checkDraft())return;
    chosen=[];prepared=[];void enter('explore');
  }
  function changePins(){discardStudy();void thenFocusPins();}
  async function thenFocusPins(){await tick();stageHeading?.focus();}

  type Role = 'start'|'subject';
  let role: Role='start', a: Pin|undefined, b: Pin|undefined, q='', lat='', lon='', note='', site: Site='unknown';
  let modelState: 'unavailable'|'checking'|'ready'='unavailable', probeId=0;
  let siteRecords: SiteRecord[]=[];
  let book:RestrictionBook={}, storageFailed=false;
  let ai: number|undefined, busy=false, err='', rev=0, controller:AbortController|undefined;
  $: results=searchPlaces(q);
  const known = (a:Pin|undefined,b:Pin|undefined) => [...new Set([knownGroundRestrictionAnchor(a),knownGroundRestrictionAnchor(b)].filter((k):k is string=>!!k))];
  const sharedReason = (keys:string[], store:RestrictionBook, failed:boolean) => (failed&&keys.length?'Local restriction records are unavailable for this known site.':undefined) || keys.map(k=>groundBlock(store[k]?.ground)).find(Boolean);
  $: keys=known(a,b);
  $: shared=sharedReason(keys,book,storageFailed);
  $: withheld=blocked(site)||!!shared;
  $: walk=!withheld&&a&&b?bundledWalk(a,b):undefined;
  $: fallback=!withheld&&!walk&&a&&b?localEstimate(a,b):undefined;
  $: void probeModel(fallback,withheld);
  async function probeModel(range:unknown, deny:boolean){
    const req=++probeId; modelState='unavailable';if(!range||deny||typeof window==='undefined')return;
    modelState='checking';const ok=await installedModelReady(deviceModel());if(req===probeId)modelState=ok?'ready':'unavailable';
  }
  function refreshBook(){
    try {book=parseRestrictions(localStorage.getItem(restrictionKey));storageFailed=false;}catch{storageFailed=true;}
    const issue=sharedReason(known(a,b),book,storageFailed);
    if(issue){
      const wasStudy=stage!=='pins';clearEvidence();
      if(wasStudy){note='Study closed because a site restriction was recorded.';void thenFocusPins();}
    }
    return issue;
  }
  function applyKnown(key:string){
    if(!known(a,b).includes(key)||!blocked(site))return;
    refreshBook();if(storageFailed){note='Local records unavailable; this report only applies in this open study.';return;}
    const next=updateRestriction(book,key,{...book[key],ground:site as GroundFinding});
    try{localStorage.setItem(restrictionKey,JSON.stringify(next));book=next;note='Restriction saved on this device for the selected mapped site. No pin coordinates were stored.';}catch{storageFailed=true;note='Could not save this report. It remains active in this study.';}
    clearEvidence();
  }
  function clearEvidence(){rev++;controller?.abort();busy=false;ai=undefined;err='';discardStudy();}
  function setPin(pin:Pin){clearEvidence(); if(role==='start') a=pin; else b=pin; site=recordedSite(siteRecords,a,b); note=(role==='start'?'Start':'Subject')+' set: '+pin.name+'.';lat='';lon='';q=''; if(role==='start'&&!b)role='subject';}
  function useCoords(){const p=parsePoint(lat,lon);if(!p){note='Enter both decimal coordinates: latitude −90 to 90 and longitude −180 to 180.';return;}setPin({...p,name:'Coordinate pin'});}
  function mapClick(e:MouseEvent){if(e.detail===0){note='Use the labelled coordinate fields below to place a precise pin with the keyboard.'; return;}const rect=(e.currentTarget as HTMLButtonElement).getBoundingClientRect();const x=Math.max(0,Math.min(1,(e.clientX-rect.left)/rect.width)),y=Math.max(0,Math.min(1,(e.clientY-rect.top)/rect.height));setPin({lat:+(90-y*180).toFixed(5),lon:+(x*360-180).toFixed(5),name:'Overview pin'});}
  function demo(){clearEvidence();a={...coastExample[0],name:'Paved footway start',country:'Poland'};b={...coastExample[1],name:'End of mapped sand path',country:'Poland'};site=recordedSite(siteRecords,a,b);note='Loaded the mapped coastal example in Krynica Morska.';}
  function changeSite(e:Event){
    const choice=(e.currentTarget as HTMLSelectElement).value as Site;
    if(!a||!b)return;
    if(blocked(choice)){
      siteRecords=[...siteRecords.filter(r=>metres(a!,r.pin)>1&&metres(b!,r.pin)>1),{pin:a,finding:choice},{pin:b,finding:choice}];
      site=choice;
    }else if(blocked(recordedSite(siteRecords,a,b))){
      site=recordedSite(siteRecords,a,b);(e.currentTarget as HTMLSelectElement).value=site;note='A previous restriction still applies to a selected pin. Correct the report explicitly if it was inaccurate.';
    }else site=choice;
    clearEvidence();
  }
  function correctReport(){
    if(!a||!b||!blocked(site))return;
    if(!window.confirm('Remove the restriction report for these selected pins? Do this only if you have corrected the underlying report. Access will revert to unverified.'))return;
    siteRecords=siteRecords.filter(r=>metres(a!,r.pin)>1&&metres(b!,r.pin)>1);site='unknown';clearEvidence();note='Restriction report corrected. No access is inferred.';
  }
  async function check(){
    if(!a||!b||!fallback||blocked(site)||busy||modelState!=='ready'||refreshBook())return;
    controller?.abort();controller=new AbortController();const own=controller, generation=rev;busy=true;err='';
    const timer=setTimeout(()=>own.abort(),12000);
    try {const n=await estimateWithModel(deviceModel(),fallback,own.signal);if(!refreshBook()&&rev===generation&&!own.signal.aborted)ai=n;
    }catch(e){if(rev===generation)err=own.signal.aborted?'The check timed out. No verified route or new AI result was added.':e instanceof Error?e.message:'Source unavailable.';}
    finally{clearTimeout(timer);if(rev===generation)busy=false;}
  }
  let offlineStatus='Not yet cached on this device.';
  onMount(()=>{refreshBook();const storage=(e:StorageEvent)=>{if(e.key===restrictionKey||e.key===null)refreshBook();};window.addEventListener('storage',storage);window.addEventListener('pageshow',refreshBook);window.addEventListener('focus',refreshBook);
    if(import.meta.env.PROD && 'serviceWorker' in navigator){navigator.serviceWorker.register('/service-worker.js',{type:'module'}).then(()=>navigator.serviceWorker.ready).then(()=>offlineStatus='Offline shell ready on this device.').catch(()=>offlineStatus='Offline shell unavailable.');}return()=>{window.removeEventListener('storage',storage);window.removeEventListener('pageshow',refreshBook);window.removeEventListener('focus',refreshBook);};});
  onDestroy(()=>controller?.abort());
</script>
<svelte:head><title>World location study · Drone SmartScout</title><meta name="description" content="Pick a worldwide location and distinguish mapped walking from a rough planning estimate."/></svelte:head>
<div class="world">
  <header><a href="/">← Back to Explore</a><span>Drone SmartScout <b>/</b> Field atlas</span></header>
  <main>
        {#if stage!=='pins' && draft && !withheld}
      <button class="quiet" type="button" on:click={changePins}>← Change pins</button>
      <div class="eyebrow stage">World / {stage==='compare'?'Compare':'Explore'}</div>
      <h1 tabindex="-1" bind:this={stageHeading}>{stage==='explore'?'Explore a ground study':stage==='choose'?'Choose treatments':'Compare ground studies'}</h1>
      <p class="study-only">Creative only. No route or access guidance.</p>
      <p class="lede">A schematic composition study, not an image of the pin, a permission check, or an outing plan. These pins and choices stay in this open tab.</p>
      <p class="note">Local laws and site restrictions still apply. You are responsible for checking and complying with them.</p>
      {#if stage==='explore'}
        <label for="creative-subject">Ordinary subject</label>
        <select id="creative-subject" bind:value={subject}>
          <option value="">Choose what you would like to frame</option>
          {#each Object.entries(subjects) as [key,title]}<option value={key}>{title}</option>{/each}
        </select>
        <p><button class="primary" type="button" disabled={!subject} on:click={exploreTreatments}>Explore treatments</button></p>
      {:else if stage==='choose'}
        <div class="treatments">
          {#each treatments as idea}
            <label class="treatment"><input type="checkbox" bind:group={chosen} value={idea.id}/><span><b>{idea.title}</b><small>{idea.synopsis}</small></span></label>
          {/each}
        </div>
        <p>Only selected treatments get a 15-second schematic preview.</p>
        <button type="button" on:click={editStudy}>Edit subject</button>
        <button class="primary" type="button" disabled={!chosen.length} on:click={compareStudies}>Analyse &amp; compare ({chosen.length})</button>
      {:else}
        <p><button type="button" on:click={editStudy}>Edit subject or choices</button></p>
        <div class="treatments">
          {#each prepared as result (result.id)}<Schematic prepared={result} mayPlay={checkDraft}/>{/each}
        </div>
      {/if}
    {:else}
      <div class="eyebrow">01 / Ground scouting</div><h1 tabindex="-1" bind:this={stageHeading}>World location study</h1>
    <p class="lede">Pick a start and a subject anywhere on Earth. A pin is a place to investigate, not proof that you can walk there or photograph it.</p>
    <div class="grid"><section aria-label="Location picker">
      <fieldset><legend>Place a pin for</legend><label><input type="radio" bind:group={role} value="start"/> A · Start</label><label><input type="radio" bind:group={role} value="subject"/> B · Subject</label></fieldset>
      <button type="button" class="map" on:click={mapClick} aria-label="World overview: click to place the selected pin; use coordinate fields for precision">
        {#if a}<span class="pin" style={'left:'+((a.lon+180)/360*100)+'%;top:'+((90-a.lat)/180*100)+'%'}>A</span>{/if}
        {#if b}<span class="pin second" style={'left:'+((b.lon+180)/360*100)+'%;top:'+((90-b.lat)/180*100)+'%'}>B</span>{/if}
      </button>
      <small>World overview, not a street map. {offlineStatus} Made with <a href="https://www.naturalearthdata.com/about/terms-of-use/" rel="noreferrer">Natural Earth</a>.</small>
      <label for="loc-query">Find a town or city</label><input id="loc-query" placeholder="e.g. Kyoto" bind:value={q} autocomplete="off"/>
      {#if q.trim().length>=2}<div class="matches">
        {#each results as r}<button on:click={()=>setPin({...r,name:r.name+', '+r.country})}>{r.name} <small>{r.country}</small></button>{:else}<span>No match in the offline index. Use coordinates or the map.</span>{/each}
      </div>{/if}
      <small>Partial offline index of {indexSize.toLocaleString('en-US')} places. Results are city points, not addresses.</small>
      <form on:submit|preventDefault={useCoords}><div class="pair"><label>Latitude<input bind:value={lat} placeholder="−90 to 90" inputmode="text" /></label><label>Longitude<input bind:value={lon} placeholder="−180 to 180" inputmode="text"/></label></div><button>Use exact coordinates</button></form>
      <div role="status">{note}</div>
    </section>
    <section class="study" aria-label="Walk study"><div class="eyebrow">02 / Walking evidence</div><h2>Between your pins</h2>
      <dl>{#each [['A · Start',a],['B · Subject',b]] as item}<dt>{item[0]}</dt><dd>{#if typeof item[1]==='object'}{item[1].name}<small>{item[1].lat.toFixed(5)}, {item[1].lon.toFixed(5)} · {item[1].country ? 'Place record: '+item[1].country : 'Jurisdiction unverified'}</small>{:else}Not set{/if}</dd>{/each}</dl>
      <button class="quiet" on:click={demo}>Try a mapped coastal walk</button>
      {#if a&&b}<label for="site">What do you know about these sites?</label>
        <select id="site" value={site} on:change={changeSite}><option value="unknown">Access and photography not checked</option><option value="no-known-block">No restriction known to me</option><option value="military-or-restricted">Military or restricted site</option><option value="photography-forbidden">Photography prohibited</option><option value="access-closed">Closed or private access</option></select>
        {#if withheld}<div class="evidence stop"><strong>Ground study withheld</strong><p>{shared || 'A reported restriction rules out recommendations here. Replace both affected pins to study another site.'}</p>{#if blocked(site)&&!shared}<button on:click={correctReport}>Correct this restriction report</button>{/if}
        {#if shared}<small>Review recorded site restrictions in Explore. Changing the other pin does not remove a known site report.</small>{/if}
        {#if blocked(site)}{#each keys as key}{#if book[key]?.ground!==site}<button on:click={()=>applyKnown(key)}>Apply report to {key} on this device</button>{/if}{/each}{/if}</div>
        {:else if walk}<div class="evidence"><strong>Mapped pedestrian route</strong><p>{walk.metres.toLocaleString('en-US')} m along the mapped path · approximately {walk.minutes} min one way.</p>
          <small>{walk.source}. Endpoints matched within {walk.nearMetres} m. <a href="https://www.openstreetmap.org/copyright" rel="noreferrer">© OpenStreetMap contributors</a>. Estimated time, not measured walking time.</small></div>
        {:else if fallback}<div class="evidence"><strong>Unmapped · planning estimate only</strong>
          <p>Direct separation: {Math.round(fallback.direct).toLocaleString('en-US')} m. If a walkable connection exists: illustrative allowance {fallback.lo}–{fallback.hi} min one way.</p>
          <small>Calculated locally, not AI. Assumes 1.25–1.8× direct distance and 50–75 m/min. No mapped pedestrian path is available in this study; the real trip may take much longer or be impossible. No directions or return-time guarantee.</small>
          {#if ai!==undefined}<p><b>Approximated by AI:</b> {ai} min one way for budgeting only. The on-device model used distance and the assumed range, not street or terrain data.</p>{/if}
          {#if modelState==='ready'}<button disabled={busy} on:click={check}>Try installed on-device AI</button><small>Uses an already-installed model. No names or coordinates are sent.</small>
          {:else}<small>{modelState==='checking'?'Checking whether an on-device model is already installed.':'On-device AI unavailable here. Nothing was downloaded.'}</small>{/if}
          <small>No online walking service is connected. These pins stay on this device.</small>
          {#if busy}<p role="status">Checking…</p>{/if}{#if err}<p role="alert">{err}</p>{/if}
        </div>{:else}<div class="evidence"><strong>No short-walk estimate</strong><p>The pins coincide or are more than 15 km apart. Choose two distinct nearby points. Both worldwide locations remain selected.</p></div>{/if}
        {#if !withheld}<p><button class="primary" type="button" on:click={startStudy}>Build a ground study from these pins</button></p><p class="note">This ground-only study does not check airspace. DroneTower covers Poland only. Elsewhere, you must check and comply with the applicable local laws and requirements. A manual pin does not establish a jurisdiction.</p><p class="note">Study only. Check actual paths, public access, posted photography rules and local conditions. No site or airspace approval is inferred. Times here are durations, not a departure time in your device’s time zone.</p>{/if}
      {:else}<p class="empty">Add both pins to compare walking evidence.</p>{/if}
    </section></div>
    {/if}
  </main>
</div>
<p class="world-print">This worldwide location study is not a field guide. Return to the app to review current source and site restrictions.</p>
<style>
.world-print{display:none}@media print{.world{display:none!important}.world-print{display:block;color:black}}
:global(body){margin:0}.world{background:#fcf9f1;color:#162946;min-height:100vh;font:16px/1.48 'Avenir Next','Helvetica Neue',Arial,sans-serif}.world *{box-sizing:border-box}.world main{display:block;min-height:0}.world header,.world main{max-width:1180px;margin:auto;padding:20px clamp(16px,4vw,48px)}.world header{display:flex;justify-content:space-between;border-bottom:1px solid #d5ccba}.world header span{font-size:.87rem}.world header b,.eyebrow,.world a{color:#2247ad}.eyebrow{font:bold .73rem/1.5 monospace;text-transform:uppercase;letter-spacing:.13em}.world h1,.world h2{line-height:1.04;letter-spacing:-.05em}.world h1{font-size:clamp(2.6rem,6vw,4.7rem);margin:.1em 0}.world h2{font-size:2rem;margin:.25em 0}.lede{max-width:62ch}.grid{display:grid;grid-template-columns:1.35fr 1fr;gap:clamp(16px,3vw,40px);margin-top:22px}.world section{min-width:0}.study{border-left:1px solid #d5ccba;padding-left:clamp(16px,3vw,32px)}.world fieldset{margin:0 0 12px;border:0;padding:0;display:flex;gap:16px}.world legend,.world label,.world dt{font-weight:650}.world label:not(fieldset label){display:block;margin:16px 0 3px}.world button,.world input:not([type=radio]),.world select{max-width:100%;min-height:44px;border:1px solid #8490a2;background:#fffdf8;color:#142d57;border-radius:6px;padding:8px 11px;font:inherit}.world button{cursor:pointer;font-weight:650}.world button:disabled{opacity:.6;cursor:wait}.world input:not([type=radio]),.world select{width:100%}.world .map{display:block;position:relative;width:100%;aspect-ratio:2;background:#d7e6ea url('/world/land.svg') center/100% 100% no-repeat;border-radius:0;overflow:hidden;padding:0;cursor:crosshair}.pin{position:absolute;background:#153fa7;color:white;padding:2px 6px;border-radius:100%;transform:translate(-50%,-50%);font:700 .75rem/1.4 sans-serif}.pin.second{background:#734519}.pair{display:grid;grid-template-columns:1fr 1fr;gap:8px}.world form button{margin:8px 0}.world small{display:block;font-size:.81rem;line-height:1.4;color:#495767;margin:4px 0}.world dd{margin:0 0 10px}.world dt{font-size:.8rem;color:#495767}.world .quiet{font-size:.86rem}.matches{display:grid;gap:3px}.matches button{text-align:left}.matches small{display:inline}.evidence,.empty{background:#e8eee8;border-left:4px solid #466a57;padding:15px;margin-top:16px}.stop{background:#f8eadd;border-color:#945536}.note{font-size:.9rem}.evidence button{margin-top:10px}.world :focus-visible{outline:3px solid #2354ce;outline-offset:3px}.world small a{color:inherit}.stage{margin-top:22px}.study-only{border-left:4px solid #b77c47;background:#f2e7d2;padding:10px 12px;font-weight:650;max-width:62ch}.treatments{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px;margin:18px 0}.world .treatment{display:flex;gap:8px;align-items:center;margin:0;padding:16px;border:1px solid #bfc9d3;border-radius:7px;cursor:pointer;min-height:56px}.world .primary{background:#2445a3;color:white}.world #creative-subject{width:min(100%,36em)}@media(max-width:720px){.grid,.treatments{grid-template-columns:1fr}.study{border-left:0;border-top:1px solid #d5ccba;padding:14px 0}.world header span{font-size:.73rem}}
</style>
