import {test, expect, type Page} from '@playwright/test';

const ns='http://www.topografix.com/GPX/1/1';
const pt=(lat:number,lon:number)=>`<trkpt lat="${lat}" lon="${lon}"><time>2020-01-02T03:04:05Z</time></trkpt>`;
const wrap=(body:string)=>`<gpx xmlns="${ns}" version="1.1" creator="test"><metadata><name>PRIVATE TEST LABEL</name></metadata>${body}</gpx>`;
const seg=(...points:string[])=>'<trkseg>'+points.join('')+'</trkseg>';
const track=(...segments:string[])=>wrap('<trk>'+segments.join('')+'</trk>');
const recorded=track(seg(pt(0,179.9994),pt(0.0003,179.9999),pt(0,-179.9996)));
async function place(page:Page,lat:string,lon:string){
  await page.locator('#latitude').fill(lat);await page.locator('#longitude').fill(lon);
  await page.locator('form button[type="submit"]').click();
}
async function setPair(page:Page){
  await place(page,'0','179.9994');await place(page,'0','-179.9996');
}
async function load(page:Page,body:string){
  await page.locator('#local-walk-gpx').setInputFiles({name:'private-test-only.gpx',mimeType:'application/gpx+xml',buffer:Buffer.from(body)});
}
for(const pl of [false,true]) test('explicit local walking track, offline and ephemeral '+(pl?'PL':'EN'),async({page,context})=>{
  await page.goto('/world'+(pl?'?lang=pl':''));await page.evaluate(()=>navigator.serviceWorker.ready);await page.waitForFunction(()=>!!navigator.serviceWorker.controller);
  await context.setOffline(true);await page.reload();await setPair(page);
  const external:string[]=[];page.on('request',req=>external.push(req.url()));
  await expect(page.getByLabel(pl?'Wczytaj ślad pieszy':'Import a walking track')).toHaveCount(1);
  await load(page,recorded);
  await expect(page.getByTestId('track-length')).toContainText('130');
  await expect(page.getByTestId('track-geometry').locator('polyline')).toHaveCount(1);
  await expect(page.getByTestId('track-source')).toContainText(pl?'lokalnego pliku GPX':'local GPX file');
  await expect(page.getByTestId('track-snap')).toContainText('0 m');
  await expect(page.locator('.evidence').getByText(/Unmapped|Brak zmapowanej/)).toHaveCount(0);
  expect(await page.locator('body').innerText()).not.toContain('PRIVATE TEST LABEL');
  expect(await page.locator('body').innerText()).not.toContain('2020-01-02');
  expect(await page.locator('#local-walk-gpx').inputValue()).toBe('');
  await expect(page.getByRole('button',{name:pl?'Usuń wczytany ślad':'Forget imported track'})).toBeVisible();
  expect(external).toEqual([]);await page.reload();await setPair(page);await expect(page.getByTestId('track-length')).toHaveCount(0);
});
test('gaps, invalid file, ambiguous match, and resource limits leave original fallback intact',async({page})=>{
  await page.goto('/world');await setPair(page);const s=pt(0,179.9994),m=pt(0.0003,179.9999),e=pt(0,-179.9996);
  for(const candidate of [track(seg(s,m),seg(m,e)),track(seg(s,m,e),seg(e,m,s)),track(seg(s,pt(60,0),e)),
    track(seg(s,pt(95,0),e)),wrap('<rte><rtept lat="0" lon="0"/></rte>'),'<gpx>',wrap('<trk>'+seg(...Array(4097).fill(s))+'</trk>'),'a'.repeat(1024*1024+1)]){
    await load(page,candidate);await expect(page.getByTestId('track-feedback')).toBeVisible();
    await expect(page.getByText('Unmapped · planning estimate only')).toBeVisible();await expect(page.getByTestId('track-length')).toHaveCount(0);
  }
  await load(page,recorded);await expect(page.getByTestId('track-length')).toBeVisible();await page.getByRole('button',{name:'Forget imported track'}).click();await expect(page.getByText('Unmapped · planning estimate only')).toBeVisible();
});
test('recorded ground prohibition blocks import, route and creative plan',async({page})=>{
  await page.goto('/world');await setPair(page);await load(page,recorded);await expect(page.getByTestId('track-length')).toBeVisible();
  await page.locator('#site').selectOption('access-closed');await expect(page.getByText('Ground study withheld')).toBeVisible();
  await expect(page.locator('#local-walk-gpx')).toHaveCount(0);await expect(page.getByTestId('track-geometry')).toHaveCount(0);
  await expect(page.locator('.study button.primary')).toHaveCount(0);
});
test('a separately reported point along the imported portion also withholds the study',async({page})=>{
  await page.goto('/world');await place(page,'0.0003','179.9999');await place(page,'0.0006','179.9999');await page.locator('#site').selectOption('access-closed');
  await page.getByRole('radio').nth(0).check();await place(page,'0','179.9994');await page.getByRole('radio').nth(1).check();await place(page,'0','-179.9996');
  await load(page,recorded);await expect(page.getByText('Ground study withheld')).toBeVisible();await expect(page.getByTestId('track-geometry')).toHaveCount(0);await expect(page.locator('.study button.primary')).toHaveCount(0);
});

test('unexpected segment children and declared non-UTF-8 are not silently joined',async({page})=>{
  await page.goto('/world');await setPair(page);
  const a=pt(0,179.9994),mid=pt(.0003,179.9999),b=pt(0,-179.9996);
  for(const body of [track(seg(a,'<trkpt xmlns="urn:unsupported"/>',mid,b)), '<?xml version="1.0" encoding="ISO-8859-1"?>'+recorded, '<!DOCTYPE gpx>'+recorded]){
    await load(page,body);await expect(page.getByTestId('track-feedback')).toHaveText(/valid UTF-8 GPX 1.1 track/);
    await expect(page.getByTestId('track-length')).toHaveCount(0);
  }
});
test('changing pins invalidates an already-started local file read, and a forgotten track leaves no storage changes',async({page})=>{
  await page.addInitScript(()=>{
    const fileRead=File.prototype.arrayBuffer;
    Object.defineProperty(File.prototype,'arrayBuffer',{value:async function(this:File){
      if(this.name==='delayed.gpx')await new Promise<void>(r=>{(window as Window & {finishWalkRead?:()=>void}).finishWalkRead=r;});
      return fileRead.call(this);
    }});
  });
  await page.goto('/world');await setPair(page);
  const storage=()=>page.evaluate(async()=>({local:{...localStorage},session:{...sessionStorage},
    dbs:(await indexedDB.databases()).map(x=>x.name).sort(),url:location.href}));
  const before=await storage();
  await page.locator('#local-walk-gpx').setInputFiles({name:'delayed.gpx',mimeType:'application/gpx+xml',buffer:Buffer.from(recorded)});
  await expect(page.getByText('Reading local file…')).toBeVisible();
  await place(page,'0','-179.9986');
  await page.evaluate(()=>(window as Window & {finishWalkRead?:()=>void}).finishWalkRead?.());
  await expect(page.getByTestId('track-length')).toHaveCount(0);await place(page,'0','-179.9996');
  await load(page,recorded);await expect(page.getByTestId('track-length')).toBeVisible();
  await page.getByRole('button',{name:'Forget imported track'}).click();await expect(page.getByTestId('track-length')).toHaveCount(0);
  expect(await storage()).toEqual(before);
});
test('pagehide forgets the imported track and back navigation does not restore it',async({page})=>{
  await page.goto('/world');await setPair(page);await load(page,recorded);
  await expect(page.getByTestId('track-length')).toBeVisible();
  await page.evaluate(()=>window.dispatchEvent(new PageTransitionEvent('pagehide',{persisted:true})));
  await expect(page.getByTestId('track-length')).toHaveCount(0);await expect(page.getByText('Unmapped · planning estimate only')).toBeVisible();
  await load(page,recorded);await expect(page.getByTestId('track-length')).toBeVisible();
  await page.locator('header a').click();await page.waitForURL(u=>u.pathname==='/');await page.goBack();
  await expect(page.getByTestId('track-length')).toHaveCount(0);
});
