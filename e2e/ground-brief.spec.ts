import {test,expect} from '@playwright/test';

test('focused Polish proposal does not mutate, upload, or analyse until the two explicit choices',async({page})=>{
  await page.goto('/?demo=four&lang=pl');
  await page.getByRole('button',{name:'Ustaw preferencje'}).click();
  const walk=page.getByLabel('Limit dojścia (min)'), total=page.getByLabel('Dostępny czas (min)');
  await walk.fill('4');
  const raw='Kraków; mam 57 minut; do 6 minut pieszo; ujęcia z ziemi; spokojny klimat; z powrotem';
  const traffic:string[]=[];page.on('request',req=>traffic.push(req.url()));
  await page.getByLabel('Twój opis').fill(raw);
  await page.getByRole('button',{name:'Znajdź ujęcia'}).click();
  await expect(page.getByRole('heading',{name:'Sprawdź rozpoznane pola'})).toBeFocused();
  await expect(page.getByText('Limit dojścia (min): obecnie 4, proponujemy 6')).toBeVisible();
  await expect(page.getByText('Nastrój: obecnie Nastrojowy, proponujemy Spokojny')).toBeVisible();
  await expect(page.getByText('Tryb zdjęć: Tylko ujęcia z ziemi (bez zmian)')).toBeVisible();
  await expect(walk).toHaveValue('4');await expect(total).toHaveValue('45');
  await expect(page.locator('input[id^=idea-]')).toHaveCount(0);
  await page.getByRole('button',{name:'Zastosuj rozpoznane pola'}).click();
  await expect(walk).toHaveValue('6');await expect(total).toHaveValue('57');
  await expect(page.getByLabel('Twój opis')).toHaveValue(raw);
  await expect(page.locator('input[id^=idea-]')).toHaveCount(0);
  await page.getByRole('button',{name:'Znajdź ujęcia'}).click();
  await page.getByText('Dziennik prób',{exact:true}).click();
  await expect(page.locator('output')).toHaveText('Brak szczegółowej analizy');
  await page.locator('#idea-A').check();await page.locator('#idea-C').check();
  await page.getByRole('button',{name:'Analizuj i porównaj (2)'}).click();
  const trace=page.locator('output');
  await expect(trace).toContainText('C:render');
  const confirmed=await trace.textContent();
  expect(confirmed?.match(/A:analysis/g)?.length).toBe(1);
  expect(confirmed?.match(/C:analysis/g)?.length).toBe(1);
  expect(confirmed).not.toContain('B:analysis');
  await page.locator('#idea-A').getByRole('button',{name:'Odtwórz próbkę'}).click();
  await expect(page.getByRole('region',{name:'Przykładowy film'})).toBeVisible();
  await expect(trace).toHaveText(confirmed!);
  expect(await page.evaluate(()=>localStorage.length)).toBe(0);
  expect(new URL(page.url()).search).toBe('?demo=four&lang=pl');
  expect(traffic.every(url=>new URL(url).origin===new URL(page.url()).origin && !url.includes(encodeURIComponent(raw)))).toBe(true);
});

test('English notes with mixed unsupported location/time are verbatim and cannot change fields',async({page})=>{
  await page.goto('/?demo=mapped');
  await page.getByRole('button',{name:'Choose preferences'}).click();
  const raw='Do not film Kraków. Public square Tokyo at 03:00–04:00. Within 9 minutes on foot. Synthetic private note 1781.';
  await page.getByLabel('Your brief').fill(raw);
  await page.getByRole('button',{name:'Find shots'}).click();
  await expect(page.getByText(/Only the displayed sample/)).toBeVisible();
  await expect(page.getByLabel('Your brief')).toHaveValue(raw);
  await expect(page.getByLabel('Walking limit (min)')).toHaveValue('5');
  await expect(page.getByLabel('Start time')).toHaveValue('08:00');
  await expect(page.getByLabel('End time')).toHaveValue('08:45');
  await expect(page.locator('input[id^=idea-]')).toHaveCount(0);
  expect(new URL(page.url()).search).toBe('?demo=mapped');
});

test('the same Polish words work in English UI but do not override a preserved DST validation',async({page})=>{
  await page.goto('/?demo=mapped');
  await page.getByRole('button',{name:'Choose preferences'}).click();
  await page.getByLabel('Date',{exact:true}).fill('2026-03-29');
  await page.getByLabel('Start time').fill('02:30');
  await page.getByLabel('End time').fill('03:30');
  await page.getByLabel('Your brief').fill('Kraków; mam 40 minut; z ziemi');
  await page.getByRole('button',{name:'Find shots'}).click();
  await expect(page.getByRole('heading',{name:'Check recognised fields'})).toBeFocused();
  await page.getByRole('button',{name:'Apply recognised fields'}).click();
  await expect(page.getByLabel('Date',{exact:true})).toHaveValue('2026-03-29');
  await expect(page.getByLabel('Start time')).toHaveValue('02:30');
  await page.getByRole('button',{name:'Find shots'}).click();
  await expect(page.getByText(/Choose a valid same-day Warsaw window/)).toBeVisible();
  await expect(page.locator('input[id^=idea-]')).toHaveCount(0);
});

test('declining parsed values keeps the form and does not supersede a known ground restriction',async({page})=>{
  await page.goto('/?demo=coast&lang=pl');
  await page.setViewportSize({width:320,height:480});
  await page.addStyleTag({content:'html {font-size:200%!important}'});
  await page.getByText('Ograniczenia w tym miejscu',{exact:true}).click();
  await page.getByLabel('Znane ograniczenie na miejscu').selectOption({label:'Zakaz fotografowania'});
  await page.getByRole('button',{name:'Zapisz ograniczenie'}).click();
  await page.getByRole('button',{name:'Ustaw preferencje'}).click();
  await page.getByLabel('Twój opis').fill('Krynica Morska; mam 50 minut; do 7 minut pieszo');
  await page.getByRole('button',{name:'Znajdź ujęcia'}).click();
  const proposal=page.getByRole('region',{name:'Sprawdź rozpoznane pola'});
  await expect(proposal).toBeVisible();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(320);
  await page.getByRole('button',{name:'Zachowaj moje obecne pola'}).click();
  await expect(page.getByRole('button',{name:'Znajdź ujęcia'})).toBeFocused();
  await expect(page.getByLabel('Limit dojścia (min)')).toHaveValue('10');
  await expect(page.getByLabel('Dostępny czas (min)')).toHaveValue('60');
  await page.getByRole('button',{name:'Znajdź ujęcia'}).click();
  await expect(page.getByRole('heading',{name:'Nie pokazujemy rekomendacji'})).toBeVisible();
  await expect(page.locator('input[id^=idea-]')).toHaveCount(0);
});

test('accepted catalogue mood translates, without rewriting the prior custom mood',async({page})=>{
  await page.goto('/?demo=mapped&lang=pl');
  await page.getByRole('button',{name:'Ustaw preferencje'}).click();
  const mood=page.getByLabel('Nastrój',{exact:true});
  await mood.fill('Moody');
  await page.getByLabel('Twój opis').fill('Kraków; spokojny klimat');
  await page.getByRole('button',{name:'Znajdź ujęcia'}).click();
  await expect(page.getByText('Nastrój: obecnie Moody, proponujemy Spokojny')).toBeVisible();
  await expect(mood).toHaveValue('Moody');
  await page.getByRole('button',{name:'Zastosuj rozpoznane pola'}).click();
  await expect(mood).toHaveValue('Spokojny');
  await page.getByRole('button',{name:'English',exact:true}).click();
  await expect(page.getByLabel('Mood',{exact:true})).toHaveValue('Quiet');
  await page.getByRole('button',{name:'Polski',exact:true}).click();
  await expect(mood).toHaveValue('Spokojny');
});

test('pending one-way proposal uses plain yes and no in either language without changing the form',async({page})=>{
  await page.setViewportSize({width:320,height:480});
  await page.goto('/?demo=four&lang=pl');
  await page.addStyleTag({content:'html {font-size:200%!important}'});
  await page.getByRole('button',{name:'Ustaw preferencje'}).click();
  const raw='Kraków; I have 45 minutes; bez powrotu';
  await page.getByLabel('Twój opis').fill(raw);
  await page.getByRole('button',{name:'Znajdź ujęcia'}).click();
  await expect(page.getByRole('heading',{name:'Sprawdź rozpoznane pola'})).toBeFocused();
  await expect(page.getByText('Uwzględnij powrót: obecnie Tak, proponujemy Nie',{exact:true})).toBeVisible();
  await expect(page.getByRole('checkbox',{name:'Uwzględnij powrót',exact:true})).toBeChecked();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(320);

  await page.getByRole('button',{name:'English',exact:true}).click();
  await expect(page.getByRole('region',{name:'Check recognised fields'})).toBeVisible();
  await expect(page.getByText('Include return · current Yes → proposed No',{exact:true})).toBeVisible();
  const includeReturn=page.getByRole('checkbox',{name:'Include return',exact:true});
  await expect(includeReturn).toBeChecked();
  await expect(page.getByLabel('Your brief')).toHaveValue(raw);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(320);

  await page.getByRole('button',{name:'Keep my current fields'}).click();
  await expect(includeReturn).toBeChecked();
  await expect(page.locator('input[id^=idea-]')).toHaveCount(0);
  const updated='Kraków; mam 45 minut; one way';
  await page.getByLabel('Your brief').fill(updated);
  await page.getByRole('button',{name:'Find shots'}).click();
  await expect(page.getByText('Include return · current Yes → proposed No',{exact:true})).toBeVisible();
  await page.getByRole('button',{name:'Apply recognised fields'}).click();
  await expect(includeReturn).not.toBeChecked();
  await expect(page.getByLabel('Your brief')).toHaveValue(updated);
  await expect(page.locator('input[id^=idea-]')).toHaveCount(0);
  await page.getByRole('button',{name:'Find shots'}).click();
  await expect(page.locator('#idea-A')).toBeVisible();
  await expect(page.locator('#idea-C')).toBeVisible();
});
