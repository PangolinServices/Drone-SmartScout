import { test, expect, type Page } from '@playwright/test';
const button = (p: Page, name: string) => p.getByRole('button', { name, exact: true });
const box = (p: Page, id: string) => p.getByRole('checkbox', { name: new RegExp('^' + id + ' ·') });
async function start(p: Page, demo = 'four') {
  await p.goto('/?demo=' + demo);
  await expect(p.getByLabel('Your brief')).not.toHaveValue('');
  await button(p, 'Find shots').click();
}
const trace = (p: Page) => p.locator('.trace output');
const shot = (p: Page) => p.locator('article[aria-current=step]');
test('A and C only, duplicate confirmation and playback', async ({ page: p }, info) => {
  await start(p);
  await expect(button(p, 'Analyse & compare')).toBeDisabled();
  await button(p, 'Locate A second skyline').click();
  await expect(box(p, 'C')).toBeFocused();
  await p.keyboard.press('Space');
  await box(p, 'A').check();
  await box(p, 'B').check();
  await expect(box(p, 'D')).toBeDisabled();
  await box(p, 'B').uncheck();
  await expect(box(p, 'D')).toBeEnabled();
  await box(p, 'C').uncheck();
  await box(p, 'C').check();
  const before = await trace(p).textContent();
  expect(before).toBe('No detailed work');
  await button(p, 'Analyse & compare (2)').evaluate((b) => {
    (b as HTMLButtonElement).click();
    (b as HTMLButtonElement).click();
  });
  await expect(button(p, 'Play sample')).toHaveCount(2);
  const after = await trace(p).textContent();
  expect(after!.split(' · ').sort()).toEqual([
    'A:analysis',
    'A:render',
    'A:shots',
    'C:analysis',
    'C:render',
    'C:shots',
  ]);
  for (const id of ['A', 'C']) {
    await p
      .locator('#idea-' + id)
      .getByText('Play sample')
      .click();
    await expect(button(p, 'Pause')).toBeVisible();
    await button(p, 'Jump to shot 2').click();
    await expect(shot(p)).toContainText('00:04');
    await expect(trace(p)).toHaveText(after!);
    await button(p, 'Back to comparison').click();
  }
  console.log(JSON.stringify({ before, after, playback: await trace(p).textContent() }));
  await info.attach('selection trace', { body: after!, contentType: 'text/plain' });
});

test('saved guide survives offline, clock, skip, print and deletion', async ({
  page: p,
  context,
}) => {
  await start(p, 'krakow');
  await box(p, 'A').check();
  await button(p, 'Analyse 1 idea').click();
  await button(p, 'Choose this plan').click();
  await p.evaluate(() => navigator.serviceWorker.ready.then(() => true));
  await button(p, 'Save on this device').click();
  await expect(p.getByText(/Offline guide and illustrations cached/)).toBeVisible();
  await button(p, 'Start outing').click();
  await button(p, 'Advance 5 min').click();
  await button(p, 'Next shot').click();
  await expect(p.getByText(/Shot 2 · Reveal/)).toBeVisible();
  await button(p, 'Back').click();
  await button(p, 'Return to current shot').click();
  await context.setOffline(true);
  await p.reload();
  await button(p, 'Saved (1)').click();
  await button(p, 'Open field guide').click();
  await expect(p.getByText('40 min left')).toBeVisible();
  await expect(p.getByText(/Shot 2 · Reveal/)).toBeVisible();
  await button(p, 'Review sample and shots').click();
  await button(p, 'Play').click();
  await expect(button(p, 'Pause')).toBeVisible();
  await expect.poll(() => p.locator('.screen image').count()).toBeGreaterThan(0);
  await expect(p.getByText('40 min left')).toBeVisible();
  await button(p, 'Skip stop').click();
  await expect(p.getByText(/Shot 3 · Closing view/)).toBeVisible();
  await button(p, 'Finish early').click();
  await expect(p.getByText(/Allow 5 min to return/)).toBeVisible();
  await p.emulateMedia({ media: 'print' });
  await expect(p.getByText('Walking plan', { exact: true })).toBeVisible();
  await p.emulateMedia({ media: 'screen' });
  await button(p, 'Saved (1)').click();
  await button(p, 'Delete').click();
  await button(p, 'Confirm delete').click();
  await expect(p.getByText('No saved plans yet.')).toBeVisible();
});

test('cancellation, route retry and targeted refinement', async ({ page: p }) => {
  await start(p);
  await p.getByText('Demo controls').click();
  await p.getByLabel('Slow result').selectOption('C');
  await box(p, 'C').check();
  await button(p, 'Analyse 1 idea').click();
  await button(p, 'Cancel').click();
  await box(p, 'C').uncheck();
  await p.getByText('Demo controls').click();
  await p.getByLabel('Fail route once').selectOption('A');
  await box(p, 'A').check();
  await box(p, 'B').check();
  await button(p, 'Analyse & compare (2)').click();
  await button(p, 'Retry').click();
  await expect(button(p, 'Play sample')).toHaveCount(2);
  await button(p, 'Make it quieter').click();
  await button(p, 'Reanalyse this idea').click();
  await expect(p.getByText(/A higher crop/)).toBeVisible();
  const log = await trace(p).textContent();
  expect(log?.match(/A:shots/g)).toHaveLength(1);
  expect(log?.match(/B:shots/g)).toHaveLength(2);
  expect(log).not.toContain('C:shots');
});

for (const width of [360, 390, 768, 1440])
  test('responsive ' + width, async ({ page: p }) => {
    const capture = async (name: string) => {
      await p.evaluate(async () => {
        await document.fonts.ready;
        await Promise.all([...document.images].map((i) => i.decode()));
      });
      expect(await p.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
        width,
      );
      if (process.env.CAPTURE && [390, 1440].includes(width))
        await p.screenshot({
          path: process.env.CAPTURE + '/' + name + '-' + width + '.png',
          fullPage: true,
        });
    };
    await p.setViewportSize({ width, height: width === 1440 ? 1000 : 844 });
    await p.goto('/?demo=krakow');
    await expect(p.getByLabel('Your brief')).not.toHaveValue('');
    await capture('explore');
    await button(p, 'Find shots').click();
    await box(p, 'A').check();
    await box(p, 'C').check();
    await capture('select');
    await button(p, 'Analyse & compare (2)').click();
    await expect(button(p, 'Play sample')).toHaveCount(2);
    await capture('compare');
    await button(p, 'View shots').first().click();
    await capture('guide');
  });

test('keyboard choice is explicit before saving, and reset keeps the saved snapshot', async ({
  page: p,
}) => {
  await start(p, 'krakow');
  await box(p, 'B').focus();
  await p.keyboard.press('Space');
  await button(p, 'Analyse 1 idea').press('Enter');
  await button(p, 'View shots').press('Enter');
  await expect(button(p, 'Save on this device')).toHaveCount(0);
  await button(p, 'Choose this plan').press('Enter');
  await button(p, 'Save on this device').press('Enter');
  await expect(button(p, 'Saved (1)')).toBeVisible();
  await p.getByText('Sample data', { exact: true }).click();
  await button(p, 'Reset demo').click();
  await expect(trace(p)).toHaveText('No detailed work');
  await button(p, 'Saved (1)').click();
  await button(p, 'Open field guide').click();
  await expect(p.getByRole('heading', { name: 'A square through an arch' })).toBeVisible();
});

test('three selections settle and a revised brief can give zero matches', async ({ page: p }) => {
  await start(p);
  for (const id of ['A', 'B', 'C']) await box(p, id).check();
  await button(p, 'Analyse & compare (3)').click();
  await expect(button(p, 'Play sample')).toHaveCount(3);
  await button(p, 'Edit brief').click();
  await button(p, 'Choose preferences').click();
  await p.getByLabel('Walking limit (min)').fill('1');
  await button(p, 'Find shots').click();
  await expect(p.getByRole('heading', { name: 'No matches' })).toBeVisible();
  await expect(trace(p)).toHaveText('No detailed work');
});
