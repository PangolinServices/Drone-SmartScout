import { test, expect, type Page } from '@playwright/test';

async function activateByKeyboard(page: Page, name: string) {
  const button = page.getByRole('button', { name, exact: true });
  // Some controls render disabled until the app has hydrated. Enter does not wait.
  await expect(button).toBeEnabled();
  await button.focus();
  await expect(button).toBeFocused();
  await page.keyboard.press('Enter');
}

for (const [width, height] of [[320, 256], [390, 844], [1366, 768]]) {
  test(`Find shots reveals and focuses the results heading at ${width} × ${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto('/?demo=four');
    await activateByKeyboard(page, 'Find shots');

    const heading = page.getByRole('heading', { name: 'Choose up to 3 ideas', exact: true });
    await expect(heading).toBeFocused();
    await expect(heading).toBeInViewport({ ratio: 1 });
    await page.keyboard.press('Tab');
    await expect(page.getByRole('button', { name: 'Edit brief', exact: true })).toBeFocused();
    await expect(page.getByText('0 of 3', { exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Analyse & compare', exact: true })).toBeDisabled();
  });
}

for (const [width, height] of [[320, 256], [320, 480], [390, 844], [1366, 768]]) {
  test(`Change selection restores visible keyboard focus at ${width} × ${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto('/?demo=four');
    await activateByKeyboard(page, 'Find shots');
    const checkedIdea = page.locator('#idea-B');
    await checkedIdea.focus();
    await page.keyboard.press('Space');
    await activateByKeyboard(page, 'Analyse 1 idea');
    await activateByKeyboard(page, 'Change selection');

    await expect(checkedIdea).toBeChecked();
    await expect(checkedIdea).toBeFocused();
    await expect(checkedIdea).toBeInViewport({ ratio: 1 });
    await expect.poll(() => checkedIdea.evaluate((input) => {
      const { left, top, width, height, bottom } = input.getBoundingClientRect();
      const { outlineStyle, outlineWidth, outlineOffset } = getComputedStyle(input);
      const ring = parseFloat(outlineWidth) + parseFloat(outlineOffset);
      const visiblePoints = [.2, .5, .8].every(x => [.2, .5, .8].every(y =>
        document.elementFromPoint(left + width * x, top + height * y) === input
      ));
      return visiblePoints && outlineStyle !== 'none' && ring > 0 &&
        top >= ring && bottom + ring <= window.innerHeight;
    })).toBe(true);
    await expect(page.getByRole('button', { name: 'Analyse 1 idea', exact: true })).toBeEnabled();
  });
}
