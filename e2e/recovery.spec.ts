import { expect, test, type Page } from '@playwright/test';

const action = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const idea = (page: Page, key: string) =>
  page.getByRole('checkbox', { name: new RegExp('^' + key + '(?:[^a-zA-Z]|$)') });

async function analyse(page: Page, demo: string, key: string) {
  await page.goto('/?demo=' + demo);
  await action(page, 'Find shots').click();
  await expect(idea(page, key)).not.toBeChecked();
  await idea(page, key).check();
  await action(page, 'Analyse 1 idea').click();
}

async function assertNoOuting(page: Page) {
  for (const name of ['Choose this plan', 'Start outing']) {
    await expect(page.getByRole('button', { name, disabled: false })).toHaveCount(0);
  }
  await expect(page.getByText('Recommended', { exact: true })).toHaveCount(0);
}

test('barrier blocks A even though the round trip fits', async ({ page }) => {
  await analyse(page, 'barrier', 'A');
  await expect(page.locator('body')).toContainText(
    'Stop 2 is 6 min from the start. Your limit is 5.',
  );
  await assertNoOuting(page);
  await expect(page.getByRole('button', { name: 'Play sample', disabled: false })).toHaveCount(0);
});

test('retry restores the B sample while keeping the guide available', async ({ page }) => {
  await analyse(page, 'retry', 'B');
  await expect(action(page, 'Retry sample')).toBeVisible();
  await expect(page.locator('body')).toContainText('Sample unavailable');
  await expect(action(page, 'View shots')).toBeEnabled();
  await expect(action(page, 'Choose this plan')).toBeEnabled();
  await action(page, 'Retry sample').click();
  await expect(action(page, 'Play sample')).toBeEnabled();
  await expect(action(page, 'Retry sample')).toHaveCount(0);
  await action(page, 'Play sample').click();
  await expect(page.getByRole('slider', { name: 'Seek sample' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Shot list' })).toBeVisible();
});

test('a prohibited aerial sequence cannot enter the field via its ground revision without a fresh confirmation', async ({
  page,
}) => {
  await analyse(page, 'blocked', 'S');
  await expect(page.locator('body')).toContainText('Reported prohibition');
  await assertNoOuting(page);
  await expect(page.getByRole('button', { name: 'Play sample', disabled: false })).toHaveCount(0);
  await action(page, 'View ground alternative').click();
  await assertNoOuting(page);
  await action(page, 'Accept ground brief').click();
  const ground = idea(page, 'S');
  await expect(ground).toBeVisible();
  await assertNoOuting(page);
  await ground.check();
  await action(page, 'Analyse 1 idea').click();
  await expect(action(page, 'Choose this plan')).toBeEnabled();
  await action(page, 'View shots').click();
  await expect(page.locator('body')).toContainText('Phone or camera');
  await expect(page.getByRole('heading', { name: /QuickShots/ })).toHaveCount(0);
});

for (const demo of ['sail', 'generic']) {
  test(demo + ' is playable as a study but never eligible for an outing', async ({ page }) => {
    await analyse(page, demo, 'S');
    await expect(action(page, 'Play sample')).toBeEnabled();
    await expect(page.locator('body')).toContainText('Creative only');
    if (demo === 'generic') await expect(page.locator('body')).toContainText('Duration unverified');
    await assertNoOuting(page);
    await action(page, 'View shots').click();
    await expect(page.getByRole('heading', { name: 'Shot list' })).toBeVisible();
    await expect(page.locator('body')).toContainText('Official review unresolved');
    await assertNoOuting(page);
    const moves = page.getByRole('heading', { name: /QuickShots/ });
    if (demo === 'generic') {
      await expect(moves).toHaveCount(0);
      await expect(action(page, 'View manual alternatives')).toHaveCount(0);
    } else {
      await expect(moves).toHaveText(['QuickShots · Dronie', 'QuickShots · Circle']);
      await expect(page.getByText('Pilot handoff', { exact: true })).toBeVisible();
      await expect(page.getByRole('link', { name: /Manufacturer manual/ })).toHaveCount(2);
      await action(page, 'Jump to shot 3').click();
      await action(page, 'View manual alternatives').click();
      await expect(moves).toHaveCount(0);
      await expect(page.locator('article[aria-current="step"] h3')).toContainText(
        'Changing backdrop',
      );
    }
  });
}

test('a reported prohibition survives editing a ground alternative', async ({ page }) => {
  await analyse(page, 'sail', 'S');
  await page.getByText('Review inputs').click();
  await page.getByLabel('Prohibition reported').check();
  await action(page, 'Apply and return to selection').click();
  await idea(page, 'S').check();
  await action(page, 'Analyse 1 idea').click();
  await action(page, 'View ground alternative').click();
  await action(page, 'Accept ground brief').click();
  await action(page, 'Edit brief').click();
  await page.getByLabel('Include aerial shots').check();
  await action(page, 'Find shots').click();
  await idea(page, 'S').check();
  await action(page, 'Analyse 1 idea').click();
  await expect(page.getByText(/Reported prohibition/)).toBeVisible();
  await assertNoOuting(page);
});

test('11-minute window rejects the full study and requires confirmation for a shorter version', async ({
  page,
}) => {
  await analyse(page, 'sail', 'S');
  await page.getByText('Review inputs').click();
  await page.getByLabel('Reported window (min)').fill('11');
  await action(page, 'Apply and return to selection').click();
  await idea(page, 'S').check();
  await action(page, 'Analyse 1 idea').click();
  await expect(page.getByText(/1 min over/)).toBeVisible();
  await action(page, 'Accept ground ending').click();
  await expect(idea(page, 'S')).not.toBeChecked();
  await idea(page, 'S').check();
  await action(page, 'Analyse 1 idea').click();
  await expect(page.getByText(/8 min planned airborne/)).toBeVisible();
  await action(page, 'Play sample').click();
  await action(page, 'Pause').click();
  await action(page, 'Jump to shot 2').click();
  await action(page, 'Save as a study').click();
  await expect(page.getByText(/Saved snapshot/)).toBeVisible();
  await expect(page.getByRole('slider')).toHaveValue('4');
  await expect(action(page, 'Play')).toBeVisible();
  await expect(page.getByRole('heading', { name: /QuickShots/ })).toHaveCount(1);
  await assertNoOuting(page);
});
