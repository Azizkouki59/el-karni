import { createServer, type Server } from 'node:http';
import { readFile } from 'node:fs/promises';
import type { AddressInfo } from 'node:net';
import { extname, join } from 'node:path';
import { expect, test } from '@playwright/test';
import { S } from '../../src/strings';
import { button, giveCredit, heading, openCustomer, openMockShop, tab, waitForOffline } from './helpers';

test('a credit saved offline survives closing and reopening the app offline', async ({ page, context }) => {
  await openMockShop(page);
  await waitForOffline(page);
  await context.setOffline(true);
  await openCustomer(page, 'أم ياسين');
  await giveCredit(page, '2,7');
  await expect(heading(page)).toHaveText('45,700');
  await tab(page, S.nav.stock).click();
  await page.locator('.item-button', { hasText: 'روز' }).click();
  await expect(heading(page)).toHaveText('4');
  await page.close();

  const reopened = await context.newPage();
  await reopened.goto('/');
  await openCustomer(reopened, 'أم ياسين');
  await expect(heading(reopened)).toHaveText('45,700');
  await tab(reopened, S.nav.stock).click();
  await expect(reopened.locator('.item-button', { hasText: 'روز' })).toHaveAttribute('aria-pressed', 'true');
  const fonts = await reopened.evaluate(async () => {
    await document.fonts.ready;
    return [...document.fonts].filter((f) => f.status === 'loaded').map((f) => f.family);
  });
  expect(fonts).toEqual(expect.arrayContaining(['Almarai', 'Lalezar']));
});

test('export, then restore on an empty phone', async ({ page, browser }) => {
  await openMockShop(page);
  await openCustomer(page, 'أم ياسين');
  await button(page, S.customer.payment).click();
  await page.getByLabel(S.payment.howMuch).fill('3');
  await button(page, S.payment.save).click();
  await expect(heading(page)).toHaveText('40,000');
  await page.goBack();
  await button(page, S.customers.settings).click();
  const downloading = page.waitForEvent('download');
  await button(page, S.settings.download).click();
  const file = await (await downloading).path();
  await expect(page.locator('.notice')).toHaveText(S.settings.exported);

  const otherPhone = await browser.newContext();
  const fresh = await otherPhone.newPage();
  await fresh.goto('/');
  await fresh.getByTestId('restore-file').setInputFiles(file);
  await expect(fresh.getByRole('dialog')).toContainText('217,650');
  await button(fresh, S.restore.confirm).click();
  await expect(heading(fresh)).toHaveText('217,650');
  await otherPhone.close();
});

test('a wrong file changes nothing', async ({ page }) => {
  await openMockShop(page);
  await button(page, S.customers.settings).click();
  await page.getByTestId('restore-file').setInputFiles({ name: 'x.json', mimeType: 'application/json', buffer: Buffer.from('{"a":1}') });
  await expect(page.getByRole('alert')).toHaveText(S.restore.errors.not_a_backup);
  await page.goBack();
  await expect(heading(page)).toHaveText('220,650');
});

test.describe('a new version of the app', () => {
  const TYPES: Record<string, string> = {
    '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml',
    '.png': 'image/png', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json',
  };
  let server: Server;
  let version = 1;
  let address = '';

  // Serves the real build. A new version is a service worker file with different bytes.
  test.beforeEach(async () => {
    version = 1;
    server = createServer(async (request, response) => {
      const path = new URL(request.url ?? '/', 'http://x').pathname;
      const name = extname(path) ? path : '/index.html';
      try {
        let body: Buffer | string = await readFile(join('dist', name));
        if (name === '/sw.js') body = `${body.toString()}\n// version ${version}`;
        response.writeHead(200, { 'Content-Type': TYPES[extname(name)] ?? 'text/plain', 'Cache-Control': 'no-cache' }).end(body);
      } catch {
        response.writeHead(404).end();
      }
    });
    await new Promise<void>((resolve) => server.listen(0, resolve));
    address = `http://localhost:${(server.address() as AddressInfo).port}/`;
  });
  test.afterEach(() => new Promise((resolve) => server.close(resolve)));

  test('is offered on the first-run screen, so that no phone stays on an old one', async ({ page }) => {
    await page.goto(address);
    await waitForOffline(page);
    version = 2;
    await page.reload();
    await button(page, S.update.apply).click();
    await expect(page.getByText(S.update.ready)).toHaveCount(0);
    await page.getByLabel(S.welcome.shopName).fill('عطرية الحومة');
    await button(page, S.welcome.start).click();
    await tab(page, S.nav.stock).click();
    await expect(page.locator('.item-button')).toHaveCount(30);
  });

  test('waits while a credit is typed, starts only on request, and keeps the data', async ({ page, context }) => {
    await openMockShop(page, address);
    await waitForOffline(page);
    const secondWindow = await context.newPage();
    await secondWindow.goto(address);
    await openCustomer(secondWindow, 'أم ياسين');
    await button(secondWindow, S.customer.credit).click();
    await secondWindow.getByLabel(S.credit.howMuch).fill('1,350');
    await secondWindow.evaluate(() => { (window as { stillHere?: boolean }).stillHere = true; });

    await openCustomer(page, 'سي منير');
    await button(page, S.customer.credit).click();
    await page.getByLabel(S.credit.howMuch).fill('1,4');
    await page.evaluate(() => { (window as { stillHere?: boolean }).stillHere = true; });

    version = 2;
    await page.evaluate(async () => {
      const registration = await navigator.serviceWorker.ready;
      await registration.update();
    });
    await page.waitForFunction(async () => (await navigator.serviceWorker.ready).waiting !== null);
    // The credit being typed is untouched, and nothing on this screen asks to update.
    await expect(page.getByLabel(S.credit.howMuch)).toHaveValue('1,4');
    await expect(page.getByText(S.update.ready)).toHaveCount(0);
    expect(await page.evaluate(() => (window as { stillHere?: boolean }).stillHere)).toBe(true);
    await button(page, S.credit.save).click();
    await expect(heading(page)).toHaveText('75,900');
    await page.goBack();

    await Promise.all([page.waitForEvent('load'), button(page, S.update.apply).click()]);
    await expect(heading(page)).toHaveText('222,050');
    await expect(page.getByText(S.update.ready)).toHaveCount(0);
    expect(await page.evaluate(async () => (await navigator.serviceWorker.ready).waiting)).toBeNull();

    // The other window was in the middle of a credit: it did not reload, and can save.
    expect(await secondWindow.evaluate(() => (window as { stillHere?: boolean }).stillHere)).toBe(true);
    await button(secondWindow, S.credit.save).click();
    await expect(heading(secondWindow)).toHaveText('44,350');
  });
});

test('going back to a customer that a restore removed lands on the list', async ({ page }) => {
  await openMockShop(page);
  await page.evaluate(() => history.replaceState({ route: { screen: 'customer', id: 'missing' }, depth: 0 }, ''));
  await page.reload();
  await expect(heading(page)).toHaveText('220,650');
});
