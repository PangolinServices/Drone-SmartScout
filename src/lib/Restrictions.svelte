<script lang="ts">
  import { jurisdictionNotice, officialSites } from './airspace';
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
  <summary>Site restrictions</summary>
  {#if hasLocalRestrictionAnchor(place)}
  <p>Record a restriction you already know applies at this start. This is a local filter, not an official site check. An empty field does not mean permission.</p>
  <label><input type="checkbox" bind:checked={flight}/> Drone flight prohibited</label>
  <label>Known ground restriction
    <select bind:value={ground}>
      <option value="">None recorded / unknown</option>
      <option value="military-or-restricted">Military or restricted site</option>
      <option value="photography-forbidden">Photography prohibited</option>
      <option value="access-closed">Public access closed or restricted</option>
    </select>
  </label>
  <button type="button" on:click={() => submit({ ...(flight ? {flight:true} : {}), ...(ground ? {ground} : {}) })}>Apply site report</button>
  <p>Only these restrictions are stored in this browser. To remove an earlier report, clear its input and apply again.</p>
  {:else}<p>Local reports are only supported at the built-in starts.</p>{/if}
  {#if !officialSites(place)}<p>{jurisdictionNotice}</p>{/if}
</details>

<style>
  details { margin: 1rem 0; }
  label { display:block; margin:.6rem 0; }
  select { display:block; max-width:100%; }
</style>
