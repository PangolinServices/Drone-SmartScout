import { test, expect } from '@playwright/test';
import { example } from '../src/lib/brief';

test.beforeEach(async ({ page }) => {
  await page.goto('/?demo=krakow');
  await expect(page.getByLabel('Your brief')).toHaveValue(example);
});

test('manual limits survive mode changes and later prompt conflicts require a decision', async ({
  page,
}) => {
  const prompt = page.getByLabel('Your brief');
  const walk = page.getByLabel('Walking limit (min)');
  const preferences = page.getByRole('button', { name: 'Choose preferences' });
  await preferences.click();
  await walk.fill('3');
  await page.getByLabel('Mood').fill('Still and quiet');
  await page.getByLabel('Date', { exact: true }).fill('2026-12-20');
  await page.getByRole('button', { name: 'Describe it' }).click();
  await expect(prompt).toHaveValue(example);
  await expect(page.getByText('Within 3 min on foot')).toBeVisible();
  await preferences.click();
  await expect(page.getByLabel('Mood')).toHaveValue('Still and quiet');
  await expect(page.getByLabel('Date', { exact: true })).toHaveValue('2026-12-20');
  await page.getByLabel('Date', { exact: true }).fill('2026-12-19');
  await prompt.fill(example.replace('five-minute', 'four-minute'));
  await prompt.press('Tab');
  await expect(page.getByText(/current 3 .*proposed 4/)).toBeVisible();
  await page.getByRole('button', { name: 'Find shots' }).click();
  await expect(walk).toHaveValue('3');
  await page.getByRole('button', { name: 'Keep current' }).click();
  await page.getByRole('button', { name: 'Find shots' }).click();
  await expect(page.getByRole('heading', { name: 'Choose up to 3 ideas' })).toBeVisible();
  await expect(page.getByText('Before the shutters lift', { exact: true })).toHaveCount(0);
  await expect(page.getByText('A second skyline', { exact: true })).toBeVisible();
});

test('denied geolocation leaves the search and story available', async ({ context, page }) => {
  await context.grantPermissions([]);
  await page.getByRole('button', { name: 'Choose preferences' }).click();
  await page.getByRole('button', { name: 'Use my location' }).click();
  await expect(page.getByText(/Location unavailable/)).toBeVisible({ timeout: 10000 });
  await expect(page.getByLabel('Your brief')).toHaveValue(example);
  await expect(page.getByLabel('Start', { exact: true })).toHaveValue('Rynek Główny, Kraków');
});

test('model switches preserve the brief and invalidate presets and pack estimates', async ({
  page,
}) => {
  const toggle = page.getByLabel('Include aerial shots');
  const drone = page.getByRole('combobox', { name: 'Drone', exact: true });
  const style = page.getByLabel('Shot style');
  await expect(drone).toHaveCount(0);
  await toggle.check();
  await expect(drone).toHaveValue('Generic');
  await expect(page.getByText('Flight time unknown')).toBeVisible();
  await drone.selectOption({ label: 'DJI Mini 3 Pro' });
  await style.selectOption({ label: 'Partly autonomous' });
  await page.getByLabel('Flight time per battery before reserve').fill('22');
  await page.getByText('Features · simulated profile').click();
  await expect(page.getByLabel(/Dronie/)).toBeChecked();
  await drone.selectOption({ label: 'Generic' });
  await expect(page.getByLabel(/Dronie/)).toHaveCount(0);
  await expect(page.getByText('Flight time unknown')).toBeVisible();
  await expect(style.locator('option:checked')).toHaveText('Manual');
  await toggle.uncheck();
  await expect(style).toHaveCount(0);
  await expect(page.getByLabel('Your brief')).toHaveValue(example);
});

test('unknown locations require an explicit choice of the simulated outing', async ({ page }) => {
  const prompt = page.getByLabel('Your brief');
  await prompt.fill('Paris tomorrow');
  await prompt.press('Tab');
  await page.getByRole('button', { name: 'Find shots' }).click();
  await expect(prompt).toHaveValue('Paris tomorrow');
  await expect(page.getByText('Choose up to 3 ideas')).toHaveCount(0);
  await expect(page.getByText(/Only the displayed sample/)).toContainText('Rynek Główny, Kraków');
  await page.getByRole('button', { name: 'Use displayed sample' }).click();
  await expect(page.getByRole('heading', { name: 'Choose up to 3 ideas' })).toBeVisible();
});
