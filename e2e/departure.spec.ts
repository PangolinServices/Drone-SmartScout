import {expect, test} from '@playwright/test';
import type {Page} from '@playwright/test';
async function chooseAt(p:Page, city:string, id:string, stamp:string) {
  await p.clock.setFixedTime(new Date(stamp));
  await p.goto('/?demo='+city);
  await expect(p.getByLabel('Your brief')).not.toHaveValue('');
  await p.getByRole('button',{name:'Find shots'}).click(); await p.locator('#idea-'+id).check();
  await p.getByRole('button',{name:'Analyse 1 idea'}).click();
  const walk=p.getByRole('region',{name:'Mapped walk'});
  await walk.getByLabel('Paths and viewpoints on this route').selectOption('open');
  await walk.getByLabel(/Checked at/).fill('07:55');
  await walk.getByRole('button',{name:'Recheck this walk'}).click();
  await p.getByRole('button',{name:'Choose this plan'}).click();
}
for (const [city,id] of [['coast','P'],['mapped','B']]) {
  test(city+' missed departure only offers rehearsal; editing time clears route reports',async({page})=>{
    await chooseAt(page,city,id,'2026-12-19T07:21:00Z');
    await expect(page.getByRole('button',{name:'Start outing',exact:true})).toHaveCount(0);
    await expect(page.getByRole('button',{name:'Start rehearsal'})).toBeVisible();
    await page.getByRole('button',{name:'Edit departure and recheck'}).click();
    await expect(page.getByLabel('Start time')).toBeFocused();
    await page.getByLabel('Start time').fill('08:24'); await page.getByLabel('End time').fill('09:24');
    await page.getByRole('button',{name:'Find shots'}).click();
    await page.locator('#idea-'+id).check(); await page.getByRole('button',{name:'Analyse 1 idea'}).click();
    await expect(page.getByText('Access check missing',{exact:false})).toBeVisible();
  });
}
test('checks the departure minute again at the actual click and preserves an on-time outing',async ({page})=>{
  await chooseAt(page,'coast','P','2026-12-19T07:00:59Z');
  const start=page.getByRole('button',{name:'Start outing',exact:true});
  await expect(start).toBeVisible();
  await page.clock.setFixedTime(new Date('2026-12-19T07:01:00Z'));
  // An old label must not start a live outing when the app wakes after the boundary.
  if (await start.count()) await start.click();
  await expect(page.getByRole('button',{name:'Start rehearsal'})).toBeVisible();
  await chooseAt(page,'coast','P','2026-12-19T07:00:59Z');
  await start.click();
  await page.clock.setFixedTime(new Date('2026-12-19T07:04:00Z'));
  await page.getByRole('button',{name:'Advance 1 min'}).click();
  await expect(page.getByText(/Outing clock \(manual\)/)).toBeVisible();
});
