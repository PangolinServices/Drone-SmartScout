import { expect, test, type Page } from '@playwright/test';

const action = (p: Page, name: string) => p.getByRole('button', { name, exact: true });
test.use({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' });

async function chooseGuide(p: Page) {
  await p.clock.setFixedTime(new Date('2026-12-19T07:21:00Z'));
  await p.goto('/?demo=mapped');
  await action(p, 'Find shots').click();
  await p.locator('#idea-A').check();
  await action(p, 'Analyse 1 idea').click();
  const walk = p.getByRole('region', { name: 'Mapped walk' });
  await walk.getByLabel('Paths and viewpoints on this route').selectOption('open');
  await walk.getByLabel(/Checked at/).fill('07:55');
  await walk.getByRole('button', { name: 'Recheck this walk' }).click();
  await action(p, 'Choose this plan').click();
  await expect(action(p, 'Start rehearsal')).toBeVisible();
}

test('saving keeps keyboard focus and announces the cache outcome', async ({ page }) => {
  await chooseGuide(page);
  await page.waitForFunction(() => !!navigator.serviceWorker.controller);
  await action(page, 'Save on this device').press('Enter');
  const saved = action(page, 'Saved on this device');
  await expect(saved).toBeFocused();
  await expect(saved).toBeDisabled();
  await expect(page.getByRole('status').filter({ hasText: 'Offline guide and illustrations cached.' })).toBeVisible();
  await page.keyboard.press('Tab');
  await expect(action(page, 'Print guide')).toBeFocused();
  await saved.press('Enter');
  await expect(action(page, 'Saved (1)')).toBeVisible();
});

test('starting, moving through shots, and finishing keeps a meaningful keyboard position', async ({ page }) => {
  await chooseGuide(page);
  await action(page, 'Start rehearsal').press('Enter');
  await expect(page.getByRole('heading', { name: /Stop 1 · Shot 1/ })).toBeFocused();
  const next = action(page, 'Next shot');
  await next.press('Enter');
  await expect(next).toBeFocused();
  const progress = page.getByRole('status', { name: 'Shot progress' });
  await expect(progress).toHaveText(/shot 2 of 3: Reveal/i);
  await action(page, 'Advance 1 min').press('Enter');
  await expect(progress).toHaveText(/shot 2 of 3: Reveal/i);
  await action(page, 'Back').press('Enter');
  await expect(page.getByRole('heading', { name: /Stop 1 · Shot 1/ })).toBeFocused();
  await action(page, 'Return to current shot').press('Enter');
  await expect(page.getByRole('heading', { name: /Stop 1 · Shot 2/ })).toBeFocused();
  await action(page, 'Finish early').press('Enter');
  await expect(page.getByRole('heading', { name: 'Finished early' })).toBeFocused();
  await expect(progress).toBeEmpty();
});

test('completing the last shot focuses completion without announcing the timer', async ({ page }) => {
  await chooseGuide(page);
  await action(page, 'Start rehearsal').press('Enter');
  await action(page, 'Skip stop').press('Enter');
  await expect(action(page, 'Skip stop')).toBeFocused();
  await expect(page.getByRole('status', { name: 'Shot progress' })).toHaveText(/shot 3 of 3/i);
  await action(page, 'Next shot').press('Enter');
  await expect(page.getByRole('heading', { name: 'Shot list complete' })).toBeFocused();
});

test('a failed save stays focused for retry and a later success clears the failure alert', async ({ page }) => {
  await chooseGuide(page);
  await page.waitForFunction(() => !!navigator.serviceWorker.controller);
  // A transient device write failure should not disable the accessible retry.
  await page.evaluate(() => {
    const put = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function () {
      IDBObjectStore.prototype.put = put;
      throw new DOMException('Device storage full', 'QuotaExceededError');
    };
  });
  const save = action(page, 'Save on this device');
  await save.press('Enter');
  await expect(page.getByRole('alert')).toHaveText(/Save failed/);
  await expect(save).toBeFocused();
  await expect(save).toBeEnabled();
  await save.press('Enter');
  await expect(action(page, 'Saved on this device')).toBeFocused();
  await expect(page.getByRole('alert').filter({ hasText: 'Save failed' })).toHaveCount(0);
});
