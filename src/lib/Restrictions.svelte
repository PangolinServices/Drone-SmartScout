<script lang="ts">
  import { officialSites } from './airspace';
  import { briefWords, type BriefCopy, type BriefLanguage } from './brief-language';
  export let lang: BriefLanguage = 'en';
  export let ready = true;
  $: t = (key: BriefCopy) => briefWords(lang,key);
  import { hasLocalRestrictionAnchor, type GroundFinding, type SiteRestriction } from './recommendations';
  export let place: string;
  export let restriction: SiteRestriction | undefined;
  export let submit: (value: SiteRestriction) => void;

  let flight = Boolean(restriction?.flight);
  let ground: GroundFinding | '' = restriction?.ground ?? '';
  let previous: SiteRestriction | undefined;
  $: if (restriction !== previous) {
    previous = restriction;
    flight = Boolean(restriction?.flight);
    ground = restriction?.ground ?? '';
  }
</script>

<details>
  <summary>{t('restriction')}</summary>
  {#if hasLocalRestrictionAnchor(place)}
  <p>{t('restrictionIntro')}</p>
  <label><input disabled={!ready} type="checkbox" bind:checked={flight}/> {t('flightProhibited')}</label>
  <label>{t('groundRestriction')}
    <select disabled={!ready} bind:value={ground}>
      <option value="">{t('noRestriction')}</option>
      <option value="military-or-restricted">{t('military')}</option>
      <option value="photography-forbidden">{t('photoBan')}</option>
      <option value="access-closed">{t('accessClosed')}</option>
    </select>
  </label>
  <button disabled={!ready} type="button" on:click={() => submit({ ...(flight ? {flight:true} : {}), ...(ground ? {ground} : {}) })}>{t('saveRestriction')}</button>
  <p>{t('restrictionStorage')}</p>
  {:else}<p>{t('restrictionScope')}</p>{/if}
  {#if !officialSites(place)}<p>{t('jurisdiction')}</p>{/if}
</details>

<style>
  details { margin: 1rem 0; }
  label { display:block; margin:.6rem 0; }
  select { display:block; max-width:100%; }
</style>
