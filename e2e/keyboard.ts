import { expect, type Page } from '@playwright/test';

export async function activateByKeyboard(page: Page, name: string) {
  const button = page.getByRole('button', { name, exact: true });
  // Some controls render disabled until the app has hydrated. Enter does not wait.
  await expect(button).toBeEnabled();
  await button.focus();
  await expect(button).toBeFocused();
  await page.keyboard.press('Enter');
}
