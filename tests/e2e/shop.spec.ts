import { expect, test } from '@playwright/test';
import { S } from '../../src/strings';
import { button, giveCredit, heading, openCustomer, openMockShop, tab } from './helpers';

test('first run: the shop name, then a customer with an old balance', async ({ page }) => {
  await page.goto('/');
  await page.getByLabel(S.welcome.shopName).fill('عطرية الحومة');
  await button(page, S.welcome.start).click();
  await expect(page.locator('.head-title')).toHaveText('عطرية الحومة');

  await button(page, S.customers.add).click();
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

test('what ran out: add it, tick it when bought, put it back, remove it', async ({ page }) => {
  await page.goto('/');
  await page.getByLabel(S.welcome.shopName).fill('عطرية الحومة');
  await button(page, S.welcome.start).click();
  await tab(page, S.nav.stock).click();
  await expect(page.getByText(S.stock.empty)).toBeVisible();
  await page.getByLabel(S.stock.what).fill('حليب');
  await button(page, S.stock.add).click();
  await expect(page.getByLabel(S.stock.what)).toHaveValue('');
  await page.getByLabel(S.stock.what).fill('سكّر');
  await page.keyboard.press('Enter');
  await expect(page.locator('.check-row')).toHaveText(['حليب', 'سكّر']);
  await expect(heading(page)).toHaveText('2');

  await tab(page, S.nav.today).click();
  await expect(page.locator('.simple-row')).toHaveText(['حليب', 'سكّر']);
  await page.locator('.simple-row').first().click();

  await page.getByRole('checkbox', { name: 'حليب' }).click();
  await expect(heading(page)).toHaveText('1');
  await expect(page.locator('.check-row.done')).toHaveText('حليب');
  await page.getByRole('checkbox', { name: 'حليب' }).click();
  await expect(heading(page)).toHaveText('2');
  await page.getByRole('checkbox', { name: 'سكّر' }).click();
  await button(page, S.stock.remove('سكّر')).click();
  await expect(page.locator('.check-row')).toHaveText(['حليب']);
  await page.reload();
  await expect(page.locator('.check-row')).toHaveText(['حليب']);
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
