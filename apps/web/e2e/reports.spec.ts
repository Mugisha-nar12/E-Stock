import { readFile } from 'node:fs/promises';
import type { Page } from '@playwright/test';
import { addLocation, addProduct, expect, expectUsablePage, signUpOwner, test } from './fixtures';

const SHOP = 'Main shop with quite a long name';

async function trade(page: Page, path: '/purchases' | '/sales', quantity: string) {
  await page.goto(`${path}/new`);
  await page.getByRole('button', { name: 'Add products' }).click();
  await page.getByRole('button', { name: 'Add Rice' }).click();
  await page.getByRole('button', { name: 'Done' }).click();
  await page.getByLabel('Quantity').fill(quantity);
  await page.getByRole('button', { name: /^Confirm/ }).click();
  await expect(page.getByText(/^The (purchase|sale) is saved/)).toBeVisible();
}

async function setMinimum(page: Page, minimum: string) {
  await page.goto('/products');
  await page.getByRole('link', { name: 'Edit Rice' }).click();
  await page.getByLabel('Minimum stock').fill(minimum);
  await page.getByRole('button', { name: 'Save changes' }).click();
  await expect(page.getByText('Your changes are saved.')).toBeVisible();
}

test('an owner sees what needs attention, and reports that agree with the records', async ({
  page,
}) => {
  await signUpOwner(page, 'Kigali Traders');
  await expect(page.getByText('Add your first product.')).toBeVisible();
  await addLocation(page, SHOP, 'SHOP-1');
  await addProduct(page, 'Rice', 'RICE-1');
  await addProduct(page, 'Sugar', 'SUGAR-1');
  await setMinimum(page, '8');
  await trade(page, '/purchases', '10');
  await trade(page, '/sales', '2.5');

  await page.goto('/dashboard');
  await expect(page.getByText('RWF 6,750')).toBeVisible();
  const attention = page.getByRole('list', { name: 'Needs attention' });
  await expect(attention.getByText('7.5 kg', { exact: true })).toBeVisible();
  await expect(attention.getByText('Minimum: 8 kg')).toBeVisible();
  await expect(page.getByRole('link', { name: 'SA-1' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'PU-1' })).toBeVisible();
  await expect(page.getByText('-2.5 kg')).toBeVisible();
  await expectUsablePage(page);

  await page.getByRole('link', { name: 'See low stock' }).click();
  await expect(page.getByRole('link', { name: 'Open Rice' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Open Sugar' })).toBeHidden();
  await expectUsablePage(page);
  await page.getByLabel('Stock level').selectOption('Out of stock');
  await expect(page.getByRole('link', { name: 'Open Sugar' })).toBeVisible();

  await page.goto('/reports');
  await expect(page.getByRole('link', { name: 'Sales report' })).toBeVisible();
  await expectUsablePage(page);
  await page.getByRole('link', { name: 'Stock report' }).click();
  await expect(page.getByText('Total value at purchase prices')).toBeVisible();
  await expect(page.getByText('RWF 6,750')).toHaveCount(2);
  await expectUsablePage(page);

  await page.goto('/reports/movements');
  await expect(page.getByText('7.5 kg')).toBeVisible();
  await expectUsablePage(page);

  await page.goto('/reports/sales');
  await expect(page.getByRole('link', { name: 'SA-1' })).toBeVisible();
  await expect(page.getByText('RWF 3,001.25')).toHaveCount(2);
  await expectUsablePage(page);
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'Download CSV' }).click(),
  ]);
  expect(download.suggestedFilename()).toMatch(/^sales-\d{4}-\d\d-01-to-\d{4}-\d\d-\d\d\.csv$/);
  expect(await readFile(await download.path(), 'utf8')).toMatch(
    /SA-1,\d{4}-\d\d-\d\d,,,Main shop with quite a long name,3001\.25\r\n$/,
  );

  await page.getByLabel('Show', { exact: true }).selectOption('Totals for each product');
  await expect(page.getByText('2.5 kg')).toBeVisible();
  await page.getByRole('button', { name: 'Last month' }).click();
  await expect(page.getByText('There are no sales in this period.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Download CSV' })).toBeHidden();
  await page.goBack();
  await expect(page.getByText('2.5 kg')).toBeVisible();

  await page.goto('/reports/purchases');
  await expect(page.getByText('RWF 9,000')).toHaveCount(2);
  await page.getByLabel('To and including').fill('2020-01-01');
  await expect(page.getByText('Choose the same day as the first one')).toBeVisible();
  await expectUsablePage(page);
});

test('a printed report is a table without buttons, also from a phone', async ({ page }) => {
  await signUpOwner(page, 'Kigali Traders');
  await addLocation(page, SHOP, 'SHOP-1');
  await addProduct(page, 'Rice', 'RICE-1');
  await trade(page, '/purchases', '10');
  await page.goto('/reports/purchases');
  await expect(page.getByRole('link', { name: 'PU-1' })).toBeVisible();

  // Blank pages would follow the report if it were laid out for the phone first.
  const pdf = (await page.pdf({ format: 'A4' })).toString('latin1');
  expect(pdf.match(/\/Type \/Page\b/g)).toHaveLength(1);

  await page.emulateMedia({ media: 'print' });
  await expect(page.getByRole('table', { name: 'Purchase report' })).toBeVisible();
  await expect(page.getByRole('main').getByText('Kigali Traders')).toBeVisible();
  await expect(page.getByText('· All locations')).toBeVisible();
  await expect(page.getByRole('button')).toHaveCount(0);
  await expect(page.getByLabel('From', { exact: true })).toBeHidden();
});
