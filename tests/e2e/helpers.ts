import { expect, type Page } from '@playwright/test';
import { mockBackup } from '../../src/dev/mock-data';
import { S } from '../../src/strings';

export const mockFile = () => ({
  name: 'backup.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(mockBackup(new Date()))),
});

/** Opens the app and loads the mockup's shop through the real restore screen. */
export async function openMockShop(page: Page, address = '/'): Promise<void> {
  await page.goto(address);
  await page.getByTestId('restore-file').setInputFiles(mockFile());
  await page.getByRole('button', { name: S.restore.confirm }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('220,650');
}

export const heading = (page: Page) => page.getByRole('heading', { level: 1 });
export const button = (page: Page, name: string | RegExp) => page.getByRole('button', { name, exact: typeof name === 'string' });
export const tile = (page: Page, name: string) => page.locator('.tile-button', { hasText: name });
export const stockRow = (page: Page, name: string) => page.locator('.stock-row', { hasText: name });
export const tab = (page: Page, name: string) => page.getByRole('navigation').getByRole('button', { name });
export const openCustomer = (page: Page, name: string) => page.locator('.customer-row', { hasText: name }).click();

/** Waits until the service worker controls the page, so everything is cached. */
export async function waitForOffline(page: Page): Promise<void> {
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload();
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null);
}
