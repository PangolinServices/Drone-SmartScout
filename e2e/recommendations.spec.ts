import { expect,test,type Page } from '@playwright/test';

const action=(page:Page,name:string)=>page.getByRole('button',{name,exact:true});
const idea=(page:Page,id='S')=>page.getByRole('checkbox',{name:new RegExp('^'+id+'\\b')});

async function analyseSail(page:Page){
  await page.goto('/?demo=sail');
  await action(page,'Find shots').click();
  await idea(page).check();
  await action(page,'Analyse 1 idea').click();
  await expect(action(page,'View shots')).toBeVisible();
}

test('forbidden aerial candidate is absent before confirmation; ground requires opt-in and separate confirmation',async({page})=>{
  await page.goto('/?demo=blocked');
  await action(page,'Find shots').click();
  await expect(idea(page)).toHaveCount(0);
  await expect(page.getByText('Aerial recommendations withheld',{exact:true})).toBeVisible();
  await expect(action(page,'Analyse 1 idea')).toHaveCount(0);
  await action(page,'Try ground shots').click();
  await expect(idea(page)).not.toBeChecked();
  await idea(page).check();
  await action(page,'Analyse 1 idea').click();
  await expect(action(page,'Choose this plan')).toBeEnabled();
});

test('missing official review keeps a creative sample but never shows aerial instructions',async({page})=>{
  await analyseSail(page);
  await action(page,'View shots').click();
  await expect(page.getByText('Aerial instructions unavailable',{exact:true})).toBeVisible();
  await expect(page.getByRole('slider',{name:'Seek sample'})).toBeVisible();
  await expect(page.getByRole('heading',{name:/QuickShots/})).toHaveCount(0);
  await expect(action(page,'Print guide')).toHaveCount(0);
  await expect(action(page,'Choose this plan')).toBeDisabled();
});

test('airspace-only ban blocks a saved study on reload, but does not apply to ground photography',async({page})=>{
  await analyseSail(page);
  await action(page,'View shots').click();
  await action(page,'Save as a study').click();
  await expect(page.getByText(/Saved snapshot/)).toBeVisible();
  await action(page,'Back to comparison').click();
  await page.getByText('Review inputs',{exact:true}).click();
  await page.getByLabel('Prohibition reported').check();
  await action(page,'Apply and return to selection').click();
  await expect(page.getByText('Aerial recommendations withheld',{exact:true})).toBeVisible();
  await page.reload();
  await page.getByRole('button',{name:/^Saved(?: \(|$)/}).click();
  await expect(page.getByText('Saved recommendation withheld',{exact:true})).toBeVisible();
  await expect(action(page,'Open study')).toHaveCount(0);
  await action(page,'Back to Explore').click();
  await action(page,'Find shots').click();
  await action(page,'Try ground shots').click();
  await expect(idea(page)).toBeVisible();
});

test('known ground photography restriction suppresses even a mapped ground recommendation without triggering analysis',async({page})=>{
  await page.goto('/?demo=mapped');
  await page.getByText('Site restrictions',{exact:true}).click();
  await page.getByLabel('Known ground restriction').selectOption('photography-forbidden');
  await action(page,'Apply site report').click();
  await action(page,'Find shots').click();
  await expect(page.getByText('Recommendations withheld',{exact:true})).toBeVisible();
  await expect(idea(page,'A')).toHaveCount(0);
  await expect(action(page,'Try ground shots')).toHaveCount(0);
  await page.getByText('Demo trace').click();
  await expect(page.getByText('No detailed work')).toBeVisible();
});

test('a later ground site report withholds an already-open and saved plan in another tab',async({page,context})=>{
  await page.goto('/?demo=krakow');
  await action(page,'Find shots').click();
  await idea(page,'A').check();
  await action(page,'Analyse 1 idea').click();
  await action(page,'Choose this plan').click();
  await action(page,'Save on this device').click();
  await expect(page.getByText(/Saved snapshot/)).toBeVisible();

  const review = await context.newPage();
  await review.goto('/?demo=krakow');
  await review.getByText('Site restrictions',{exact:true}).click();
  await review.getByLabel('Known ground restriction').selectOption('access-closed');
  await action(review,'Apply site report').click();
  await expect(review.getByText('Site report saved on this device.')).toBeVisible();
  await expect(page.getByText('Saved recommendation withheld',{exact:true})).toBeVisible();
  await expect(action(page,'Print guide')).toHaveCount(0);
  await page.reload();
  await page.getByRole('button',{name:/^Saved(?: \(|$)/}).click();
  await expect(page.getByText('Saved recommendation withheld',{exact:true})).toBeVisible();
  await expect(action(page,'Open field guide')).toHaveCount(0);
});

test('conditional notes are visible but never become instructions, even before they age out',async({page})=>{
  await page.clock.setFixedTime(new Date('2026-12-19T07:01:00Z'));
  await analyseSail(page);
  await page.getByText('Review inputs',{exact:true}).click();
  await page.getByLabel('Proposed area including return').fill('Fictional field');
  await page.getByLabel('Height above ground (m)').fill('20');
  await page.getByLabel('Actual mass (g)').fill('249');
  await page.getByLabel('Operating category').fill('Fictional');
  await page.getByLabel('Source',{exact:true}).fill('Simulated test note');
  await page.getByLabel('Checked at (Warsaw time)').fill('2026-12-19T07:50');
  await page.getByLabel('Reported constraints').fill('Separate site approval required');
  await action(page,'Apply and return to selection').click();
  await idea(page).check();
  await action(page,'Analyse 1 idea').click();
  await expect(page.getByText('Limits reported',{exact:true})).toBeVisible();
  await expect(page.getByText(/Separate site approval required/)).toBeVisible();
  await action(page,'View shots').click();
  await expect(page.getByText('Aerial instructions unavailable',{exact:true})).toBeVisible();
  await page.clock.setFixedTime(new Date('2026-12-19T08:51:00Z'));
  await page.evaluate(()=>window.dispatchEvent(new Event('focus')));
  await expect(page.getByText('Recheck',{exact:true})).toBeVisible();
  await expect(action(page,'Choose this plan')).toBeDisabled();
});

const localBook = 'smartscout-restrictions-v1';
async function writeWithoutStorageEvent(page: Page, place: string) {
  // Same-window localStorage changes never dispatch storage to this page.
  await page.evaluate(({key,place}) => {
    localStorage.setItem(key,JSON.stringify({[place]:{ground:'photography-forbidden'}}));
  },{key:localBook,place});
}

for (const event of ['focus','pageshow','beforeprint']) {
  test('recovers a missed restriction event before showing a resumed guide: ' + event, async ({page})=>{
    await page.goto('/?demo=krakow');
    await action(page,'Find shots').click();
    await idea(page,'A').check();
    await action(page,'Analyse 1 idea').click();
    await action(page,'Choose this plan').click();
    await expect(action(page,'Print guide')).toBeVisible();
    await writeWithoutStorageEvent(page,'Rynek Główny, Kraków');
    await expect(action(page,'Print guide')).toBeVisible();
    const atPrint = await page.evaluate(name => {
      window.dispatchEvent(name==='pageshow'
        ? new PageTransitionEvent(name,{persisted:true}) : new Event(name));
      return document.getElementById('panel')?.textContent;
    },event);
    if (event === 'beforeprint') {
      expect(atPrint).toContain('Saved recommendation withheld');
      expect(atPrint).not.toContain('Print guide');
    }
    await expect(page.getByText('Saved recommendation withheld',{exact:true})).toBeVisible();
    await expect(action(page,'Print guide')).toHaveCount(0);
    await expect(action(page,'Start outing')).toHaveCount(0);
  });
}

test('normal focus or an unrelated stored restriction does not reset Compare',async({page})=>{
  await analyseSail(page);
  await page.evaluate(() => window.dispatchEvent(new Event('focus')));
  await expect(action(page,'Play sample')).toBeVisible();
  await writeWithoutStorageEvent(page,'Rynek Główny, Kraków');
  await page.evaluate(() => window.dispatchEvent(new PageTransitionEvent('pageshow',{persisted:true})));
  await expect(action(page,'Play sample')).toBeVisible();
  await expect(action(page,'Change selection')).toBeVisible();
});

test('write-only storage denial cannot erase a session restriction on focus or pageshow',async({page})=>{
  await page.goto('/?demo=krakow');
  await page.evaluate(key => {
    const original = Storage.prototype.setItem;
    Storage.prototype.setItem = function(k:string,value:string) {
      if (k===key) throw new DOMException('Simulated storage limit','QuotaExceededError');
      original.call(this,k,value);
    };
  },localBook);
  await page.getByText('Site restrictions',{exact:true}).click();
  await page.getByLabel('Known ground restriction').selectOption('photography-forbidden');
  await action(page,'Apply site report').click();
  await expect(page.getByText(/this session/i)).toBeVisible();
  expect(await page.evaluate(key=>localStorage.getItem(key),localBook)).toBeNull();
  await action(page,'Find shots').click();
  await expect(page.getByText('Recommendations withheld',{exact:true})).toBeVisible();
  for (const event of ['focus','pageshow']) {
    await page.evaluate(name => window.dispatchEvent(new Event(name)),event);
    await expect(page.getByText('Recommendations withheld',{exact:true})).toBeVisible();
    await expect(idea(page,'A')).toHaveCount(0);
  }
  await page.getByText('Site restrictions',{exact:true}).click();
  await page.getByLabel('Known ground restriction').selectOption('');
  await action(page,'Apply site report').click();
  await expect(page.getByText('Recommendations withheld',{exact:true})).toBeVisible();
});
