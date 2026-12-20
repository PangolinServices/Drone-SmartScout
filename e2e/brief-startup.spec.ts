import {expect, test} from '@playwright/test';

for(const lang of ['en','pl'] as const){
  test('curated planner accepts no local actions until startup: '+lang,async({page})=>{
    const route=lang==='pl'?'/?demo=mapped&lang=pl':'/?demo=mapped';
    const documents:string[]=[];
    const release=Promise.withResolvers<void>();
    page.on('request',req=>{if(req.isNavigationRequest()&&req.frame()===page.mainFrame())documents.push(new URL(req.url()).search);});
    await page.route(/\/_app\/immutable\/entry\/start[^/]*\.js(?:\?|$)/,async request=>{await release.promise;await request.continue();});
    try{
      await page.goto(route,{waitUntil:'commit'});
      await expect(page.getByRole('heading',{name:'What would you like to capture?'})).toBeVisible();
      await expect(page.locator('header button:enabled, main :is(button,input,select,textarea):enabled')).toHaveCount(0);
      await expect(page.getByRole('status').filter({hasText:'JavaScript'})).toBeVisible();
      await expect(page.getByRole('link',{name:/Atlas świata po polsku/})).toHaveAttribute('href','/world?lang=pl');
      const submit=page.getByRole('button',{name:'Find shots'});await submit.scrollIntoViewIfNeeded();
      const bounds=await submit.boundingBox();
      if(!bounds)throw Error('Missing native submit');
      await page.mouse.click(bounds.x+bounds.width/2,bounds.y+bounds.height/2);
      await page.keyboard.press('Enter');
      expect(documents).toEqual([new URL(route,'http://127.0.0.1').search]);
    }finally{release.resolve();}
    const submit=page.getByRole('button',{name:lang==='pl'?'Znajdź ujęcia':'Find shots'});
    await expect(submit).toBeEnabled();await submit.focus();await page.keyboard.press('Enter');
    await expect(page.getByRole('heading',{name:lang==='pl'?'Wybierz do 3 pomysłów':'Choose up to 3 ideas'})).toBeFocused();
    expect(documents).toEqual([new URL(route,'http://127.0.0.1').search]);
  });
}
