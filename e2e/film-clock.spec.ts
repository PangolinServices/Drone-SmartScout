import {expect, test} from '@playwright/test';

for(const lang of ['en','pl'] as const){
  test('early and stale real film frames cannot step back past a chosen cut: '+lang,async({page})=>{
    const pl=lang==='pl';
    await page.goto('/?demo=krakow'+(pl?'&lang=pl':''));
    await page.getByRole('button',{name:pl?'Znajdź ujęcia':'Find shots'}).click();
    await page.locator('#idea-A').check();
    await page.getByRole('button',{name:pl?'Przeanalizuj 1 pomysł':'Analyse 1 idea'}).click();
    await page.getByRole('button',{name:pl?'Zobacz ujęcia':'View shots'}).click();
    const region=page.getByRole('region',{name:pl?'Przykładowy film':'Sample film'});
    const frame=region.locator('.screen span'), selected=page.locator('article[aria-current="step"] h3');
    const transport=region.locator('.transport button');
    await region.getByRole('button',{name:(pl?'Przejdź do ujęcia ':'Jump to shot ')+'2'}).click();
    await expect(selected).toHaveText(pl?'2 · Odsłonięcie':'2 · Reveal');
    await region.evaluate((el)=>{
      const queue:FrameRequestCallback[]=[];
      window.requestAnimationFrame=(fn)=>queue.push(fn);
      window.cancelAnimationFrame=()=>{};
      (el.querySelector('.transport button') as HTMLButtonElement).click();
      const now=performance.now();
      queue[0](now-35);
      Object.assign(window,{previewTest:{queue,now}});
    });
    await expect(frame).toContainText('00:04 / 00:15');
    await expect(selected).toHaveText(pl?'2 · Odsłonięcie':'2 · Reveal');
    const jump=region.getByRole('button',{name:(pl?'Przejdź do ujęcia ':'Jump to shot ')+'3'});
    await jump.evaluate(el=>(el as HTMLButtonElement).click());
    const stale=await region.evaluate(()=>{
      const f=(window as unknown as {previewTest:{queue:FrameRequestCallback[];now:number}}).previewTest;
      const before=f.queue.length;
      f.queue[1](f.now+60000);
      return f.queue.length-before;
    });
    expect(stale).toBe(0);
    await expect(frame).toContainText('00:10 / 00:15');
    await expect(selected).toHaveText(pl?'3 · Kadr końcowy':'3 · Closing view');
    await region.evaluate(()=>{
      const f=(window as unknown as {previewTest:{queue:FrameRequestCallback[]}}).previewTest;
      f.queue.at(-1)?.(performance.now()-30);
    });
    await expect(frame).toContainText('00:10 / 00:15');
    await transport.evaluate(el=>(el as HTMLButtonElement).click());
    await expect(transport).toHaveText(pl?'Odtwórz':'Play');
    await region.evaluate(()=>{
      const f=(window as unknown as {previewTest:{queue:FrameRequestCallback[]}}).previewTest;
      f.queue.at(-1)?.(performance.now()+9000);
    });
    await expect(frame).toContainText('00:10 / 00:15');
  });
}
