import { expect, test, type Page } from '@playwright/test';

async function confirmStudy(page: Page) {
  await page.getByRole('checkbox', {name: /^S\b/}).check();
  await page.getByRole('button', {name:'Analyse 1 idea'}).click();
  await expect(page.getByRole('button', {name: 'View shots'})).toBeVisible();
}

test('official handoff shares no brief and visiting it never authorises an outing', async ({page,context}) => {
  const external: {url:string; referer?:string}[]=[];
  await context.route('https://www.pansa.pl/**', route=>{
    external.push({url:route.request().url(),referer:route.request().headers().referer});
    return route.fulfill({body:'Official source stand-in'});
  });
  await page.setViewportSize({width:390,height:844});
  await page.goto('/?demo=sail');
  await page.getByRole('button',{name:'Find shots'}).click();
  await confirmStudy(page);
  await page.getByText('Review inputs',{exact:true}).click();
  await expect(page.getByRole('link',{name:'Open official DroneMap'})).toHaveAttribute('href','https://dronemap.pansa.pl/');
  const link=page.getByRole('link',{name:'Review in DroneTower'});
  await expect(link).toHaveAttribute('href','https://www.pansa.pl/en/dronetower/');
  await expect(link).toHaveAttribute('rel',/noreferrer/);
  expect(external).toHaveLength(0);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  const popup=context.waitForEvent('page');
  await link.click();
  const official=await popup;
  await official.waitForLoadState(); await official.close();
  expect(external).toEqual([{url:'https://www.pansa.pl/en/dronetower/',referer:undefined}]);
  await expect(page.getByRole('button',{name:'Choose this plan'})).toBeDisabled();
  await context.setOffline(true);
  await expect(page.getByText('Offline: official check pending.',{exact:false})).toBeVisible();
  await expect(link).toHaveCount(0);
  await expect(page.getByRole('button',{name:'View ground alternative'})).toBeEnabled();
});

test('recorded notes retain separate editable fields across reconfirmation and a saved offline study', async ({page,context}) => {
  await page.goto('/?demo=sail');
  await page.getByRole('button',{name:'Find shots'}).click();
  await confirmStudy(page);
  await page.getByText('Review inputs',{exact:true}).click();
  await page.getByLabel('Proposed area including return').fill('Practice field perimeter');
  await page.getByLabel('Source',{exact:true}).fill('Pilot log, authority review');
  await page.getByLabel('Checked at',{exact:false}).fill('2026-12-19T07:40');
  await page.getByLabel('Reported constraints').fill('No current site consent');
  await page.getByRole('button',{name:'Apply and return to selection'}).click();
  await confirmStudy(page);
  await page.getByText('Review inputs',{exact:true}).click();
  await expect(page.getByLabel('Proposed area including return')).toHaveValue('Practice field perimeter');
  await expect(page.getByLabel('Source',{exact:true})).toHaveValue('Pilot log, authority review');
  await expect(page.getByLabel('Reported constraints')).toHaveValue('No current site consent');
  await page.getByRole('button',{name:'View shots'}).click();
  await page.getByRole('button',{name:'Save as a study'}).click();
  await expect(page.getByText(/Saved snapshot/)).toBeVisible();
  await context.setOffline(true); await page.reload();
  await page.getByRole('button',{name:/^Saved(?: \(|$)/}).click();
  await page.getByRole('button',{name:/Open|Reopen/}).first().click();
  await expect(page.getByText(/No current site consent/).first()).toBeVisible();
  await expect(page.getByRole('button',{name:'Choose this plan'})).toBeDisabled();
  await expect(page.getByText('Offline: official check pending.',{exact:false})).toBeVisible();
});

test('an unrecognised jurisdiction provides no assumed Polish authorities', async ({page}) => {
  await page.goto('/?demo=krakow');
  await page.getByRole('button',{name:'Choose preferences'}).click();
  await page.getByLabel('Start',{exact:true}).fill('Kraków, Iowa');
  await page.getByText('Site restrictions',{exact:true}).click();
  await expect(page.getByText(/You are responsible for checking and complying with them/)).toBeVisible();
  await expect(page.getByRole('link',{name:/DroneTower|DroneMap/})).toHaveCount(0);
});
