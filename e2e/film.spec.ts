import { test, expect, type Page } from '@playwright/test';

const action = (page: Page, name: string) => page.getByRole('button', { name, exact: true });

async function openFilm(page: Page, demo: string, id: string, play = false) {
  await page.goto('/?demo=' + demo);
  await action(page, 'Find shots').click();
  await page.getByRole('checkbox', { name: new RegExp('^' + id) }).check();
  await action(page, 'Analyse 1 idea').click();
  await action(page, play ? 'Play sample' : 'View shots').click();
  const film = page.getByRole('region', { name: 'Sample film' });
  await expect(film).toBeVisible();
  return film.getByRole('slider', { name: 'Seek sample' });
}

for (const [demo, id, titles] of [
  ['krakow', 'A', ['Detail', 'Reveal', 'Closing view']],
  ['long', 'B', ['The rim', 'Twin spires', 'The square']],
  ['dry', 'C', ['Window reflection', 'Find the ridge', 'Upright skyline']],
  ['four', 'D', ['The dial', 'The peak', 'Open square']],
  ['sail', 'S', ['Texture', 'Reveal', 'Changing backdrop']],
] as const) {
  test(demo + ' · illustrated cuts and shot cues share the sample clock', async ({ page }) => {
    const slider = await openFilm(page, demo, id);
    await expect(slider).toHaveValue('0');
    await expect(action(page, 'Play')).toBeVisible();
    const highlighted = page.locator('article[aria-current="step"]');
    const screen = page.locator('.screen');
    const pictures: Buffer[] = [];
    // Mask the counter so an advancing timestamp alone cannot pass this test.
    for (const [second, shot] of [
      [3.9, 0],
      [4, 1],
      [9.9, 1],
      [10, 2],
      [12, 2],
    ]) {
      await slider.fill(String(second));
      await expect(highlighted.getByRole('heading', { level: 3 })).toContainText(titles[shot]);
      pictures.push(await screen.screenshot({ mask: [screen.locator('span')] }));
    }
    expect(pictures[0].equals(pictures[1])).toBe(false);
    expect(pictures[1].equals(pictures[2])).toBe(false);
    // Circle maintains framing at the edit, then changes the background.
    expect(pictures[2].equals(pictures[demo === 'sail' ? 4 : 3])).toBe(false);
    if (demo === 'long') {
      await expect(page.getByText('15 sec of a 30 sec film')).toBeVisible();
      const last = page.getByRole('article').filter({ hasText: 'Full guide only' });
      await expect(last).toContainText('00:21–00:30');
      await expect(last).toContainText('Record 12 sec');
      await expect(last.getByRole('button')).toHaveCount(0);
      await expect(action(page, 'Jump to shot 4')).toHaveCount(0);
    }
    if (demo === 'dry')
      await expect(page.getByText(/Reframe along the window/).first()).toBeVisible();
    await action(page, 'Jump to shot 2').click();
    await expect(slider).toHaveValue('4');
    await action(page, 'Jump to shot 3').click();
    await expect(slider).toHaveValue('10');
  });
}

test('Play sample starts the clock, pause halts it, replay starts over', async ({ page }) => {
  const slider = await openFilm(page, 'krakow', 'A', true);
  await expect.poll(async () => Number(await slider.inputValue())).toBeGreaterThan(0);
  await action(page, 'Pause').click();
  await slider.fill('14.8');
  await action(page, 'Play').click();
  await expect(action(page, 'Replay')).toBeVisible();
  await expect(slider).toHaveValue('15');
  await action(page, 'Replay').click();
  await action(page, 'Pause').click();
  expect(Number(await slider.inputValue())).toBeLessThan(4);
});

test('reduced motion opens the storyboard and supports keyboard stepping', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const slider = await openFilm(page, 'krakow', 'A', true);
  await expect(action(page, 'Play')).toBeVisible();
  await expect(slider).toHaveValue('0');
  const step = action(page, 'Jump to shot 2');
  await step.focus();
  await page.keyboard.press('Enter');
  await expect(slider).toHaveValue('4');
  await expect(step).toBeFocused();
  await expect(page.locator('article[aria-current="step"]')).toContainText('Reveal');
});
