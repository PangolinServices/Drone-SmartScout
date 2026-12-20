import { test, expect } from '@playwright/test';

test('mapped Kraków route requires evidence and keeps it with the offline guide', async ({
  page,
  context,
}) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto('/?demo=mapped');
  await expect(page.getByLabel('Your brief')).not.toHaveValue('');
  await page.getByRole('button', { name: 'Find shots' }).click();
  await page.getByRole('checkbox', { name: /^A ·/ }).check();
  await page.getByRole('button', { name: 'Analyse 1 idea' }).click();
  await expect(page.getByText(/Access check missing/)).toBeVisible();
  await expect(page.getByText('Choose this plan')).toHaveCount(0);
  const panel = page.getByRole('region', { name: 'Mapped walk' });
  await panel.getByLabel(/Paths and viewpoints/).selectOption('open');
  await panel.getByLabel(/Checked at/).fill('06:59');
  const apply = panel.getByRole('button', { name: 'Recheck this walk' });
  await apply.click();
  await expect(page.getByText(/Stale access check/)).toBeVisible();
  await panel.getByText('Revise access and times').click();
  await panel.getByLabel(/Checked at/).fill('07:55');
  await panel.getByText(/Observed walks/).click();
  await panel.getByLabel(/Return · Retrace/).fill('9');
  await apply.click();
  await expect(page.getByText(/Needs 46 min/)).toBeVisible();
  await panel.getByText('Revise access and times').click();
  await panel.getByText(/Observed walks/).click();
  await panel.getByLabel(/Return · Retrace/).fill('5');
  await apply.click();
  await page.getByText('Choose this plan').click();
  await expect(page.getByRole('img', { name: /Mapped walking route/ })).toBeVisible();
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
  await page.getByText('Save on this device').click();
  await expect(page.getByText(/Offline guide and illustrations cached/)).toBeVisible();
  await context.setOffline(true);
  await page.reload();
  await page.getByText('Saved (1)').click();
  await page.getByText('Open field guide').click();
  await expect(panel.getByText(/5 observed/)).toBeVisible();
  await expect(panel.getByText(/5 min before departure/)).toBeVisible();
  await expect(page.getByText(/Stale · Recheck/)).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
  await page.emulateMedia({ media: 'print' });
  await expect(panel.getByText(/OpenStreetMap/)).toBeVisible();
});

test('past one-way rehearsal names the endpoint and never reserves a return', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-12-20T10:00:00Z'));
  await page.goto('/?demo=mapped');
  await expect(page.getByLabel('Your brief')).not.toHaveValue('');
  await page.getByText('Choose preferences').click();
  await page.getByLabel('Include return').uncheck();
  await page.getByRole('button', { name: 'Find shots' }).click();
  await page.getByRole('checkbox', { name: /^B ·/ }).check();
  await page.getByRole('button', { name: 'Analyse 1 idea' }).click();
  const panel = page.getByRole('region', { name: 'Mapped walk' });
  await expect(panel.getByText(/Finish · East exit/)).toBeVisible();
  await expect(panel.getByText(/Return ·/)).toHaveCount(0);
  await panel.getByLabel(/Paths and viewpoints/).selectOption('open');
  await panel.getByLabel(/Checked at/).fill('07:52');
  await panel.getByRole('button', { name: 'Recheck this walk' }).click();
  await page.getByText('Choose this plan').click();
  await expect(page.getByText('The planning window has passed.')).toBeVisible();
  await page.getByRole('button', { name: 'Start rehearsal' }).click();
  for (let i = 0; i < 8; i++) await page.getByText('Advance 5 min').click();
  await expect(page.getByRole('alert')).toContainText('Finish early');
  await expect(page.getByRole('alert')).not.toContainText(/return/i);
});
