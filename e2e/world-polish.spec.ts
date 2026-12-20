import { test,expect } from '@playwright/test';
test('Polish world is explicit from Explore, stays Polish on reload, and translates selected-only compositions', async ({page})=>{
  await page.goto('/');await page.getByRole('link',{name:'Atlas świata po polsku'}).click();
  await expect(page.locator('html')).toHaveAttribute('lang','pl');
  await page.reload();await expect(page.getByRole('heading',{name:'Atlas lokalizacji'})).toBeVisible();
  await page.getByRole('button',{name:'Zobacz przykład spaceru nad morzem'}).click();
  await expect(page.getByText('Trasa piesza na mapie',{exact:true})).toBeVisible();
  await page.getByRole('button',{name:'Opracuj ujęcia dla tych punktów'}).click();
  await page.getByLabel('Temat ujęcia').selectOption('texture');
  await page.getByRole('button',{name:'Pokaż pomysły na ujęcia'}).click();
  await page.getByRole('checkbox',{name:/Od szczegółu do ogółu/}).check();
  await page.getByRole('button',{name:'Analizuj i porównaj (1)'}).click();
  await expect(page.getByRole('heading',{name:'Porównanie pomysłów na ujęcia'})).toBeFocused();
  await expect(page.locator('[data-prepared-treatment]')).toHaveCount(1);
  await page.getByRole('button',{name:'Odtwórz podgląd'}).click();
  await page.getByRole('button',{name:'Wstrzymaj podgląd'}).click();
  await page.getByRole('button',{name:'Przejdź do ujęcia: plan ogólny'}).click();
  await page.getByRole('button',{name:'English',exact:true}).click();
  await expect(page.locator('html')).toHaveAttribute('lang','en');
  await expect(page.getByRole('heading',{name:'Compare ground studies'})).toBeVisible();
  await expect(page.getByRole('heading',{name:'Start close'})).toBeVisible();
  await page.getByRole('link',{name:'Back to Explore'}).click();await expect(page.locator('html')).toHaveAttribute('lang','en');
});
test('manual foreign pins remain unverified in Polish; a ground ban withholds the study',async({page})=>{
  await page.setViewportSize({width:390,height:844}); await page.goto('/world?lang=pl');
  for(const [lat,lon] of [['-1,286','36,817'],['-1,285','36,818']]){
    await page.getByLabel('Szerokość geograficzna').fill(lat);await page.getByLabel('Długość geograficzna').fill(lon);
    await page.getByRole('button',{name:'Użyj współrzędnych'}).click();
  }
  await expect(page.getByText(/Jurysdykcja niepotwierdzona/).first()).toBeVisible();
  await expect(page.getByText(/DroneTower obejmuje tylko Polskę/)).toBeVisible();
  await expect(page.getByText(/To obliczenie lokalne, bez użycia AI/)).toBeVisible();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.getByLabel('Co wiesz o tych miejscach?').selectOption('photography-forbidden');
  await expect(page.getByText('Nie pokazujemy pomysłów na ujęcia',{exact:true})).toBeVisible();
  await expect(page.getByRole('button',{name:'Opracuj ujęcia dla tych punktów'})).toHaveCount(0);
  expect(await page.evaluate(()=>localStorage.length)).toBe(0);
});
test('keyboard city selection, invalid coordinate recovery, and named previews work in Polish',async({page})=>{
  await page.goto('/world?lang=pl');
  const city=page.getByRole('textbox',{name:'Znajdź miejscowość'});
  await city.fill('Nairobi');
  await expect(page.getByRole('status').filter({hasText:'1 wynik.'})).toBeAttached();
  const result=page.getByRole('button',{name:'Nairobi Kenya'});
  await result.focus();await page.keyboard.press('Enter');await expect(city).toBeFocused();
  await city.fill('not-in-the-index');await expect(page.getByRole('status').filter({hasText:'Brak wyników'})).toBeVisible();
  const lat=page.getByLabel('Szerokość geograficzna'),lon=page.getByLabel('Długość geograficzna');
  await lat.fill('91');await lon.fill('50');await page.getByRole('button',{name:'Użyj współrzędnych'}).click();
  await expect(lat).toBeFocused();await expect(lat).toHaveAttribute('aria-invalid','true');
  await expect(lat).toHaveAccessibleDescription(/od −90 do 90/);await expect(lon).not.toHaveAttribute('aria-invalid','true');
  await lat.fill('60,00');await lon.fill('999');await page.getByRole('button',{name:'Użyj współrzędnych'}).click();
  await expect(lon).toBeFocused();await expect(lon).toHaveAccessibleDescription(/od −180 do 180/);
  await page.getByRole('button',{name:'Zobacz przykład spaceru nad morzem'}).click();
  await page.getByRole('button',{name:'Opracuj ujęcia dla tych punktów'}).click();await page.getByLabel('Temat ujęcia').selectOption('light');
  await page.getByRole('button',{name:'Pokaż pomysły na ujęcia'}).click();
  await page.getByRole('checkbox').nth(0).check();await page.getByRole('checkbox').nth(1).check();
  await page.getByRole('button',{name:'Analizuj i porównaj (2)'}).click();
  for(const name of ['Od szczegółu do ogółu','Od ogółu do szczegółu']){
    const card=page.getByRole('article',{name});
    await expect(card).toBeVisible();await expect(card.getByRole('button',{name:'Odtwórz podgląd · '+name,exact:true})).toBeVisible();
    await expect(card.getByRole('button',{name:'Przejdź do ujęcia: zbliżenie · '+name,exact:true})).toBeVisible();
  }
});
test('language URL is the only shareable setting; direct routes reset the document language',async({page,context})=>{
  await page.goto('/world?lang=de');await expect(page.locator('html')).toHaveAttribute('lang','en');
  await page.getByRole('button',{name:'Polski'}).click();await expect(page).toHaveURL(url=>url.pathname==='/world'&&url.search==='?lang=pl');
  await page.evaluate(async()=>{await navigator.serviceWorker.ready;});await page.reload();
  await expect.poll(()=>page.evaluate(()=>!!navigator.serviceWorker.controller)).toBe(true);
  await context.setOffline(true);await page.reload();await expect(page.getByRole('heading',{name:'Atlas lokalizacji'})).toBeVisible();
  expect(await page.evaluate(()=>localStorage.length)).toBe(0);
  await page.getByRole('link',{name:/Wróć do planera/}).click();await expect(page.locator('html')).toHaveAttribute('lang','en');
});
test('World headings reflow at 320px with double root text size in both languages',async({page})=>{
  for(const pl of [false,true]){
    await page.setViewportSize({width:320,height:480});await page.goto('/world'+(pl?'?lang=pl':''));
    await page.addStyleTag({content:'html {font-size:200%!important}'});
    const fits=()=>page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth);
    await expect.poll(fits).toBe(true);
    await page.getByRole('button',{name:pl?'Zobacz przykład spaceru nad morzem':'Try a mapped coastal walk'}).click();
    await page.getByRole('button',{name:pl?'Opracuj ujęcia dla tych punktów':'Build a ground study from these pins'}).click();
    await expect.poll(fits).toBe(true);
    await page.getByRole('combobox').selectOption('texture');
    await page.getByRole('button',{name:pl?'Pokaż pomysły na ujęcia':'Explore treatments'}).click();
    await expect.poll(fits).toBe(true);
    await page.getByRole('checkbox').first().check();
    await page.getByRole('button',{name:pl?'Analizuj i porównaj (1)':'Analyse & compare (1)'}).click();
    await expect.poll(fits).toBe(true);
  }
});

test('early first animation frame and a cancelled callback cannot corrupt or advance a World preview', async ({page})=>{
  await page.goto('/world?lang=pl');
  await page.getByRole('button',{name:'Zobacz przykład spaceru nad morzem'}).click();
  await page.getByRole('button',{name:'Opracuj ujęcia dla tych punktów'}).click();
  await page.getByLabel('Temat ujęcia').selectOption('texture');
  await page.getByRole('button',{name:'Pokaż pomysły na ujęcia'}).click();
  await page.getByRole('checkbox').first().check();
  await page.getByRole('button',{name:'Analizuj i porównaj (1)'}).click();
  const card=page.getByRole('article',{name:'Od szczegółu do ogółu'});
  const play=card.getByRole('button',{name:'Odtwórz podgląd'}), pause=card.getByRole('button',{name:'Wstrzymaj podgląd'});
  // Drive the actual production handler and browser DOM. Playwright clicks use RAF too,
  // so invoke the target button natively and mock frames only inside the page under test.
  await card.evaluate((article)=>{
    const callbacks:FrameRequestCallback[]=[];
    window.requestAnimationFrame=(cb)=>callbacks.push(cb);
    window.cancelAnimationFrame=()=>{};
    (article.querySelector('.controls button') as HTMLButtonElement).click();
    const start=performance.now();
    callbacks[0](start-50);
    Object.assign(window,{__testFrames:{callbacks,start}});
  });
  await expect(pause).toBeVisible();
  await expect(card).toContainText('0:00 / 0:15');
  const staleAfterRestart=await card.evaluate(async article=>{
    const f=(window as unknown as {__testFrames:{callbacks:FrameRequestCallback[];start:number}}).__testFrames;
    const button=article.querySelector('.controls button') as HTMLButtonElement;
    button.click(); await Promise.resolve();
    button.click(); await Promise.resolve();
    const count=f.callbacks.length;
    f.callbacks[1](f.start+8000);
    return f.callbacks.length-count;
  });
  expect(staleAfterRestart).toBe(0);
  await expect(pause).toBeVisible();
  await expect(card).toContainText('0:00 / 0:15');
  await pause.evaluate(el=>(el as HTMLButtonElement).click()); await expect(play).toBeVisible();
  for(const [cut,at] of [['plan średni',5],['plan ogólny',10]] as const){
    await card.getByRole('button',{name:'Przejdź do ujęcia: '+cut}).evaluate(el=>(el as HTMLButtonElement).click());
    await expect(play).toBeVisible();
    await play.evaluate((el)=>{
      (el as HTMLButtonElement).click();
      const f=(window as unknown as {__testFrames:{callbacks:FrameRequestCallback[]}}).__testFrames;
      f.callbacks[f.callbacks.length-1](performance.now()-50);
    });
    await expect(card).toContainText('0:'+String(at).padStart(2,'0')+' / 0:15');
    await expect(card.locator('svg text')).toContainText(cut.toLocaleUpperCase('pl'));
  }
});
