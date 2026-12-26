import { expect, test } from '@playwright/test';
import { S } from '../../src/strings';
import { button, heading, openCustomer, openMockShop, stockRow, tab, tile } from './helpers';

test('first run: shop name, products, then a customer with an old balance', async ({ page }) => {
  await page.goto('/');
  await page.getByLabel(S.welcome.shopName).fill('عطرية الحومة');
  await button(page, S.welcome.next).click();
  await expect(page.getByLabel(S.starter.priceOf('حليب'))).toHaveValue('1,350');
  await page.getByLabel('خبز', { exact: true }).uncheck();
  await page.getByLabel(S.starter.priceOf('روز')).fill('2500');
  await expect(page.getByLabel('روز', { exact: true })).toBeChecked();
  await expect(button(page, S.starter.start)).toBeDisabled();
  await button(page, '2,500 د.ت').click();
  await button(page, S.starter.addOther).click();
  await page.getByLabel(S.starter.name).fill('شامية');
  await page.getByLabel(S.product.price).fill('3,2');
  await button(page, S.starter.start).click();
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
  await tab(page, S.nav.stock).click();
  await expect(page.locator('.stock-row')).toHaveCount(18);
  await expect(stockRow(page, 'خبز')).toHaveCount(0);
  await expect(stockRow(page, 'شامية')).toHaveCount(1);
  await stockRow(page, 'روز').locator('.stock-open').click();
  await expect(page.getByLabel(S.product.price)).toHaveValue('2,500');
});

test('first run in two taps: name, then start with the ready list', async ({ page }) => {
  await page.goto('/');
  await page.getByLabel(S.welcome.shopName).fill('عطرية الحومة');
  await button(page, S.welcome.next).click();
  await button(page, S.starter.start).click();
  await tab(page, S.nav.stock).click();
  await expect(page.locator('.stock-row')).toHaveCount(17);
});

test('credit over the limit warns with the exact excess, then undo restores everything', async ({ page }) => {
  await openMockShop(page);
  await openCustomer(page, 'سي منير');
  await button(page, S.customer.credit).click();
  await tile(page, 'حليب').click();
  await tile(page, 'حليب').click();
  await tile(page, 'قهوة').click();
  await expect(heading(page)).toHaveText('7,200');
  await expect(page.getByRole('status')).toHaveText('رد بالك: يفوت الحد بـ 1,700 د.ت');
  await button(page, S.credit.saveOver).click();
  await expect(heading(page)).toHaveText('81,700');
  await expect(page.locator('.limit-left')).toHaveText('فات الحد بـ 1,700 د.ت');
  await page.locator('.entry-row').first().click();
  await expect(page.locator('.entry-details')).toContainText(S.entry.overLimit);

  await tab(page, S.nav.stock).click();
  await expect(stockRow(page, 'حليب').locator('.qty')).toHaveText('22');
  await tab(page, S.nav.customers).click();
  await openCustomer(page, 'سي منير');
  await page.locator('.entry-row').first().click();
  await button(page, S.entry.undoThis).click();
  await expect(heading(page)).toHaveText('74,500');
  await expect(page.locator('.entry')).toHaveCount(4);
  await tab(page, S.nav.stock).click();
  await expect(stockRow(page, 'حليب').locator('.qty')).toHaveText('24');
});

test('undo right after a credit, from the message', async ({ page }) => {
  await openMockShop(page);
  await openCustomer(page, 'أم ياسين');
  await button(page, S.customer.credit).click();
  await tile(page, 'سكّر').click();
  await button(page, S.credit.save).click();
  await expect(heading(page)).toHaveText('44,400');
  await button(page, S.entry.undo).click();
  await expect(heading(page)).toHaveText('43,000');
  await expect(page.locator('.notice')).toHaveText(S.entry.undoneNow);
});

test('an out-of-stock product can be sold: stock stays 0 and asks for a count', async ({ page }) => {
  await openMockShop(page);
  await openCustomer(page, 'سناء');
  await button(page, S.customer.credit).click();
  await tile(page, 'هريسة').click();
  await button(page, S.credit.save).click();
  await expect(heading(page)).toHaveText('33,350');
  await tab(page, S.nav.stock).click();
  const row = stockRow(page, 'هريسة');
  await expect(row.locator('.qty')).toHaveText('0');
  await expect(row.locator('.status')).toHaveText(S.stock.status.needs_count);
  await row.locator('.stock-open').click();
  await page.getByLabel(S.product.count).fill('8');
  await button(page, S.product.countSave).click();
  await expect(heading(page)).toHaveText('8');
  await expect(page.locator('.head-sub')).toHaveText(S.stock.status.ok);
});

test('a free amount combines with products, and asks about an amount without a comma', async ({ page }) => {
  await openMockShop(page);
  await openCustomer(page, 'أم ياسين');
  await button(page, S.customer.credit).click();
  await tile(page, S.credit.other).click();
  await page.getByLabel(S.credit.otherAmount).fill('700');
  await expect(button(page, S.credit.otherAdd)).toBeDisabled();
  await button(page, '0,700 د.ت').click();
  await page.getByLabel(S.credit.otherLabel).fill('خبز');
  await button(page, S.credit.otherAdd).click();
  await tile(page, 'حليب').click();
  await expect(heading(page)).toHaveText('2,050');
  await button(page, S.credit.save).click();
  await expect(heading(page)).toHaveText('45,050');
  await expect(page.locator('.entry-row').first()).toContainText('1 حليب، خبز');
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

test('a new price does not change old entries', async ({ page }) => {
  await openMockShop(page);
  await tab(page, S.nav.stock).click();
  await stockRow(page, 'حليب').locator('.stock-open').click();
  await page.getByLabel(S.product.price).fill('1,500');
  await button(page, S.save).click();
  await tab(page, S.nav.customers).click();
  await openCustomer(page, 'أم ياسين');
  await expect(heading(page)).toHaveText('43,000');
  await page.locator('.entry-row').first().click();
  await expect(page.locator('.entry-details')).toContainText('2 × 1,350');
  await button(page, S.customer.credit).click();
  await tile(page, 'حليب').click();
  await expect(heading(page)).toHaveText('1,500');
});

test('stock: add, restock, archive and bring back a product', async ({ page }) => {
  await openMockShop(page);
  await tab(page, S.nav.stock).click();
  await button(page, S.stock.add).click();
  await page.getByLabel(S.product.name).fill('روز');
  await page.getByLabel(S.product.price).fill('3,200');
  await page.getByLabel(S.product.qty).fill('4');
  await button(page, S.product.add).click();
  const row = stockRow(page, 'روز');
  await expect(row.locator('.status')).toHaveText(S.stock.status.low);
  await row.getByRole('button', { name: S.stock.plus('روز') }).click();
  await expect(row.locator('.qty')).toHaveText('5');
  await row.locator('.stock-open').click();
  await page.getByLabel(S.product.restock).fill('12');
  await button(page, S.product.restockSave).click();
  await expect(heading(page)).toHaveText('17');
  await button(page, S.product.archive).click();
  await expect(row).toHaveCount(0);
  await button(page, S.stock.archived(1)).click();
  await button(page, S.stock.unarchive).click();
  await expect(row).toHaveCount(1);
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
  await expect(tile(page, 'حليب')).toBeVisible();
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
