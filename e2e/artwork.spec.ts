import { test, expect, type Page } from '@playwright/test';

const action = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const art = '/art/atlas-v2/';

async function compare(page: Page, demo: string, id: string) {
  await page.goto('/?demo=' + demo);
  await action(page, 'Find shots').click();
  await page.getByRole('checkbox', { name: new RegExp('^' + id + ' ·') }).check();
  await action(page, 'Analyse 1 idea').click();
}

for (const [demo, id, first, final] of [
  ['krakow', 'A', 'Shutters', 'Shutters'],
  ['long', 'B', 'Arch', 'Arch'],
  ['krakow', 'C', 'Skyline', 'Skyline'],
  ['dry', 'C', 'Glass', 'Skyline'],
  ['four', 'D', 'Tower', 'Tower'],
] as const) {
  test(demo + ' ' + id + ' · atlas, poster and cut share the original artwork', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await compare(page, demo, id);
    const atlas = page.getByRole('complementary', { name: 'Illustrated map' });
    await expect(atlas.locator('.surface')).toHaveCSS('background-image', /atlas-v2\/Square\.webp/);
    await expect(atlas.getByText('Illustrated map · Not to scale')).toBeVisible();
    await expect(page.locator('.poster image')).toHaveAttribute('href', art + first + '.webp');
    await action(page, 'View shots').click();
    const screen = page.locator('.screen');
    await expect(screen.locator('image')).toHaveAttribute('href', art + first + '.webp');
    const strip = page.getByRole('group', { name: 'Storyboard' });
    await expect(strip.locator('image').first()).toHaveAttribute('href', art + first + '.webp');
    await action(page, 'Jump to shot 3').click();
    await expect(screen.locator('image')).toHaveAttribute('href', art + final + '.webp');
    await expect(strip.locator('image').last()).toHaveAttribute('href', art + final + '.webp');
    // Decode the exact resource used by the illustration, not just its URL.
    const decoded = await screen.locator('image').evaluate(async (el) => {
      const probe = new Image();
      probe.src = el.getAttribute('href')!;
      await probe.decode();
      return probe.naturalWidth;
    });
    expect(decoded).toBeGreaterThanOrEqual(1440);
  });
}

test('older local saved crop reopens offline with current art and original shot position', async ({ page, context }) => {
  await compare(page, 'krakow', 'C');
  await action(page, 'Choose this plan').click();
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
  await action(page, 'Save on this device').click();
  await expect(page.getByText(/Offline guide and illustrations cached/)).toBeVisible();
  await action(page, 'Start outing').click();
  await action(page, 'Advance 5 min').click();
  await action(page, 'Next shot').click();
  await expect(page.getByText(/Shot 2 · Find the ridge/)).toBeVisible();
  await page.evaluate(async () => {
    // M1 had no artwork version and used negative Y to splice unrelated
    // art into the tilt. Preserve the plan, replace only its display crop.
    await new Promise<void>((resolve, reject) => {
      const req = indexedDB.open('smartscout-guides', 1);
      req.onerror = () => reject(req.error);
      req.onsuccess = () => {
        const db = req.result;
        const tx = db.transaction('plans', 'readwrite');
        const cur = tx.objectStore('plans').openCursor();
        cur.onsuccess = () => {
          const c = cur.result;
          if (!c) return;
          const guide = c.value;
          for (const clip of guide.result.clips) {
            for (const frame of clip) {
              delete frame.artVersion;
              frame.backdrop = '105 -330 510 286.875';
            }
          }
          c.update(guide);
          c.continue();
        };
        tx.oncomplete = () => { db.close(); resolve(); };
        tx.onerror = () => { db.close(); reject(tx.error); };
      };
    });
  });
  const cached = await page.evaluate(async (prefix) => {
    const keys = await caches.keys();
    for (const key of keys.filter((k) => k.startsWith('smartscout-'))) {
      const entries = await (await caches.open(key)).keys();
      const paths = new Set(entries.map(r => new URL(r.url).pathname));
      if (['Shutters.webp', 'Arch.webp', 'Skyline.webp', 'Square.webp', 'Tower.webp', 'Glass.webp', 'Coast.svg']
        .every(file => paths.has(prefix + file))) return true;
    }
    return false;
  }, art);
  expect(cached).toBe(true);
  await context.setOffline(true);
  await page.reload();
  await action(page, 'Saved (1)').click();
  await action(page, 'Open field guide').click();
  await expect(page.getByText('40 min left')).toBeVisible();
  await expect(page.getByText(/Shot 2 · Find the ridge/)).toBeVisible();
  await action(page, 'Review sample and shots').click();
  await action(page, 'Jump to shot 2').click();
  await expect(page.locator('.screen image')).toHaveAttribute('href', art + 'Skyline.webp');
  const box = await page.locator('.screen svg').getAttribute('viewBox');
  expect(Number(box!.split(' ')[1])).toBeGreaterThan(0);
  const bytes = await page.evaluate(async (src) => (await (await fetch(src)).arrayBuffer()).byteLength, art + 'Skyline.webp');
  expect(bytes).toBeGreaterThan(0);
});
