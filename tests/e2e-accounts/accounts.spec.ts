import { type Browser, expect, type Page, test } from '@playwright/test';
import type { Session } from '@supabase/supabase-js';
import { S } from '../../src/strings';
import { button, giveCredit, heading, openCustomer, waitForOffline } from '../e2e/helpers';
import { stranger } from '../server/helpers';

/** Google's own page cannot be part of a test. A session made with a password stands in for it. */
interface Account { email: string; password: string }

async function newAccount(): Promise<Account> {
  const account = { email: `${crypto.randomUUID()}@example.com`, password: crypto.randomUUID() };
  const { error } = await stranger().auth.signUp(account);
  if (error) throw error;
  return account;
}

async function sessionFor(account: Account): Promise<Session> {
  const { data, error } = await stranger().auth.signInWithPassword(account);
  if (error) throw error;
  return data.session;
}

async function signInOn(page: Page, account: Account): Promise<void> {
  const session = JSON.stringify(await sessionFor(account));
  await page.goto('/');
  await page.evaluate((value) => localStorage.setItem('account', value), session);
  await page.reload();
}

async function setUpShop(page: Page, name: string): Promise<void> {
  await page.getByLabel(S.welcome.shopName).fill(name);
  await button(page, S.welcome.start).click();
  await expect(page.locator('.head-title')).toHaveText(name);
}

async function addCustomer(page: Page, name: string, owes: string): Promise<void> {
  await button(page, S.customers.add).or(button(page, S.customers.addFirst)).click();
  await page.getByLabel(S.customerForm.name).fill(name);
  await page.getByLabel(S.customerForm.opening).fill(owes);
  await button(page, S.customerForm.add).click();
  await expect(page.locator('.head-title')).toContainText(name);
}

/** Opens the app again on its first screen. The same address alone would keep the current one. */
const reopen = async (page: Page) => {
  await page.goto('about:blank');
  await page.goto('/');
};
const openAccount = async (page: Page) => {
  await reopen(page);
  await button(page, S.customers.settings).click();
  await page.locator('.account-row').click();
};
const status = (page: Page) => page.getByRole('main').getByRole('status').first();
const newPhone = async (browser: Browser) => (await browser.newContext()).newPage();

test('a new account: name the shop, and a lost phone is replaced by signing in on another', async ({ page, browser }) => {
  const account = await newAccount();
  await signInOn(page, account);
  await expect(page.getByText(S.welcome.signedIn(account.email))).toBeVisible();
  await setUpShop(page, 'عطرية الحومة');
  await addCustomer(page, 'سناء', '43');
  await giveCredit(page, '2,7', 'حليب');
  await expect(heading(page)).toHaveText('45,700');
  await openAccount(page);
  await expect(status(page)).toHaveText(S.account.saved);

  const phone = await newPhone(browser);
  await signInOn(phone, account);
  await expect(phone.locator('.head-title')).toHaveText('عطرية الحومة');
  await expect(heading(phone)).toHaveText('45,700');
  await openCustomer(phone, 'سناء');
  await expect(phone.locator('.entry-row').first()).toContainText('حليب');
});

test('a credit given offline is saved on the phone at once, and in the account when internet returns', async ({ page, context, browser }) => {
  const account = await newAccount();
  await signInOn(page, account);
  await setUpShop(page, 'عطرية الحومة');
  await addCustomer(page, 'سناء', '43');
  await waitForOffline(page);
  await openAccount(page);
  await expect(status(page)).toHaveText(S.account.saved);

  await context.setOffline(true);
  await reopen(page);
  await openCustomer(page, 'سناء');
  await giveCredit(page, '2,7');
  await expect(heading(page)).toHaveText('45,700');
  await openAccount(page);
  await expect(status(page)).toHaveText(S.account.waiting(1));
  await expect(page.getByText(S.account.unreachable)).toBeVisible();
  await expect(page.getByText(account.email)).toBeVisible();

  await context.setOffline(false);
  await expect(status(page)).toHaveText(S.account.saved);
  const phone = await newPhone(browser);
  await signInOn(phone, account);
  await expect(heading(phone)).toHaveText('45,700');
});

test('a shop that started without an account is kept when the owner signs in', async ({ page, browser }) => {
  const account = await newAccount();
  await page.goto('/');
  await setUpShop(page, 'عطرية قديمة');
  await addCustomer(page, 'وليد', '9');
  await signInOn(page, account);
  await openAccount(page);
  await expect(status(page)).toHaveText(S.account.saved);
  const phone = await newPhone(browser);
  await signInOn(phone, account);
  await expect(heading(phone)).toHaveText('9,000');
});

test('two different shops: nothing changes until the owner chooses', async ({ page, browser }) => {
  const account = await newAccount();
  await signInOn(page, account);
  await setUpShop(page, 'حانوت الكونت');
  await addCustomer(page, 'سناء', '43');
  await openAccount(page);
  await expect(status(page)).toHaveText(S.account.saved);

  const phone = await newPhone(browser);
  await phone.goto('/');
  await setUpShop(phone, 'حانوت التليفون');
  await addCustomer(phone, 'وليد', '9');
  await signInOn(phone, account);
  await openAccount(phone);
  await expect(phone.getByText(S.account.otherShop('حانوت الكونت'))).toBeVisible();
  await button(phone, S.account.takeAccount).click();
  await button(phone, S.account.takeConfirm).click();
  await expect(status(phone)).toHaveText(S.account.saved);
  await reopen(phone);
  await expect(phone.locator('.head-title')).toHaveText('حانوت الكونت');
  await expect(heading(phone)).toHaveText('43,000');
});

test('signing out keeps the ledger on the phone', async ({ page }) => {
  await signInOn(page, await newAccount());
  await setUpShop(page, 'عطرية الحومة');
  await addCustomer(page, 'سناء', '43');
  await openAccount(page);
  await expect(status(page)).toHaveText(S.account.saved);
  await button(page, S.account.signOut).click();
  await expect(status(page)).toHaveText(S.account.signedOut);
  expect(await page.evaluate(() => localStorage.getItem('account'))).toBeNull();
  await reopen(page);
  await expect(heading(page)).toHaveText('43,000');
});

test('a session that ended is announced on the first screen', async ({ page }) => {
  await signInOn(page, await newAccount());
  await setUpShop(page, 'عطرية الحومة');
  await openAccount(page);
  await expect(status(page)).toHaveText(S.account.saved);
  await page.evaluate(() => {
    const session = JSON.parse(localStorage.getItem('account')!);
    localStorage.setItem('account', JSON.stringify({ ...session, expires_at: 1, refresh_token: 'revoked' }));
  });
  await reopen(page);
  await expect(page.getByText(S.account.expired)).toBeVisible();
  await expect(page.locator('.head-title')).toHaveText('عطرية الحومة');
});

test('the Google button leaves for Google and comes back signed in', async ({ page }) => {
  const account = await newAccount();
  const session = await sessionFor(account);
  // Our server answers for real. The test stops where it sends the owner to Google.
  let google = '';
  await page.route('**/auth/v1/authorize?**', async (route) => {
    google = (await route.fetch({ maxRedirects: 0 })).headers().location ?? '';
    await route.fulfill({ contentType: 'text/html', body: 'Google' });
  });
  await page.goto('/');
  const origin = new URL(page.url()).origin;
  const leaving = page.waitForRequest((request) => request.url().includes('/auth/v1/authorize'));
  await button(page, S.account.haveAccount).click();
  const authorize = new URL((await leaving).url()).searchParams;
  expect([authorize.get('provider'), authorize.get('redirect_to'), authorize.get('code_challenge_method')]).toEqual(['google', `${origin}/`, 's256']);
  await expect.poll(() => google).toContain('https://accounts.google.com/');
  expect(new URL(google).searchParams.get('prompt')).toBe('select_account');

  // The code cannot be real without Google, so its exchange is answered here.
  await page.route('**/auth/v1/token?grant_type=pkce', (route) => route.fulfill({ json: session }));
  await page.goto('/?code=from-google');
  await expect(page.getByText(S.welcome.signedIn(account.email))).toBeVisible();
  expect(page.url()).toBe(`${origin}/`);
});

test('refusing on Google\'s page changes nothing and says so', async ({ page }) => {
  await page.goto('/?error=access_denied&error_description=refused');
  await expect(page.getByText(S.account.signInFailed)).toBeVisible();
  expect(new URL(page.url()).search).toBe('');
  await setUpShop(page, 'عطرية الحومة');
});

test('an owner who already has a shop comes back from Google to the answer, good or bad', async ({ page }) => {
  await page.goto('/');
  await setUpShop(page, 'عطرية الحومة');
  await page.goto('/?error=access_denied');
  await expect(page.getByText(S.account.signInFailed)).toBeVisible();
  await expect(heading(page)).toHaveText(S.account.big);

  const session = await sessionFor(await newAccount());
  await page.route('**/auth/v1/authorize?**', (route) => route.fulfill({ contentType: 'text/html', body: 'Google' }));
  await button(page, S.account.google).click();
  await expect(page.getByText('Google', { exact: true })).toBeVisible();
  await page.route('**/auth/v1/token?grant_type=pkce', (route) => route.fulfill({ json: session }));
  await page.goto('/?code=from-google');
  await expect(status(page)).toHaveText(S.account.saved);
});
