import { expect, test } from '@playwright/test';
import { S } from '../../src/strings';
import { button, giveCredit, heading, openCustomer, openMockShop, tab } from './helpers';

test('first run: the shop name, then a customer with an old balance', async ({ page }) => {
  await page.goto('/');
  await page.getByLabel(S.welcome.shopName).fill('عطرية الحومة');
  await button(page, S.welcome.start).click();
  await expect(page.locator('.head-title')).toHaveText('عطرية الحومة');

  await button(page, S.customers.addFirst).click();
  await page.getByLabel(S.customerForm.name).fill('أم ياسين');
  await page.getByLabel(S.customerForm.opening).fill('48,300');
  await page.getByLabel(S.customerForm.phone).fill('20 123 456');
  await button(page, S.customerForm.add).click();
  await expect(heading(page)).toHaveText('48,300');
  await expect(page.getByRole('link', { name: S.customer.whatsapp })).toHaveAttribute('href', /^https:\/\/wa\.me\/21620123456\?text=/);

  await page.goBack();
  await expect(page.locator('.customer-row')).toHaveCount(1);
});

test('credit over the limit warns with the exact excess, then undo restores the balance', async ({ page }) => {
  await openMockShop(page);
  await openCustomer(page, 'سي منير');
  await button(page, S.customer.credit).click();
  await expect(page.getByLabel(S.credit.howMuch)).toBeFocused();
  await page.getByLabel(S.credit.howMuch).fill('7,2');
  await expect(page.getByRole('status')).toHaveText('رد بالك: يفوت الحد بـ 1,700 د.ت');
  await button(page, S.credit.saveOver).click();
  await expect(heading(page)).toHaveText('81,700');
  await expect(page.locator('.limit-left')).toHaveText('فات الحد بـ 1,700 د.ت');
  await page.locator('.entry-row').first().click();
  await expect(page.locator('.entry-details')).toContainText(S.entry.overLimit);
  await button(page, S.entry.undoThis).click();
  await expect(heading(page)).toHaveText('74,500');
  await expect(page.locator('.entry')).toHaveCount(4);
});

test('undo right after a credit, from the message', async ({ page }) => {
  await openMockShop(page);
  await openCustomer(page, 'أم ياسين');
  await giveCredit(page, '1,4');
  await expect(heading(page)).toHaveText('44,400');
  await button(page, S.entry.undo).click();
  await expect(heading(page)).toHaveText('43,000');
  await expect(page.locator('.notice')).toHaveText(S.entry.undoneNow);
});

test('credit with a note, and a question about an amount without a comma', async ({ page }) => {
  await openMockShop(page);
  await openCustomer(page, 'أم ياسين');
  await button(page, S.customer.credit).click();
  await page.getByLabel(S.credit.howMuch).fill('700');
  await expect(button(page, S.credit.save)).toBeDisabled();
  await button(page, '0,700 د.ت').click();
  await page.getByLabel(S.credit.what).fill('خبز');
  await button(page, S.credit.save).click();
  await expect(heading(page)).toHaveText('43,700');
  await expect(page.locator('.entry-row').first()).toContainText('خبز');
});

test('entries from the first version still show their products and prices', async ({ page }) => {
  await openMockShop(page);
  await openCustomer(page, 'أم ياسين');
  await expect(page.locator('.entry-row').first()).toContainText('2 حليب، 1 سكّر');
  await page.locator('.entry-row').first().click();
  await expect(page.locator('.entry-details')).toContainText('2 × 1,350');
});

test('what ran out: one tap on ready names, another when bought', async ({ page }) => {
  await page.goto('/');
  await page.getByLabel(S.welcome.shopName).fill('عطرية الحومة');
  await button(page, S.welcome.start).click();
  await tab(page, S.nav.stock).click();
  await expect(heading(page)).toHaveText('0');
  const names = page.locator('.item-button > span');
  await expect(names).toHaveCount(30);
  const before = await names.allTextContents();
  // Three quick taps, without waiting: nothing moves under the finger.
  for (const name of ['حليب', 'عدس', 'صابون']) await names.getByText(name, { exact: true }).click();
  await expect(heading(page)).toHaveText('3');
  expect(await names.allTextContents()).toEqual(before);

  await tab(page, S.nav.today).click();
  await expect(page.locator('.simple-row')).toHaveText(['حليب', 'عدس', 'صابون']);
  await page.locator('.simple-row').first().click();
  // Opened again, what is missing comes first.
  await expect(names).toHaveText(['حليب', 'عدس', 'صابون', ...before.filter((name) => !['حليب', 'عدس', 'صابون'].includes(name))]);
  await names.getByText('عدس', { exact: true }).click();
  await expect(heading(page)).toHaveText('2');
  await page.reload();
  await expect(heading(page)).toHaveText('2');
});

test('a name that is not in the ready list is typed once, then stays', async ({ page }) => {
  await openMockShop(page);
  await tab(page, S.nav.stock).click();
  await page.getByLabel(S.stock.other).fill('شامية');
  await page.keyboard.press('Enter');
  await expect(heading(page)).toHaveText('4');
  await expect(page.getByLabel(S.stock.other)).toHaveValue('');
  const own = page.locator('.item-button', { hasText: 'شامية' });
  await expect(page.locator('.item').last()).toContainText('شامية');
  await own.click();
  await expect(own).toHaveAttribute('aria-pressed', 'false');
  await page.reload();
  await expect(own).toHaveAttribute('aria-pressed', 'false');
  await button(page, S.stock.remove('شامية')).click();
  await expect(own).toHaveCount(0);
  await expect(page.locator('.item-remove')).toHaveCount(0);
});

test('payment: above the balance is refused, the whole balance clears the customer', async ({ page }) => {
  await openMockShop(page);
  await openCustomer(page, 'أم ياسين');
  await button(page, S.customer.payment).click();
  await page.getByLabel(S.payment.howMuch).fill('43,001');
  await expect(page.getByRole('status')).toHaveText(S.payment.tooMuch);
  await expect(button(page, S.payment.save)).toBeDisabled();
  await button(page, '20 د.ت').click();
  await expect(page.getByRole('status')).toHaveText('يبقى عندو 23,000 د.ت');
  await button(page, S.payment.all).click();
  await button(page, S.payment.save).click();
  await expect(page.locator('.head-sub')).toHaveText(S.customer.owesNothing);
});

test('today matches the mockup', async ({ page }) => {
  await openMockShop(page);
  await tab(page, S.nav.today).click();
  await expect(page.locator('.total.red .big')).toHaveText('10,000');
  await expect(page.locator('.total.green .big')).toHaveText('27,000');
  await expect(page.locator('.simple-row')).toHaveText([/سي منير/, /وليد التاكسيست/, /هريسة/, /قهوة/, /طماطم/]);
});

test('search, change the limit, and the phone back button', async ({ page }) => {
  await openMockShop(page);
  await page.getByRole('searchbox').fill('منير');
  await expect(page.locator('.customer-row')).toHaveCount(1);
  await openCustomer(page, 'سي منير');
  await button(page, S.customer.limitUp).click();
  await expect(page.locator('.limit-top .big')).toContainText('90');
  await button(page, S.customer.credit).click();
  await expect(page.getByLabel(S.credit.howMuch)).toBeVisible();
  await page.goBack();
  await expect(page.locator('.history')).toBeVisible();
  await tab(page, S.nav.today).click();
  await page.goBack();
  await expect(heading(page)).toHaveText('220,650');
});

test('a paid-up customer can be archived, restored and erased', async ({ page }) => {
  await openMockShop(page);
  await openCustomer(page, 'أم ياسين');
  await button(page, S.customer.edit).click();
  await expect(button(page, S.customerForm.archive)).toBeDisabled();
  await page.goBack();
  await page.goBack();

  await openCustomer(page, 'عم الطاهر');
  await button(page, S.customer.edit).click();
  await button(page, S.customerForm.archive).click();
  await expect(page.locator('.customer-row')).toHaveCount(5);
  await button(page, S.customers.settings).click();
  await button(page, S.settings.unarchive).click();
  await page.goBack();
  await openCustomer(page, 'عم الطاهر');
  await button(page, S.customer.edit).click();
  await button(page, S.customerForm.erase).click();
  await button(page, S.customerForm.eraseConfirm).click();
  await expect(page.locator('.customer-row')).toHaveCount(5);
  await expect(page.getByText('عم الطاهر')).toHaveCount(0);
});

test('with the keyboard open, the amount, the question and the save button stay in view', async ({ page }) => {
  await openMockShop(page);
  await openCustomer(page, 'أم ياسين');
  await button(page, S.customer.credit).click();
  await page.setViewportSize({ width: 360, height: 400 });

  await page.getByLabel(S.credit.howMuch).fill('2,7');
  await expect(page.getByLabel(S.credit.howMuch)).toBeInViewport({ ratio: 1 });
  await expect(button(page, S.credit.save)).toBeInViewport({ ratio: 1 });

  await page.getByLabel(S.credit.howMuch).fill('4500');
  for (const amount of ['4,500', '4500,000']) {
    await expect(button(page, S.money(amount))).toBeInViewport({ ratio: 1 });
  }
});

test('a credit without a note is called a credit, and its details do not repeat the amount', async ({ page }) => {
  await openMockShop(page);
  await openCustomer(page, 'أم ياسين');
  await giveCredit(page, '2,7');
  const entry = page.locator('.entry').first();
  await expect(entry.locator('.what > span').first()).toHaveText(S.entry.credit);
  await entry.locator('.entry-row').click();
  await expect(button(page, S.entry.undoThis)).toBeVisible();
  await expect(entry.getByText('2,700')).toHaveCount(1);
});

test('the search is cleared with one tap', async ({ page }) => {
  await openMockShop(page);
  await page.getByLabel(S.customers.search).fill('سناء');
  await expect(page.locator('.customer-row')).toHaveCount(1);
  await button(page, S.customers.clearSearch).click();
  await expect(page.locator('.customer-row')).toHaveCount(6);
});
