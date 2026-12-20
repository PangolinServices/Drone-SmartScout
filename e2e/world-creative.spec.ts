import {expect, test} from '@playwright/test';

test('world pins feed selected-only creative Compare without a flight, outing, storage or network', async ({page})=>{
  const external: string[]=[];
  page.on('request',req=>{if(!req.url().startsWith('http://127.0.0.1:'))external.push(req.url());});
  await page.goto('/world');
  await page.getByRole('button',{name:'Try a mapped coastal walk'}).click();
  await page.getByRole('button',{name:'Build a ground study from these pins'}).click();
  await page.getByRole('combobox',{name:'Ordinary subject'}).selectOption('texture');
  await page.getByRole('button',{name:'Explore treatments'}).click();
  await expect(page.getByRole('heading',{name:'Choose treatments'})).toBeVisible();
  await expect(page.locator('[data-prepared-treatment]')).toHaveCount(0);
  await page.getByRole('checkbox',{name:/Start close/}).check();
  await page.getByRole('button',{name:'Analyse & compare (1)'}).click();
  await expect(page.getByRole('heading',{name:'Compare ground studies'})).toBeVisible();
  await expect(page.locator('[data-prepared-treatment]')).toHaveCount(1);
  await expect(page.getByRole('heading',{name:'Start wide'})).toHaveCount(0);
  await page.getByRole('button',{name:'Play schematic preview'}).click();
  await expect(page.getByRole('button',{name:'Pause schematic preview'})).toBeVisible();
  await expect(page.locator('[data-prepared-treatment]')).toHaveCount(1);
  await expect(page.getByText('Creative only. No route or access guidance.',{exact:true})).toBeVisible();
  await expect(page.getByRole('button',{name:/Start outing|Save|Print|Drone/})).toHaveCount(0);
  expect(new URL(page.url()).search).toBe('');
  expect(await page.evaluate(()=>localStorage.length)).toBe(0);
  expect(external).toEqual([]);
});

test('recorded protection revokes world Compare while playing, and never restores stale art', async ({page,context})=>{
  await page.goto('/world'); await page.getByRole('button',{name:'Try a mapped coastal walk'}).click();
  await page.getByRole('button',{name:'Build a ground study from these pins'}).click();
  await page.getByRole('combobox',{name:'Ordinary subject'}).selectOption('texture');
  await page.getByRole('button',{name:'Explore treatments'}).click();
  await page.getByRole('checkbox',{name:/Start wide/}).check();
  await page.getByRole('button',{name:'Analyse & compare (1)'}).click();
  await page.getByRole('button',{name:'Play schematic preview'}).click();
  const other=await context.newPage();await other.goto('/');
  await other.evaluate(()=>localStorage.setItem('smartscout-restrictions-v1',JSON.stringify({'Krynica Morska':{ground:'photography-forbidden'}})));
  await expect(page.getByText('Ground study withheld',{exact:true})).toBeVisible();
  await expect(page.getByRole('heading',{name:'Compare ground studies'})).toHaveCount(0);
  await expect(page.locator('[data-prepared-treatment]')).toHaveCount(0);
  await expect(page.getByRole('button',{name:'Build a ground study from these pins'})).toHaveCount(0);
  await other.evaluate(()=>localStorage.removeItem('smartscout-restrictions-v1'));
  await expect(page.getByRole('button',{name:'Build a ground study from these pins'})).toBeVisible();
  await expect(page.locator('[data-prepared-treatment]')).toHaveCount(0);
});

test('two exact worldwide pins can use both treatments offline; back, edit and reload never retain prepared choices', async ({page,context})=>{
  await page.setViewportSize({width:390,height:844});await page.goto('/world');
  await page.evaluate(()=>navigator.serviceWorker.ready);await page.waitForFunction(()=>!!navigator.serviceWorker.controller);
  await context.setOffline(true);
  for(const [lat,lon] of [['-13.25','-176.17'],['-13.249','-176.171']]) {
    await page.getByLabel('Latitude',{exact:true}).fill(lat);await page.getByLabel('Longitude',{exact:true}).fill(lon);await page.getByRole('button',{name:'Use exact coordinates'}).click();
  }
  await page.getByRole('button',{name:'Build a ground study from these pins'}).click();
  await expect(page.getByRole('heading',{name:'Explore a ground study'})).toBeFocused();
  await page.getByRole('combobox',{name:'Ordinary subject'}).selectOption('landscape');
  await page.getByRole('button',{name:'Explore treatments'}).click();
  await expect(page.getByRole('button',{name:'Analyse & compare (0)'})).toBeDisabled();
  await page.getByRole('checkbox',{name:/Start close/}).check();await page.getByRole('checkbox',{name:/Start wide/}).check();
  await page.getByRole('button',{name:'Analyse & compare (2)'}).click();
  await expect(page.locator('[data-prepared-treatment]')).toHaveCount(2);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth)).toBeTruthy();
  await page.getByRole('button',{name:'Edit subject or choices'}).click();await expect(page.locator('[data-prepared-treatment]')).toHaveCount(0);
  await page.getByRole('button',{name:'Change pins'}).click();await expect(page.getByRole('heading',{name:'World location study'})).toBeFocused();
  await expect(page.getByText('-13.24900, -176.17100',{exact:false})).toBeVisible();
  await page.reload();await expect(page.getByText('Add both pins to compare walking evidence.')).toBeVisible();
  await expect(page.locator('[data-prepared-treatment]')).toHaveCount(0);
});
