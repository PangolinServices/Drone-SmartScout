import { expect,test,type Page } from '@playwright/test';

const action=(p:Page,name:string)=>p.getByRole('button',{name,exact:true});
async function openGuide(p:Page,lang:'en'|'pl'){
  await p.goto('/?demo=krakow'+(lang==='pl'?'&lang=pl':''));
  await action(p,lang==='pl'?'Znajdź ujęcia':'Find shots').click();
  await p.locator('#idea-A').check();
  await action(p,lang==='pl'?'Przeanalizuj 1 pomysł':'Analyse 1 idea').click();
  await action(p,lang==='pl'?'Wybierz ten plan':'Choose this plan').click();
}
const rows=(p:Page)=>p.evaluate(()=>new Promise<unknown[]>((resolve,reject)=>{
  const request=indexedDB.open('smartscout-guides',1);
  request.onerror=()=>reject(request.error);
  request.onsuccess=()=>{
    const db=request.result, tx=db.transaction('plans','readonly'), q=tx.objectStore('plans').getAll();
    tx.oncomplete=()=>{db.close();resolve(q.result)};
    tx.onerror=()=>{db.close();reject(tx.error)};
  };
}));
test('PL ground Field retains focus, clocks, shots, progress and printable language when switched',async({page})=>{
  await openGuide(page,'pl');
  await expect(page.locator('#panel')).toHaveAttribute('lang','pl');
  const start=action(page,'Rozpocznij wyjście');await start.focus();await page.keyboard.press('Enter');
  const first=page.getByRole('heading',{name:'Punkt 1 · Ujęcie 1 · Detal'});
  await expect(first).toBeFocused();
  await action(page,'Przesuń zegar o 5 min').click();
  await expect(page.getByText('Pozostało 40 min',{exact:false})).toBeVisible();
  const next=action(page,'Następne ujęcie');await next.focus();await page.keyboard.press('Enter');
  await expect(next).toBeFocused();
  await expect(page.getByRole('status',{name:'Postęp ujęć'})).toHaveText('Ujęcie 2 z 3: Odsłonięcie.');
  const english=action(page,'English');await english.focus();await page.keyboard.press('Enter');
  await expect(english).toBeFocused();
  await expect(page.getByRole('heading',{name:'Stop 1 · Shot 2 · Reveal'})).toBeVisible();
  await expect(page.getByText('40 min left',{exact:false})).toBeVisible();
  await action(page,'Polski').click();
  await action(page,'Pomiń punkt').click();
  await expect(page.getByRole('heading',{name:'Punkt 2 · Ujęcie 3 · Kadr końcowy'})).toBeVisible();
  await action(page,'Zakończ wcześniej').click();
  await expect(page.getByText('Zostaw 5 min na powrót.')).toBeVisible();
  await page.emulateMedia({media:'print'});
  // Reserve physical paper margins, not just HTML padding: continuation pages also need them.
  expect(await page.evaluate(()=>[...document.styleSheets].flatMap(sheet=>[...sheet.cssRules])
    .some(rule=>rule instanceof CSSPageRule && rule.style.margin==='12mm'))).toBe(true);

  await expect(page.getByRole('heading',{name:'Plan przejścia'})).toBeVisible();
  await expect(page.getByText(/Zostaw 5 min na powrót/)).toBeVisible();
});

test('one English-saved guide reopens offline in PL and EN without writes from locale switch',async({page,context})=>{
  await openGuide(page,'en');
  await page.evaluate(()=>navigator.serviceWorker.ready.then(()=>true));
  await action(page,'Start outing').click();
  await action(page,'Advance 5 min').click();
  await action(page,'Next shot').click();
  await action(page,'Save on this device').click();
  await expect(page.getByText(/Offline guide and illustrations cached/)).toBeVisible();
  const original=await rows(page);
  expect(original).toHaveLength(1);
  await context.setOffline(true);
  await page.goto('/?lang=pl');
  await page.getByRole('button',{name:/Zapisane/}).click();
  await expect(page.getByRole('heading',{name:'Zapisane na tym urządzeniu'})).toBeVisible();
  await expect(page.getByText(/Przechowywanie w tej przeglądarce/)).toBeVisible();
  await action(page,'Otwórz przewodnik terenowy').click();
  await expect(page.getByRole('heading',{name:'Punkt 1 · Ujęcie 2 · Odsłonięcie'})).toBeVisible();
  await action(page,'English').click();
  await expect(page.getByRole('heading',{name:'Stop 1 · Shot 2 · Reveal'})).toBeVisible();
  expect(await rows(page)).toEqual(original);
  await action(page,'Polski').click();
  await action(page,'Wróć do zapisanych').click();
  const remove=action(page,'Usuń');await remove.focus();await page.keyboard.press('Enter');
  await expect(action(page,'Potwierdź usunięcie')).toBeFocused();
  await action(page,'Anuluj').click();await expect(remove).toBeFocused();
  expect(await rows(page)).toEqual(original);
  await action(page,'Usuń').click();
  await action(page,'Potwierdź usunięcie').click();
  await expect(page.getByText('Nie ma jeszcze zapisanych planów.')).toBeVisible();
  await expect(page.getByRole('heading',{name:'Zapisane na tym urządzeniu'})).toBeFocused();
  expect(await rows(page)).toEqual([]);
});

for(const lang of ['en','pl'] as const){
  test('saved count stays in view with double text and a failed then successful save: '+lang,async({page})=>{
    const pl=lang==='pl';
    await page.setViewportSize({width:320,height:480});
    await openGuide(page,lang);
    await page.addStyleTag({content:':root { font-size: 200% !important }'});
    await page.waitForFunction(()=>!!navigator.serviceWorker.controller);
    await page.evaluate(()=>{
      const put=IDBObjectStore.prototype.put;
      IDBObjectStore.prototype.put=function(){
        IDBObjectStore.prototype.put=put;
        throw new DOMException('Device storage full','QuotaExceededError');
      };
    });
    const save=action(page,pl?'Zapisz na tym urządzeniu':'Save on this device');
    await save.press('Enter');
    await expect(page.getByRole('alert')).toHaveText(pl?/Nie udało się zapisać/:/Save failed/);
    await expect(save).toBeFocused();
    await save.press('Enter');
    await expect(action(page,pl?'Zapisano na tym urządzeniu':'Saved on this device')).toBeFocused();
    await expect(page.getByRole('alert')).toHaveCount(0);
    const library=action(page,pl?'Zapisane plany (1)':'Saved (1)');
    await expect(library).toBeVisible();
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(320);
    const box=await library.boundingBox();
    expect(box).not.toBeNull();expect(box!.width).toBeGreaterThanOrEqual(44);expect(box!.x+box!.width).toBeLessThanOrEqual(320);
  });
}
