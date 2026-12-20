import {expect, test} from '@playwright/test';

for(const lang of ['en','pl'] as const){
  test('World does not accept or submit input before local startup: '+lang,async({page})=>{
    const route=lang==='pl'?'/world?lang=pl':'/world';
    const documents:string[]=[];
    const release=Promise.withResolvers<void>();
    page.on('request',req=>{if(req.isNavigationRequest()&&req.frame()===page.mainFrame())documents.push(new URL(req.url()).search);});
    await page.route(/\/_app\/immutable\/entry\/start[^/]*\.js(?:\?|$)/,async request=>{await release.promise;await request.continue();});
    try{
      await page.goto(route,{waitUntil:'commit'});
      await expect(page.getByRole('heading',{name:'World location study'})).toBeVisible();
      const controls=page.locator('main :is(button,input,select),header button');
      // These exist in static HTML, but must not accept a lost click or submit a GET.
      expect(await controls.count()).toBe(10);
      await expect(page.locator('main :is(button,input,select):enabled,header button:enabled')).toHaveCount(0);
      await expect(page.getByRole('status').filter({hasText:'JavaScript'})).toBeVisible();
      await expect(page.getByRole('link',{name:/Back to Explore/})).toHaveAttribute('href','/');
      await expect(page.getByRole('link',{name:'Natural Earth'})).toBeVisible();
      const submit=page.locator('form button');await submit.scrollIntoViewIfNeeded();
      const bounds=await submit.boundingBox();
      if(!bounds)throw Error('Missing native submit');
      await page.mouse.click(bounds.x+bounds.width/2,bounds.y+bounds.height/2);
      await page.keyboard.press('Enter');
      expect(documents).toEqual([lang==='pl'?'?lang=pl':'']);
    }finally{release.resolve();}
    await expect(page.locator('html')).toHaveAttribute('lang',lang);
    const example=page.getByRole('button',{name:lang==='pl'?'Zobacz przykład spaceru nad morzem':'Try a mapped coastal walk'});
    await expect(example).toBeEnabled();await example.focus();await page.keyboard.press('Enter');
    await expect(page.getByRole('button',{name:lang==='pl'?'Opracuj ujęcia dla tych punktów':'Build a ground study from these pins'})).toBeVisible();
    expect(documents).toEqual([lang==='pl'?'?lang=pl':'']);
  });
}
