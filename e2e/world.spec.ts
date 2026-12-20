import { test,expect } from '@playwright/test';
test('world study reached from Explore; source, fallback and prohibited choices never mix',async({page})=>{
  const external:string[]=[];page.on('request',req=>{if(!req.url().startsWith('http://127.0.0.1:'))external.push(req.url());});
  await page.goto('/');await page.getByRole('link',{name:'Choose a worldwide location'}).click();await expect(page.getByRole('heading',{name:'World location study'})).toBeVisible();
  await page.getByRole('button',{name:'Try a mapped coastal walk'}).click();await expect(page.getByText('Mapped pedestrian route',{exact:true})).toBeVisible();await expect(page.getByText(/206 m along the mapped path/)).toBeVisible();
  await page.getByLabel('What do you know about these sites?').selectOption('military-or-restricted');await expect(page.getByText('Ground study withheld')).toBeVisible();await expect(page.getByText('Mapped pedestrian route',{exact:true})).toHaveCount(0);
  await page.getByLabel('Find a town or city').fill('Nairobi');await page.getByRole('button',{name:/Nairobi Kenya/}).click();
  await page.getByRole('radio',{name:'B · Subject'}).check();
  await page.getByLabel('Latitude',{exact:true}).fill('-1.280');await page.getByLabel('Longitude',{exact:true}).fill('36.815');await page.getByRole('button',{name:'Use exact coordinates'}).click();
  await expect(page.getByText('Unmapped · planning estimate only')).toBeVisible();await expect(page.getByText(/Jurisdiction unverified/)).toBeVisible();await expect(page.getByText(/Calculated locally, not AI/)).toBeVisible();expect(external).toEqual([]);
});
test('unlisted places, bounds, no model and narrow offline reload',async({page,context})=>{
  await page.setViewportSize({width:390,height:844});await page.addInitScript(()=>Object.defineProperty(window,'LanguageModel',{value:undefined,configurable:true}));await page.goto('/world');
  await page.getByLabel('Find a town or city').fill('Nonexistent-test-village');await expect(page.getByText(/No match in the offline index/)).toBeVisible();
  async function pin(lat:string,lon:string){await page.getByLabel('Latitude',{exact:true}).fill(lat);await page.getByLabel('Longitude',{exact:true}).fill(lon);await page.getByRole('button',{name:'Use exact coordinates'}).click();}
  await pin('91','30');await expect(page.getByText(/Enter both decimal coordinates/)).toBeVisible();await pin('0','179.999');await pin('0','-179.999');await expect(page.getByText(/Direct separation: 222 m/)).toBeVisible();
  await expect(page.getByRole('button',{name:'Try installed on-device AI'})).toHaveCount(0);await expect(page.getByText('On-device AI unavailable here. Nothing was downloaded.')).toBeVisible();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth)).toBeTruthy();
  await page.evaluate(()=>navigator.serviceWorker.ready);await page.waitForFunction(()=>!!navigator.serviceWorker.controller);
  await context.setOffline(true);await page.reload();await expect(page.getByRole('heading',{name:'World location study'})).toBeVisible();await page.getByLabel('Find a town or city').fill('Sydney');await expect(page.getByRole('button',{name:/Sydney Australia/})).toBeVisible();
});
test('AI label requires actual adapter call, and a new subject clears stale estimates and jurisdiction',async({page})=>{
  await page.addInitScript(()=>Object.defineProperty(window,'LanguageModel',{configurable:true,value:{availability:async()=>'available',create:async()=>({prompt:async(p:string)=>{if(!p.includes('Straight-line distance: 222 metres')||p.includes('179.999'))throw Error('wrong input');return '{"minutes":5}';},destroy(){}})}}));
  await page.goto('/world');
  for(const [lat,lon] of [['0','179.999'],['0','-179.999']]) {await page.getByLabel('Latitude',{exact:true}).fill(lat);await page.getByLabel('Longitude',{exact:true}).fill(lon);await page.getByRole('button',{name:'Use exact coordinates'}).click();}
  await expect(page.getByText('Approximated by AI:')).toHaveCount(0);await page.getByRole('button',{name:'Try installed on-device AI'}).click();await expect(page.getByText('Approximated by AI:')).toBeVisible();
  await page.getByLabel('Find a town or city').fill('Sydney');await page.getByRole('button',{name:/Sydney Australia/}).click();await expect(page.getByText('Approximated by AI:')).toHaveCount(0);await expect(page.getByText(/Place record: Australia/)).toBeVisible();await expect(page.getByText(/you must check and comply with the applicable local laws/i)).toBeVisible();
});
test('a known ground restriction survives changing just one pin or reopening the example',async({page})=>{
  await page.goto('/world');await page.getByRole('button',{name:'Try a mapped coastal walk'}).click();await page.getByLabel('What do you know about these sites?').selectOption('photography-forbidden');
  await page.getByRole('radio',{name:'B · Subject'}).check();await page.getByLabel('Find a town or city').fill('Nairobi');await page.getByRole('button',{name:/Nairobi Kenya/}).click();await expect(page.getByText('Ground study withheld')).toBeVisible();
  await page.getByRole('button',{name:'Try a mapped coastal walk'}).click();await expect(page.getByText('Ground study withheld')).toBeVisible();await page.getByLabel('What do you know about these sites?').selectOption('unknown');await expect(page.getByText('Ground study withheld')).toBeVisible();
  page.once('dialog',d=>d.accept());await page.getByRole('button',{name:'Correct this restriction report'}).click();await expect(page.getByText('Mapped pedestrian route',{exact:true})).toBeVisible();
});
test('a shared mapped-site report blocks coast in another tab and World only persists a deliberate known-anchor report',async({page,context})=>{
  await page.goto('/world');await page.getByRole('button',{name:'Try a mapped coastal walk'}).click();
  const other=await context.newPage();await other.goto('/');await other.evaluate(()=>localStorage.setItem('smartscout-restrictions-v1',JSON.stringify({'Krynica Morska':{ground:'photography-forbidden'}})));
  await expect(page.getByText('Ground study withheld')).toBeVisible();await expect(page.getByText('Mapped pedestrian route',{exact:true})).toHaveCount(0);await expect(page.getByRole('button',{name:'Try installed on-device AI'})).toHaveCount(0);
  await page.getByRole('radio',{name:'B · Subject'}).check();await page.getByLabel('Find a town or city').fill('Nairobi');await page.getByRole('button',{name:/Nairobi Kenya/}).click();await expect(page.getByText('Ground study withheld')).toBeVisible();
  await other.evaluate(()=>localStorage.removeItem('smartscout-restrictions-v1'));await page.getByRole('button',{name:'Try a mapped coastal walk'}).click();await page.getByLabel('What do you know about these sites?').selectOption('access-closed');expect(await page.evaluate(()=>localStorage.getItem('smartscout-restrictions-v1'))).toBeNull();
  await page.getByRole('button',{name:'Apply report to Krynica Morska on this device'}).click();expect(await other.evaluate(()=>localStorage.getItem('smartscout-restrictions-v1'))).toBe('{"Krynica Morska":{"ground":"access-closed"}}');
  await page.emulateMedia({media:'print'});await expect(page.getByText('This worldwide location study is not a field guide.',{exact:false})).toBeVisible();await expect(page.getByText('Ground study withheld')).toBeHidden();
});
