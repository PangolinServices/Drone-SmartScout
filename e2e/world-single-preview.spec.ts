import {expect, test, type Page} from '@playwright/test';

async function openTwo(page:Page,pl:boolean){
  await page.goto('/world'+(pl?'?lang=pl':''));
  await page.getByRole('button',{name:pl?'Zobacz przykład spaceru nad morzem':'Try a mapped coastal walk'}).click();
  await page.getByRole('button',{name:pl?'Opracuj ujęcia dla tych punktów':'Build a ground study from these pins'}).click();
  await page.getByRole('combobox').selectOption('texture');
  await page.getByRole('button',{name:pl?'Pokaż pomysły na ujęcia':'Explore treatments'}).click();
  await page.getByRole('checkbox').nth(0).check();
  await page.getByRole('checkbox').nth(1).check();
  await page.getByRole('button',{name:pl?'Analizuj i porównaj (2)':'Analyse & compare (2)'}).click();
  return [page.locator('article[data-prepared-treatment=W1]'),page.locator('article[data-prepared-treatment=W2]')] as const;
}

for(const locale of ['en','pl'] as const){
  const pl=locale==='pl';
  const play=pl?'Odtwórz podgląd':'Play schematic preview';
  const pause=pl?'Wstrzymaj podgląd':'Pause schematic preview';

  test('one live World preview owns the clock in '+locale,async({page},info)=>{
    if(pl)await page.emulateMedia({reducedMotion:'reduce'});
    const [a,b]=await openTwo(page,pl);
    if(await page.evaluate(()=>!!navigator.serviceWorker))await page.evaluate(()=>navigator.serviceWorker.ready.then(()=>true));
    const requests:{url:string;method:string;type:string;body:string|null}[]=[];
    page.on('request',req=>requests.push({url:req.url(),method:req.method(),type:req.resourceType(),body:req.postData()}));
    const aClock=a.locator('.controls span'),bClock=b.locator('.controls span');
    const cardNames=pl?['Od szczegółu do ogółu','Od ogółu do szczegółu']:['Start close','Start wide'];
    for(const [card,name] of [[a,cardNames[0]],[b,cardNames[1]]] as const){
      await expect(card).toHaveAccessibleName(name);
      await expect(card.getByRole('button',{name:play+' · '+name,exact:true})).toBeVisible();
    }
    await expect(aClock).toHaveText('0:00 / 0:15');
    await expect(bClock).toHaveText('0:00 / 0:15');
    await a.getByRole('button',{name:play}).click();
    await expect(aClock).not.toHaveText('0:00 / 0:15');
    await b.getByRole('button',{name:play}).click();
    await expect(b.getByRole('button',{name:pause})).toBeVisible();
    await expect(a.getByRole('button',{name:play})).toBeVisible();
    const held=await aClock.textContent(), active=await bClock.textContent();
    await expect(bClock).not.toHaveText(active!);
    await expect(aClock).toHaveText(held!);
    expect(requests).toEqual([]); // Warm Play and handoff must not fetch anything.

    const localeClock=await bClock.textContent();
    await page.getByRole('button',{name:pl?'English':'Polski',exact:true}).click();
    const nextPlay=pl?'Play schematic preview':'Odtwórz podgląd';
    const nextPause=pl?'Pause schematic preview':'Wstrzymaj podgląd';
    await expect(b.getByRole('button',{name:nextPause})).toBeVisible();
    await expect(bClock).not.toHaveText(localeClock!);
    await expect(aClock).toHaveText(held!);
    expect(await page.locator('[data-prepared-treatment]').count()).toBe(2);
    // Installed Chrome may refresh the favicon on the locale URL update.
    // Accept zero requests or exactly that single browser request, here only.
    const localeRequests=requests.splice(0);
    await info.attach('locale requests',{body:JSON.stringify(localeRequests),contentType:'application/json'});
    expect(localeRequests).toEqual(localeRequests.length ? [
      {url:new URL('/mark.svg',page.url()).href,method:'GET',type:'other',body:null},
    ] : []);

    await a.getByRole('button',{name:nextPlay}).click();
    await expect(a.getByRole('button',{name:nextPause})).toBeVisible();
    await expect(b.getByRole('button',{name:nextPlay})).toBeVisible();
    await expect(aClock).not.toHaveText(held!);
    expect(requests).toEqual([]); // Resuming in the new locale must also stay local.
    await page.getByRole('link',{name:pl?'Back to Explore':/Wróć do planera/}).click();
    await expect(page.locator('[data-prepared-treatment]')).toHaveCount(0);
    await page.goBack();
    await expect(page.getByRole('heading',{name:pl?'World location study':'Atlas lokalizacji'})).toBeVisible();
    await expect(page.locator('[data-prepared-treatment]')).toHaveCount(0);
  });

  test('handoff invalidates outgoing queued frames; seeking and revocation never autoplay in '+locale,async({page,context})=>{
    const [a,b]=await openTwo(page,pl);
    const first=a.locator('.controls button'), second=b.locator('.controls button');
    await page.evaluate(()=>{
      const queue:{fn:FrameRequestCallback;at:number}[]=[];
      window.requestAnimationFrame=(fn)=>queue.push({fn,at:performance.now()});
      window.cancelAnimationFrame=()=>{};
      Object.assign(window,{previewTest:{queue}});
    });
    const native=async(locator:typeof first)=>locator.evaluate(el=>(el as HTMLButtonElement).click());
    const frame=async(index:number,future:number)=>page.evaluate(({i,ms})=>{
      const f=(window as unknown as {previewTest:{queue:{fn:FrameRequestCallback;at:number}[]}}).previewTest;
      const before=f.queue.length, request=f.queue.at(i);
      if(request)request.fn(request.at+ms);
      return f.queue.length-before;
    },{i:index,ms:future});
    // Test-owned callbacks emulate a frame delivered anyway after cancellation.
    await native(first);await frame(0,5500);
    const aClock=a.locator('.controls span'),bClock=b.locator('.controls span');
    await expect(aClock).toHaveText('0:05 / 0:15');
    await native(second);
    expect(await frame(1,11000)).toBe(0);
    await expect(aClock).toHaveText('0:05 / 0:15');
    await expect(a.locator('svg text')).toContainText(pl?'PLAN ŚREDNI':'MEDIUM');
    await frame(-1,1800);
    await expect(bClock).toHaveText('0:01 / 0:15');
    await a.getByRole('button',{name:pl?/Przejdź do ujęcia: plan ogólny/:/Jump to wide composition/i}).evaluate(el=>(el as HTMLButtonElement).click());
    await expect(aClock).toHaveText('0:10 / 0:15');
    await expect(a.getByRole('button',{name:play})).toBeVisible();
    await expect(b.getByRole('button',{name:pause})).toBeVisible();
    const other=await context.newPage();await other.goto('/');
    await other.evaluate(()=>localStorage.setItem('smartscout-restrictions-v1',JSON.stringify({'Krynica Morska':{ground:'photography-forbidden'}})));
    await expect(page.locator('[data-prepared-treatment]')).toHaveCount(0);
    expect(await frame(-1,10000)).toBe(0);
    await other.evaluate(()=>localStorage.removeItem('smartscout-restrictions-v1'));
    await expect(page.locator('[data-prepared-treatment]')).toHaveCount(0);
  });
}
