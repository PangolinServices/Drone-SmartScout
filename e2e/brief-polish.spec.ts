import { test,expect } from '@playwright/test';

test('curated Polish draft and stable settings survive a keyboard locale switch and scoped navigation',async({page})=>{
  await page.goto('/?demo=mapped&lang=pl');
  await expect(page.getByRole('heading',{name:'Co chcesz sfilmować?'})).toBeVisible();
  await expect(page.locator('#panel')).toHaveAttribute('lang','pl');
  await page.getByRole('button',{name:'Ustaw preferencje'}).click();
  const privateText='Tylko moja notatka w języku polskim.';
  await page.getByLabel('Twój opis').fill(privateText);
  await page.getByLabel('Sprzęt').selectOption({label:'Telefon'});
  await page.getByLabel('Data',{exact:true}).fill('2026-03-29');
  await page.getByLabel('Godzina rozpoczęcia').fill('02:30');
  await page.getByLabel('Godzina zakończenia').fill('03:30');
  await page.getByLabel('Limit dojścia (min)').fill('7');
  const english=page.getByRole('button',{name:'English',exact:true});await english.focus();await page.keyboard.press('Enter');
  await expect(english).toBeFocused();
  await expect(page.locator('#panel')).toHaveAttribute('lang','en');
  await expect(page.getByLabel('Your brief')).toHaveValue(privateText);
  await expect(page.getByLabel('Equipment')).toHaveValue('Phone');
  await expect(page.getByLabel('Date',{exact:true})).toHaveValue('2026-03-29');
  const polish=page.getByRole('button',{name:'Polski',exact:true});await polish.focus();await page.keyboard.press('Enter');
  await expect(polish).toBeFocused();
  await expect(page.getByLabel('Limit dojścia (min)')).toHaveValue('7');
  await page.getByRole('button',{name:'Znajdź ujęcia'}).click();
  await expect(page.getByText(/Zmień godziny na taki przedział/)).toBeVisible();
  expect(new URL(page.url()).search).toBe('?demo=mapped&lang=pl');
  expect(await page.evaluate(()=>localStorage.length)).toBe(0);
  await expect(page.getByRole('link',{name:/Wybierz miejsce na świecie/})).toHaveAttribute('href','/world?lang=pl');
});

test('curated Polish examples respect downstream language and known photography prohibitions',async({page})=>{
  await page.goto('/?lang=pl');
  await page.getByRole('button',{name:'Wypróbuj przykład'}).click();
  await expect(page.getByLabel('Twój opis')).toHaveValue(/Mam 45 minut/);
  await page.getByText('Ograniczenia w tym miejscu',{exact:true}).click();
  await page.getByLabel('Znane ograniczenie na miejscu').selectOption({label:'Zakaz fotografowania'});
  await page.getByRole('button',{name:'Zapisz ograniczenie'}).click();
  await expect(page.getByRole('alert')).toContainText('Zapisano ograniczenie');
  await page.getByRole('button',{name:'Znajdź ujęcia'}).click();
  await expect(page.getByRole('heading',{name:'Wybierz do 3 pomysłów'})).toBeFocused();
  await expect(page.locator('#panel')).toHaveAttribute('lang','pl');
  await expect(page.getByRole('heading',{name:'Nie pokazujemy rekomendacji'})).toBeVisible();
  await page.getByRole('button',{name:'Zmień opis'}).click();
  await expect(page.getByLabel('Twój opis')).toHaveValue(/Mam 45 minut/);
});

test('new Polish free text is kept as notes and cannot silently open curated results',async({page})=>{
  await page.goto('/?lang=pl');
  const draft=page.getByLabel('Twój opis');
  await draft.fill('Zrób zdjęcia w Tokio i wróć za godzinę');
  await page.getByRole('button',{name:'Znajdź ujęcia'}).click();
  await expect(page.getByText(/Ten opis nie pasuje do gotowego przykładu/)).toBeVisible();
  await expect(page.getByRole('heading',{name:'Wybierz do 3 pomysłów'})).toHaveCount(0);
  await expect(draft).toHaveValue('Zrób zdjęcia w Tokio i wróć za godzinę');
});

test('Polish language stays on the brief handoff, not in private URLs, network, or outing geometry',async({browser})=>{
  const context=await browser.newContext({locale:'en-US',timezoneId:'America/Adak',viewport:{width:320,height:480}});
  try{
    const page=await context.newPage(), requests:string[]=[];
    page.on('request',req=>requests.push(req.url()));
    await page.goto('/?demo=coast&lang=pl');
    await expect(page.getByLabel('Twój opis')).toHaveValue(/Mam 60 minut/);
    await page.addStyleTag({content:'html {font-size:200%}'});
    await page.getByRole('button',{name:'Ustaw preferencje'}).click();
    await expect(page.getByLabel('Data',{exact:true})).toHaveValue('2026-12-19');
    await expect(page.getByLabel('Godzina rozpoczęcia')).toHaveValue('08:00');
    await expect(page.getByLabel('Godzina zakończenia')).toHaveValue('09:00');
    expect(await page.locator('#panel').evaluate(el=>el.scrollWidth <= el.clientWidth + 1)).toBe(true);
    await page.getByRole('button',{name:'Znajdź ujęcia'}).click();
    await expect(page.getByRole('heading',{name:'Wybierz do 3 pomysłów'})).toBeVisible();
    await expect(page.getByText('Tam, gdzie kończy się chodnik',{exact:true})).toBeVisible();
    await page.getByRole('button',{name:'Zmień opis'}).click();
    await page.getByRole('link',{name:/Wybierz miejsce na świecie/}).click();
    await expect(page.locator('html')).toHaveAttribute('lang','pl');
    await page.getByRole('link',{name:'Wróć do planera'}).click();
    await expect(page.locator('#panel')).toHaveAttribute('lang','pl');
    expect(requests.every(url=>new URL(url).origin===new URL(page.url()).origin)).toBe(true);
  }finally{await context.close();}
});

test('only untouched built-in fixture defaults are displayed in Polish',async({page})=>{
  await page.goto('/?demo=mapped&lang=pl');
  await page.getByRole('button',{name:'Ustaw preferencje'}).click();
  await expect(page.getByLabel('Nastrój')).toHaveValue('Nastrojowy');
  await expect(page.getByLabel('Temat',{exact:true})).toHaveValue('Kraków przed przebudzeniem');
  await page.getByLabel('Nastrój').fill('Moody'); // Deliberately typed English, not a fixture value anymore.
  await page.getByLabel('Temat',{exact:true}).fill('Kraków in my own words');
  await page.getByRole('button',{name:'English',exact:true}).click();
  await page.getByRole('button',{name:'Polski',exact:true}).click();
  await expect(page.getByLabel('Nastrój')).toHaveValue('Moody');
  await expect(page.getByLabel('Temat',{exact:true})).toHaveValue('Kraków in my own words');
});
