import { expect,test } from '@playwright/test';

test('Polish selected-only comparison and preview preserve stable IDs and work counts',async({page})=>{
  await page.goto('/?demo=krakow&lang=pl');
  await page.getByRole('button',{name:'Znajdź ujęcia'}).click();
  await expect(page.getByRole('heading',{name:'Wybierz do 3 pomysłów'})).toBeFocused();
  await expect(page.locator('#panel')).toHaveAttribute('lang','pl');
  const a=page.getByRole('checkbox',{name:/^A · Zanim/}),c=page.getByRole('checkbox',{name:/^C · Druga/});
  await a.focus();await page.keyboard.press('Space');await c.check();
  await page.getByText('Dziennik prób',{exact:true}).click();
  await expect(page.locator('output')).toHaveText('Brak szczegółowej analizy');
  await page.getByRole('button',{name:'Analizuj i porównaj (2)'}).click();
  await expect(page.getByRole('heading',{name:'Dwa sposoby na film'})).toBeVisible();
  expect(await page.locator('article[id^=idea-]').evaluateAll(el=>el.map(e=>e.id))).toEqual(['idea-A','idea-C']);
  const before=await page.locator('output').textContent();
  expect(before).toContain('A:analysis'); expect(before).toContain('C:analysis'); expect(before).not.toContain('B:analysis');
  const en=page.getByRole('button',{name:'English',exact:true});await en.focus();await page.keyboard.press('Enter');
  await expect(en).toBeFocused();
  await expect(page.getByRole('heading',{name:'Two ways to film'})).toBeVisible();
  expect(await page.locator('output').textContent()).toBe(before);
  const pl=page.getByRole('button',{name:'Polski',exact:true});await pl.focus();await page.keyboard.press('Enter');
  await expect(pl).toBeFocused();
  await expect(page.getByRole('heading',{name:'Dwa sposoby na film'})).toBeVisible();
  expect(await page.locator('output').textContent()).toBe(before);
  await page.locator('article#idea-A').getByRole('button',{name:'Odtwórz próbkę'}).click();
  await expect(page.getByRole('region',{name:'Przykładowy film'})).toBeVisible();
  await expect(page.getByRole('slider',{name:'Przewiń próbkę'})).toBeVisible();
  await page.getByRole('button',{name:'Przejdź do ujęcia 2'}).click();
  expect(await page.locator('output').textContent()).toBe(before);
  await expect(page.getByRole('button',{name:'Wybierz ten plan'})).toBeVisible();
});

test('same restrictions, unknown access, walk values and Warsaw time in the Polish view',async({page})=>{
  await page.goto('/?demo=mapped&lang=pl');
  await page.getByRole('button',{name:'Znajdź ujęcia'}).click();
  await expect(page.getByText(/Dostęp niepotwierdzony/)).toBeVisible();
  await page.getByRole('checkbox',{name:/^A · /}).check();
  await page.getByRole('button',{name:'Przeanalizuj 1 pomysł'}).click();
  const walking=page.getByRole('region',{name:'Trasa piesza z mapy'});
  await expect(walking).toBeVisible();
  await expect(page.getByText('Brak sprawdzenia dostępu do trasy i punktów widokowych.').first()).toBeVisible();
  await expect(walking.getByRole('link',{name:/OpenStreetMap/})).toHaveAttribute('href','https://www.openstreetmap.org/copyright');
  await expect(walking.getByText(/50,\d{5}; 19,\d{5}/).first()).toBeVisible();
  await walking.getByLabel('Ścieżki i punkty widokowe na tej trasie').selectOption({label:'Odcinek zamknięty lub prywatny'});
  await walking.getByRole('button',{name:'Sprawdź trasę ponownie'}).click();
  await expect(page.getByText('Zgłoszono zamkniętą lub prywatną ścieżkę albo punkt widokowy.').first()).toBeVisible();
  await expect(page.getByRole('button',{name:'Odtwórz próbkę'})).toHaveCount(0);
});

test('Polish aerial copy never becomes approval or publishes report or place data',async({page})=>{
  await page.goto('/?demo=sail&lang=pl');
  await page.getByRole('button',{name:'Znajdź ujęcia'}).click();
  await page.getByRole('checkbox',{name:/^S · /}).check();
  await page.getByRole('button',{name:'Przeanalizuj 1 pomysł'}).click();
  const official=page.getByRole('region',{name:'Sprawdzenie przestrzeni powietrznej'});
  await expect(official).toBeVisible();
  await expect(page.getByText('Brak instrukcji lotu.',{exact:false}).first()).toBeVisible();
  await expect(page.getByRole('button',{name:/Wybierz ten plan/})).toBeDisabled();
  await official.getByText('Sprawdź dane',{exact:true}).click();
  const link=official.getByRole('link',{name:/DroneTower/});
  await expect(link).toHaveAttribute('href','https://www.pansa.pl/en/dronetower/');
  await expect(link).toHaveAttribute('referrerpolicy','no-referrer');
});

test('existing Polish site prohibitions still withhold the curated results',async({page})=>{
  await page.goto('/?demo=mapped&lang=pl');
  await page.getByText('Ograniczenia w tym miejscu',{exact:true}).click();
  await page.getByLabel('Znane ograniczenie na miejscu').selectOption({label:'Zakaz fotografowania'});
  await page.getByRole('button',{name:'Zapisz ograniczenie'}).click();
  await page.getByRole('button',{name:'Znajdź ujęcia'}).click();
  await expect(page.getByRole('heading',{name:'Nie pokazujemy rekomendacji'})).toBeVisible();
  await expect(page.getByText('Zgłoszono zakaz fotografowania w tym miejscu.')).toBeVisible();
  await expect(page.locator('input[id^=idea-]')).toHaveCount(0);
});

test('Polish restored selection stays visible with three choices at double text size',async({page})=>{
  await page.setViewportSize({width:320,height:480});
  await page.goto('/?demo=four&lang=pl');
  await page.addStyleTag({content:':root { font-size: 200% !important }'});
  await page.getByRole('button',{name:'Znajdź ujęcia'}).click();
  const a=page.locator('#idea-A'), b=page.locator('#idea-B'), c=page.locator('#idea-C');
  await a.focus();await page.keyboard.press('Space');await page.keyboard.press('Tab');await page.keyboard.press('Space');await page.keyboard.press('Tab');await page.keyboard.press('Space');
  for(const item of [a,b,c])await expect(item).toBeChecked();
  await page.getByRole('button',{name:'Analizuj i porównaj (3)'}).click();
  await expect(page.getByRole('heading',{name:'Trzy sposoby na film'})).toBeVisible();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(320);
  const back=page.getByRole('button',{name:'Zmień wybór'});await back.focus();await page.keyboard.press('Enter');
  await expect(c).toBeFocused();
  await expect(c).toBeInViewport({ratio:1});
  await expect.poll(()=>c.evaluate((el)=>{
    const r=el.getBoundingClientRect();
    const st=getComputedStyle(el),ring=parseFloat(st.outlineWidth)+parseFloat(st.outlineOffset);
    return document.elementFromPoint(r.left+r.width/2,r.top+r.height/2)===el && st.outlineStyle!=='none' && ring>0 && r.top>=ring && r.bottom+ring<=innerHeight;
  })).toBe(true);
});

test('a later known photography ban revokes an open Polish preview',async({page,context})=>{
  await page.goto('/?demo=krakow&lang=pl');
  await page.getByRole('button',{name:'Znajdź ujęcia'}).click();
  await page.getByRole('checkbox',{name:/^A · /}).check();
  await page.getByRole('button',{name:'Przeanalizuj 1 pomysł'}).click();
  await page.getByRole('button',{name:'Odtwórz próbkę'}).click();
  await expect(page.getByRole('region',{name:'Przykładowy film'})).toBeVisible();
  const other=await context.newPage();
  await other.goto('/');
  await other.evaluate(()=>localStorage.setItem('smartscout-restrictions-v1',JSON.stringify({'Rynek Główny, Kraków':{ground:'photography-forbidden'}})));
  await expect(page.getByRole('heading',{name:'Wstrzymano rekomendację'})).toBeVisible();
  await expect(page.getByText('Zgłoszono zakaz fotografowania w tym miejscu.')).toBeVisible();
  await expect(page.getByRole('region',{name:'Przykładowy film'})).toHaveCount(0);
});
