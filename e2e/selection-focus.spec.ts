import { test, expect, type Locator } from '@playwright/test';

// A bounding rectangle alone is not enough: a sticky footer can cover an
// in-viewport checkbox completely while the browser still gives it focus.
async function expectExposedFocus(target: Locator) {
  await expect(target).toBeFocused();
  await expect.poll(() => target.evaluate((node) => {
    const { left, top, width, height } = node.getBoundingClientRect();
    const hit = document.elementFromPoint(left + width / 2, top + height / 2);
    return node.contains(hit);
  }), { timeout: 1500, message: 'A keyboard user must be able to see the focused control' }).toBe(true);
}

for (const [width, height] of [[320, 256], [320, 480], [390, 844], [1366, 768]]) {
  test(`three selections leave keyboard focus visible at ${width} × ${height}`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto('/?demo=four');
    await page.getByRole('button', { name: 'Find shots' }).click();
    const [a, b, c] = ['A', 'B', 'C'].map((key) => page.locator('#idea-' + key));
    await a.focus();
    await page.keyboard.press('Space');
    await page.keyboard.press('Tab');
    await page.keyboard.press('Space');
    await page.keyboard.press('Tab');
    await page.keyboard.press('Space');
    await expect(a).toBeChecked();
    await expect(b).toBeChecked();
    await expect(c).toBeChecked();
    await expect(page.locator('#idea-D')).toBeDisabled();

    const demo = page.locator('summary').filter({ hasText: 'Demo controls' });
    const clear = page.getByRole('button', { name: 'Clear selection' });
    for (const [key, target] of [
      ['Shift+Tab', b], ['Tab', c], ['Tab', demo], ['Tab', clear],
      ['Shift+Tab', demo], ['Shift+Tab', c], ['Shift+Tab', b],
    ] as const) {
      await page.keyboard.press(key);
      await expectExposedFocus(target);
    }
    await expect(page.getByRole('button', { name: 'Analyse & compare (3)' })).toBeEnabled();
  });
}

for (const [width, height, enlarged, sticky] of [
  [320, 480, true, false], [640, 510, true, false],
  [390, 844, false, true], [1366, 768, false, true], [320, 255, false, false],
] as const) {
  test(`selection dock leaves forward and restored focus exposed at ${width} × ${height} (${enlarged ? 200 : 100}% text)`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto('/?demo=four');
    // Set actual root font size rather than a CSS transform/zoom of the page.
    if (enlarged) await page.addStyleTag({ content: ':root { font-size: 200% !important }' });
    const activate = async (label: string) => {
      await page.getByRole('button', { name: label, exact: true }).focus();
      await page.keyboard.press('Enter');
    };
    await activate('Find shots');
    const [a, b, c] = ['A', 'B', 'C'].map((key) => page.locator('#idea-' + key));
    await a.focus();
    await page.keyboard.press('Space');
    await page.keyboard.press('Tab');
    await page.keyboard.press('Space');
    await page.keyboard.press('Tab');
    await page.keyboard.press('Space');
    for (const idea of [a, b, c]) await expect(idea).toBeChecked();
    await page.keyboard.press('Shift+Tab');
    await expectExposedFocus(b);
    await page.keyboard.press('Tab');
    await expectExposedFocus(c);

    await activate('Analyse & compare (3)');
    await activate('Change selection');
    for (const idea of [a, b, c]) await expect(idea).toBeChecked();
    await expect(c).toBeFocused();
    await expect(c).toBeInViewport({ ratio: 1 });
    await expect.poll(() => c.evaluate((input) => {
      const { left, top, width, height, bottom } = input.getBoundingClientRect();
      const { outlineStyle, outlineWidth, outlineOffset } = getComputedStyle(input);
      const ring = parseFloat(outlineWidth) + parseFloat(outlineOffset);
      const visiblePoints = [.2, .5, .8].every(x => [.2, .5, .8].every(y =>
        document.elementFromPoint(left + width * x, top + height * y) === input
      ));
      return visiblePoints && outlineStyle !== 'none' && ring > 0 &&
        top >= ring && bottom + ring <= window.innerHeight;
    })).toBe(true);
    await expect(page.locator('.dock')).toHaveCSS('position', sticky ? 'sticky' : 'static');
  });
}

test('the open selection dock responds to a text-size change without resetting choices', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 480 });
  await page.goto('/?demo=four');
  await page.getByRole('button', { name: 'Find shots', exact: true }).click();
  for (const id of ['A', 'B', 'C']) await page.locator('#idea-' + id).check();
  const dock = page.locator('.dock');
  await expect(dock).toHaveCSS('position', 'sticky');
  const enlarged = await page.addStyleTag({ content: ':root { font-size: 200% !important }' });
  await expect(dock).toHaveCSS('position', 'static');
  for (const id of ['A', 'B', 'C']) await expect(page.locator('#idea-' + id)).toBeChecked();
  await enlarged.evaluate((style) => { style.parentNode?.removeChild(style); });
  await expect(dock).toHaveCSS('position', 'sticky');
});
