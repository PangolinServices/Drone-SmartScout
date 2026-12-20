<script lang="ts">
  import { replaceState } from '$app/navigation';
  import { page } from '$app/state';
  import { worldLanguage, words, decimalCoordinate, displayNumber, resultCount, type CopyKey, type WorldLanguage } from '../../lib/world/language';
  import { onDestroy, onMount, tick } from 'svelte';
  import { parsePoint, bundledWalk, localEstimate, searchPlaces, listedName, listedCountry, indexSize, coastExample, blocked, recordedSite, metres, type SiteRecord, type Pin, type Site } from '../../lib/world/location';
  import { knownGroundRestrictionAnchor, restrictionKey, parseRestrictions, updateRestriction, groundBlock, type GroundFinding, type RestrictionBook } from '../../lib/recommendations';
  import WalkingTrack from '../../lib/world/WalkingTrack.svelte';
  import { nearRecordedWalk, type ImportedWalk } from '../../lib/world/walking-track';
  import { reportedGroundNodes } from '../../lib/recommendations';
  import { deviceModel, estimateWithModel, installedModelReady } from '../../lib/world/estimate';
  import Schematic from '../../lib/world/Schematic.svelte';
  import { createStudyDraft, matchesStudy, isSubject, prepareSelection, subjects, treatments, type Prepared, type StudyDraft } from '../../lib/world/creative';

  let lang:WorldLanguage='en';
  $: t=(key:CopyKey,values:Record<string,string|number>={})=>words(lang,key,values);
  $: if(typeof document!=='undefined') document.documentElement.lang=lang;
  function chooseLanguage(next:WorldLanguage){
    const url=new URL(location.href);
    if(next==='pl')url.searchParams.set('lang','pl');else url.searchParams.delete('lang');
    replaceState(url,page.state);lang=next;
  }
  const pinAliases:Record<string,CopyKey>={'Coordinate pin':'coordName','Overview pin':'mapName','Paved footway start':'coastA','End of mapped sand path':'coastB'};
  const pinLabel=(p:Pin,locale:WorldLanguage)=>{
    if(Object.hasOwn(pinAliases,p.name)) return words(locale,pinAliases[p.name]);
    const country=p.country;
    if(country && p.name.endsWith(', '+country)) {
      return listedName({name:p.name.slice(0,-(country.length+2)),country},locale)+', '+listedCountry(country,locale);
    }
    return p.name;
  };
  const reasonKeys:Record<GroundFinding,CopyKey>={'military-or-restricted':'militaryReason','photography-forbidden':'photoReason','access-closed':'accessReason'};
  let searchBox:HTMLInputElement, latInput:HTMLInputElement, lonInput:HTMLInputElement, submitted=false;
  async function pickCity(p:Pin){setPin(p);await tick();searchBox.focus();}
  type Stage = 'pins'|'explore'|'choose'|'compare';
  let stage:Stage='pins', draft:StudyDraft|undefined, subject='', chosen:string[]=[], prepared:readonly Prepared[]=[];
  let stageHeading:HTMLHeadingElement|undefined;
  async function enter(next:Stage){stage=next;await tick();stageHeading?.focus();}
  // Preview ownership is local to this mounted comparison. Each card retains its own playhead.
  let activePreview:(()=>void)|undefined;
  function stopPreview(){const stop=activePreview;activePreview=undefined;stop?.();}
  function claimPreview(stop:()=>void){if(activePreview!==stop){stopPreview();activePreview=stop;}}
  function releasePreview(stop:()=>void){if(activePreview===stop)activePreview=undefined;}
  function discardStudy(){stopPreview();draft=undefined;subject='';chosen=[];prepared=[];stage='pins';}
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
    stopPreview();chosen=[];prepared=[];void enter('explore');
  }
  function changePins(){discardStudy();void thenFocusPins();}
  async function thenFocusPins(){await tick();stageHeading?.focus();}

  type Role = 'start'|'subject';
  let role: Role='start', a: Pin|undefined, b: Pin|undefined, q='', lat='', lon='', note:CopyKey|''='', notePin:Pin|undefined, site: Site='unknown';
  let modelState: 'unavailable'|'checking'|'ready'='unavailable', probeId=0;
  let siteRecords: SiteRecord[]=[];
  let book:RestrictionBook={}, storageFailed=false;
  let ai: number|undefined, busy=false, err:CopyKey|''='', rev=0, controller:AbortController|undefined;
  $: results=searchPlaces(q,lang);
  $: latBad=submitted&&!parsePoint(decimalCoordinate(lat,lang),'0');
  $: lonBad=submitted&&!parsePoint('0',decimalCoordinate(lon,lang));
  const known = (a:Pin|undefined,b:Pin|undefined) => [...new Set([knownGroundRestrictionAnchor(a),knownGroundRestrictionAnchor(b)].filter((k):k is string=>!!k))];
  const sharedReason = (keys:string[], store:RestrictionBook, failed:boolean) => (failed&&keys.length?'storageMissing' as const:undefined) || keys.map(k=>store[k]?.ground).filter((g):g is GroundFinding=>!!groundBlock(g)).map(g=>reasonKeys[g])[0];
  $: keys=known(a,b);
  $: shared=sharedReason(keys,book,storageFailed);
  let imported:ImportedWalk|undefined, importEpoch=0;
  onMount(()=>{
    const forget=()=>{importEpoch++;imported=undefined;};
    window.addEventListener('pagehide',forget);
    return ()=>{window.removeEventListener('pagehide',forget);imported=undefined;};
  });
  const importIssue=(track:ImportedWalk|undefined, records:SiteRecord[], reports:RestrictionBook, unavailable:boolean)=>{
    if(!track)return false;
    if(unavailable)return true;
    return records.some(r=>blocked(r.finding)&&nearRecordedWalk(track,r.pin))||
      reportedGroundNodes(reports).some(p=>nearRecordedWalk(track,p));
  };
  $: withheldTrack=importIssue(imported,siteRecords,book,storageFailed);
  $: withheld=blocked(site)||!!shared||withheldTrack;
  function canImport(){return !blocked(site)&&!refreshBook();}
  function replaceTrack(next:ImportedWalk|undefined){
    imported=next;controller?.abort();controller=undefined;busy=false;ai=undefined;err='';
  }
  $: walk=!withheld&&a&&b?bundledWalk(a,b):undefined;
  $: fallback=!withheld&&!imported&&!walk&&a&&b?localEstimate(a,b):undefined;
  $: void probeModel(fallback,withheld);
  async function probeModel(range:unknown, deny:boolean){
    const req=++probeId; modelState='unavailable';if(!range||deny||typeof window==='undefined')return;
    modelState='checking';const ok=await installedModelReady(deviceModel());if(req===probeId)modelState=ok?'ready':'unavailable';
  }
  function refreshBook(){
    try {book=parseRestrictions(localStorage.getItem(restrictionKey));storageFailed=false;}catch{storageFailed=true;}
    const issue=sharedReason(known(a,b),book,storageFailed)||importIssue(imported,siteRecords,book,storageFailed);
    if(issue){
      const wasStudy=stage!=='pins';clearEvidence();
      if(wasStudy){note='revoked';void thenFocusPins();}
    }
    return issue;
  }
  function applyKnown(key:string){
    if(!known(a,b).includes(key)||!blocked(site))return;
    refreshBook();if(storageFailed){note='storageVolatile';return;}
    const next=updateRestriction(book,key,{...book[key],ground:site as GroundFinding});
    try{localStorage.setItem(restrictionKey,JSON.stringify(next));book=next;note='stored';}catch{storageFailed=true;note='storeFailed';}
    clearEvidence();
  }
  function clearEvidence(){rev++;controller?.abort();busy=false;ai=undefined;err='';discardStudy();}
  function setPin(pin:Pin){imported=undefined;clearEvidence(); if(role==='start') a=pin; else b=pin; site=recordedSite(siteRecords,a,b); note=role==='start'?'setStart':'setEnd';notePin=pin;submitted=false;lat='';lon='';q=''; if(role==='start'&&!b)role='subject';}
  async function useCoords(){submitted=true;const p=parsePoint(decimalCoordinate(lat,lang),decimalCoordinate(lon,lang));if(!p){note='badCoords';await tick();(latBad?latInput:lonInput).focus();return;}setPin({...p,name:'Coordinate pin'});}
  function mapClick(e:MouseEvent){if(e.detail===0){note='keyboardMap'; return;}const rect=(e.currentTarget as HTMLButtonElement).getBoundingClientRect();const x=Math.max(0,Math.min(1,(e.clientX-rect.left)/rect.width)),y=Math.max(0,Math.min(1,(e.clientY-rect.top)/rect.height));setPin({lat:+(90-y*180).toFixed(5),lon:+(x*360-180).toFixed(5),name:'Overview pin'});}
  function demo(){imported=undefined;clearEvidence();submitted=false;a={...coastExample[0],name:'Paved footway start',country:'Poland'};b={...coastExample[1],name:'End of mapped sand path',country:'Poland'};site=recordedSite(siteRecords,a,b);note='loaded';}
  function changeSite(e:Event){
    const choice=(e.currentTarget as HTMLSelectElement).value as Site;
    if(!a||!b)return;
    if(blocked(choice)){
      siteRecords=[...siteRecords.filter(r=>metres(a!,r.pin)>1&&metres(b!,r.pin)>1),{pin:a,finding:choice},{pin:b,finding:choice}];
      site=choice;
    }else if(blocked(recordedSite(siteRecords,a,b))){
      site=recordedSite(siteRecords,a,b);(e.currentTarget as HTMLSelectElement).value=site;note='previous';
    }else site=choice;
    if(blocked(site))imported=undefined;
    clearEvidence();
  }
  function correctReport(){
    if(!a||!b||!blocked(site))return;
    if(!window.confirm(t('confirmCorrection')))return;
    siteRecords=siteRecords.filter(r=>metres(a!,r.pin)>1&&metres(b!,r.pin)>1);site='unknown';clearEvidence();note='corrected';
  }
  async function check(){
    if(!a||!b||!fallback||blocked(site)||busy||modelState!=='ready'||refreshBook())return;
    controller?.abort();controller=new AbortController();const own=controller, generation=rev;busy=true;err='';
    const timer=setTimeout(()=>own.abort(),12000);
    try {const n=await estimateWithModel(deviceModel(),fallback,own.signal);if(!refreshBook()&&rev===generation&&!own.signal.aborted)ai=n;
    }catch(e){if(controller===own&&rev===generation)err=own.signal.aborted?'timeout':e instanceof Error && e.message===words('en','modelBad')?'modelBad':e instanceof Error && e.message===words('en','noReady')?'noReady':'modelError';}
    finally{clearTimeout(timer);if(controller===own&&rev===generation)busy=false;}
  }
  let ready=false, offlineStatus:CopyKey='cachedWait';
  onMount(()=>{lang=worldLanguage(new URL(location.href).searchParams.get('lang'));refreshBook();const storage=(e:StorageEvent)=>{if(e.key===restrictionKey||e.key===null)refreshBook();};window.addEventListener('storage',storage);window.addEventListener('pageshow',refreshBook);window.addEventListener('focus',refreshBook);ready=true;
    if(import.meta.env.PROD && 'serviceWorker' in navigator){navigator.serviceWorker.register('/service-worker.js',{type:'module'}).then(()=>navigator.serviceWorker.ready).then(()=>offlineStatus='cached').catch(()=>offlineStatus='cacheFailed');}return()=>{window.removeEventListener('storage',storage);window.removeEventListener('pageshow',refreshBook);window.removeEventListener('focus',refreshBook);};});
  onDestroy(()=>{stopPreview();controller?.abort();if(typeof document!=='undefined')document.documentElement.lang='en';});
</script>
<svelte:head>
  <title>{t('title')} · Drone SmartScout</title>
  <meta name="description" content={t('description')}/>
</svelte:head>
<div class="world" lang={lang}>
  <header>
    <a href={lang==='pl'?'/?lang=pl':'/'}>{t('back')}</a>
    <span>Drone SmartScout <b>/</b> {t('brand')}</span>
    <div role="group" aria-label={t('language')} class="language">
      <button disabled={!ready} lang="en" aria-pressed={lang==='en'} on:click={()=>chooseLanguage('en')}>English</button>
      <button disabled={!ready} lang="pl" aria-pressed={lang==='pl'} on:click={()=>chooseLanguage('pl')}>Polski</button>
    </div>
  </header>
  <main>
    {#if !ready}<p role="status" class="note"><span lang="en">{words('en','starting')}</span> <span lang="pl">{words('pl','starting')}</span></p>{/if}
    {#if stage!=='pins' && draft && !withheld}
      <button class="quiet" type="button" on:click={changePins}>{t('changePins')}</button>
      <div class="eyebrow stage">{t('world')} / {t(stage==='compare'?'compare':'explore')}</div>
      <h1 tabindex="-1" bind:this={stageHeading}>{t(stage==='explore'?'studyTitle':stage==='choose'?'chooseTitle':'compareTitle')}</h1>
      <p class="study-only">{t('creativeOnly')}</p>
      <p class="lede">{t('schematicStudy')}</p>
      <p class="note">{t('localLaw')}</p>
      {#if stage==='explore'}
        <label for="creative-subject">{t('subject')}</label>
        <select id="creative-subject" bind:value={subject}>
          <option value="">{t('pickSubject')}</option>
          {#each Object.keys(subjects) as key}
            {#if isSubject(key)}<option value={key}>{t(key)}</option>{/if}
          {/each}
        </select>
        <p><button class="primary" type="button" disabled={!subject} on:click={exploreTreatments}>{t('showTreatments')}</button></p>
      {:else if stage==='choose'}
        <div class="treatments">
          {#each treatments as idea}
            <label class="treatment"><input type="checkbox" bind:group={chosen} value={idea.id}/><span><b>{t(idea.id)}</b><small>{t(idea.id==='W1'?'W1desc':'W2desc')}</small></span></label>
          {/each}
        </div>
        <p>{t('onlySelected')}</p>
        <button type="button" on:click={editStudy}>{t('editSubject')}</button>
        <button class="primary" type="button" disabled={!chosen.length} on:click={compareStudies}>{t('analyse',{n:chosen.length})}</button>
      {:else}
        <p><button type="button" on:click={editStudy}>{t('editChoices')}</button></p>
        <div class="treatments">
          {#each prepared as result (result.id)}<Schematic prepared={result} mayPlay={checkDraft} {claimPreview} {releasePreview} {lang}/>{/each}
        </div>
      {/if}
    {:else}
      <div class="eyebrow">{t('groundScouting')}</div>
      <h1 tabindex="-1" bind:this={stageHeading}>{t('title')}</h1>
      <p class="lede">{t('intro')}</p>
      <div class="grid"><section aria-label={t('picker')}>
        <fieldset disabled={!ready}><legend>{t('placePin')}</legend><label><input type="radio" bind:group={role} value="start"/> {t('start')}</label><label><input type="radio" bind:group={role} value="subject"/> {t('end')}</label></fieldset>
        <button disabled={!ready} type="button" class="map" on:click={mapClick} aria-label={t('map')}>
          {#if a}<span class="pin" style={'left:'+((a.lon+180)/360*100)+'%;top:'+((90-a.lat)/180*100)+'%'}>A</span>{/if}
          {#if b}<span class="pin second" style={'left:'+((b.lon+180)/360*100)+'%;top:'+((90-b.lat)/180*100)+'%'}>B</span>{/if}
        </button>
        <small>{t('overview')} {t(offlineStatus)} {t('mapCredit')} <a href="https://www.naturalearthdata.com/about/terms-of-use/" rel="noreferrer">Natural Earth</a>.</small>
        <label for="loc-query">{t('findCity')}</label><input disabled={!ready} id="loc-query" placeholder={t('cityPlaceholder')} bind:this={searchBox} bind:value={q} autocomplete="off"/>
        <div role="status" class:sr-only={q.trim().length<2||results.length>0}>{q.trim().length<2?'':results.length?resultCount(results.length,lang):t('noMatch')}</div>
        {#if q.trim().length>=2 && results.length}<div class="matches">
          {#each results as r}<button on:click={()=>pickCity({...r,name:r.name+', '+r.country})}>{listedName(r,lang)} <small lang={r.country==='Poland'?lang:'en'}>{listedCountry(r.country,lang)}</small></button>{/each}
        </div>{/if}
        <small>{t('index',{n:displayNumber(indexSize,lang)})}</small>
        <form on:submit|preventDefault={useCoords}>
          <div class="pair"><div><label for="latitude">{t('lat')}</label><input disabled={!ready} id="latitude" bind:this={latInput} bind:value={lat} aria-invalid={latBad?'true':undefined} aria-describedby={latBad?'latitude-error':undefined} placeholder={t('latHint')} inputmode="text"/>
            {#if latBad}<small id="latitude-error">{t('latError')}</small>{/if}</div>
            <div><label for="longitude">{t('lon')}</label><input disabled={!ready} id="longitude" bind:this={lonInput} bind:value={lon} aria-invalid={lonBad?'true':undefined} aria-describedby={lonBad?'longitude-error':undefined} placeholder={t('lonHint')} inputmode="text"/>
            {#if lonBad}<small id="longitude-error">{t('lonError')}</small>{/if}</div></div>
          <button disabled={!ready} type="submit">{t('coords')}</button>
        </form>
        <div role="status">{note?t(note,{site:notePin?pinLabel(notePin,lang):''}):''}</div>
      </section>
      <section class="study" aria-label={t('walkStudy')}><div class="eyebrow">{t('walkEvidence')}</div><h2>{t('between')}</h2>
        <dl>{#each [a,b] as pin,i}<dt>{t(i===0?'start':'end')}</dt>
          <dd>{#if pin}{pinLabel(pin,lang)}<small>{displayNumber(pin.lat,lang,5)}{lang==='pl'?'; ':', '}{displayNumber(pin.lon,lang,5)} · {#if pin.country}{t('sourceCountry')} <span lang={pin.country==='Poland'?lang:'en'}>{listedCountry(pin.country,lang)}</span>{:else}{t('unknownCountry')}{/if}</small>{:else}{t('notSet')}{/if}</dd>
        {/each}</dl>
        <button disabled={!ready} class="quiet" on:click={demo}>{t('coastDemo')}</button>
        {#if a&&b}<label for="site">{t('siteQuestion')}</label>
          <select id="site" value={site} on:change={changeSite}>
            {#each ['unknown','no-known-block','military-or-restricted','photography-forbidden','access-closed'] as finding}<option value={finding}>{t(finding as Site)}</option>{/each}
          </select>
          {#if !withheld}{#key rev+':'+importEpoch}
            <WalkingTrack {lang} {a} {b} walk={imported} allowed={canImport} change={replaceTrack}/>
          {/key}{/if}
          {#if withheld}<div class="evidence stop"><strong>{t('withheld')}</strong><p>{withheldTrack&&!shared&&!blocked(site)?(lang==='pl'?'Nie można wykluczyć zgłoszonego ograniczenia na przebiegu śladu.':'A reported restriction along this track cannot be ruled out.'):t(shared||'blocked')}</p>
            {#if withheldTrack}<button type="button" on:click={()=>replaceTrack(undefined)}>{lang==='pl'?'Usuń wczytany ślad':'Forget imported track'}</button>{/if}
            {#if blocked(site)&&!shared}<button on:click={correctReport}>{t('correct')}</button>{/if}
            {#if shared}<small>{t('sharedBlock')}</small>{/if}
            {#if blocked(site)}{#each keys as key}{#if book[key]?.ground!==site}<button on:click={()=>applyKnown(key)}>{t('apply',{site:key})}</button>{/if}{/each}{/if}</div>
          {:else if imported}<!-- The local track component displays this evidence, not the fallback. -->
          {:else if walk}<div class="evidence"><strong>{t('mapped')}</strong><p>{t('mappedLength',{n:displayNumber(walk.metres,lang),minutes:displayNumber(walk.minutes,lang)})}</p>
            <small>{t('mappedSource')} · {walk.revision}. {t('near',{n:walk.nearMetres})} <a href="https://www.openstreetmap.org/copyright" rel="noreferrer">© OpenStreetMap contributors</a>. {t('estimatedTime')}</small></div>
          {:else if fallback}<div class="evidence"><strong>{t('unmapped')}</strong><p>{t('straight',{n:displayNumber(fallback.direct,lang),lo:fallback.lo,hi:fallback.hi})}</p>
            <small>{t('math')}</small>
            {#if ai!==undefined}<p><b>{t('aiLabel')}</b> {t('aiTime',{n:ai})}</p>{/if}
            {#if modelState==='ready'}<button disabled={busy} on:click={check}>{t('useAI')}</button><small>{t('aiPrivacy')}</small>
            {:else}<small>{t(modelState==='checking'?'aiChecking':'noAI')}</small>{/if}
            <small>{t('noService')}</small>
            {#if busy}<p role="status">{t('checking')}</p>{/if}{#if err}<p role="alert">{t(err)}</p>{/if}
          </div>{:else}<div class="evidence"><strong>{t('noEstimate')}</strong><p>{t('tooFar')}</p></div>{/if}
          {#if !withheld}<p><button class="primary" type="button" on:click={startStudy}>{t('build')}</button></p><p class="note">{t('aviation')}</p><p class="note">{t('fieldNote')}</p>{/if}
        {:else}<p class="empty">{t('empty')}</p>{/if}
      </section></div>
    {/if}
  </main>
</div>
<p class="world-print" lang={lang}>{t('print')}</p>
<style>
.world header{align-items:center;gap:12px;flex-wrap:wrap}.world header .language{display:flex;gap:4px}.world header .language button{min-height:44px;padding:4px 10px}.language button[aria-pressed=true]{border:2px solid #2247ad;color:#16378e;font-weight:750}.sr-only{position:absolute;width:1px;height:1px;margin:-1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}.world input[aria-invalid=true]{border-color:#924522}.world #latitude-error,.world #longitude-error{color:#753814}

.world-print{display:none}@media print{.world{display:none!important}.world-print{display:block;color:black}}
:global(body){margin:0}.world{background:#fcf9f1;color:#162946;min-height:100vh;font:16px/1.48 'Avenir Next','Helvetica Neue',Arial,sans-serif}.world *{box-sizing:border-box}.world main{display:block;min-height:0}.world header,.world main{max-width:1180px;margin:auto;padding:20px clamp(16px,4vw,48px)}.world header{display:flex;justify-content:space-between;border-bottom:1px solid #d5ccba}.world header span{font-size:.87rem}.world header b,.eyebrow,.world a{color:#2247ad}.eyebrow{font:bold .73rem/1.5 monospace;text-transform:uppercase;letter-spacing:.13em}.world h1,.world h2{overflow-wrap:anywhere;line-height:1.04;letter-spacing:-.05em}.world h1{font-size:clamp(2.6rem,6vw,4.7rem);margin:.1em 0}.world h2{font-size:2rem;margin:.25em 0}.lede{max-width:62ch}.grid{display:grid;grid-template-columns:1.35fr 1fr;gap:clamp(16px,3vw,40px);margin-top:22px}.world section{min-width:0}.study{border-left:1px solid #d5ccba;padding-left:clamp(16px,3vw,32px)}.world fieldset{margin:0 0 12px;border:0;padding:0;display:flex;gap:16px}.world legend,.world label,.world dt{font-weight:650}.world label:not(fieldset label){display:block;margin:16px 0 3px}.world button,.world input:not([type=radio]),.world select{max-width:100%;min-height:44px;border:1px solid #8490a2;background:#fffdf8;color:#142d57;border-radius:6px;padding:8px 11px;font:inherit}.world button{cursor:pointer;font-weight:650}.world button:disabled{opacity:.6;cursor:wait}.world input:not([type=radio]),.world select{width:100%}.world .map{display:block;position:relative;width:100%;aspect-ratio:2;background:#d7e6ea url('/world/land.svg') center/100% 100% no-repeat;border-radius:0;overflow:hidden;padding:0;cursor:crosshair}.pin{position:absolute;background:#153fa7;color:white;padding:2px 6px;border-radius:100%;transform:translate(-50%,-50%);font:700 .75rem/1.4 sans-serif}.pin.second{background:#734519}.pair{display:grid;grid-template-columns:1fr 1fr;gap:8px}.world form button{margin:8px 0}.world small{display:block;font-size:.81rem;line-height:1.4;color:#495767;margin:4px 0}.world dd{margin:0 0 10px}.world dt{font-size:.8rem;color:#495767}.world .quiet{font-size:.86rem}.matches{display:grid;gap:3px}.matches button{text-align:left}.matches small{display:inline}.evidence,.empty{background:#e8eee8;border-left:4px solid #466a57;padding:15px;margin-top:16px}.stop{background:#f8eadd;border-color:#945536}.note{font-size:.9rem}.evidence button{margin-top:10px}.world :focus-visible{outline:3px solid #2354ce;outline-offset:3px}.world small a{color:inherit}.stage{margin-top:22px}.study-only{border-left:4px solid #b77c47;background:#f2e7d2;padding:10px 12px;font-weight:650;max-width:62ch}.treatments{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px;margin:18px 0}.world .treatment{display:flex;gap:8px;align-items:center;margin:0;padding:16px;border:1px solid #bfc9d3;border-radius:7px;cursor:pointer;min-height:56px}.world .primary{background:#2445a3;color:white}.world #creative-subject{width:min(100%,36em)}@media(max-width:720px){.grid,.treatments{grid-template-columns:1fr}.study{border-left:0;border-top:1px solid #d5ccba;padding:14px 0}.world header span{font-size:.73rem}}
</style>
