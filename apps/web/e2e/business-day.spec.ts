import type { Page } from '@playwright/test';
import {
  addEmployee,
  addLocation,
  addProduct,
  expect,
  expectUsablePage,
  signOut,
  signUpOwner,
  test,
} from './fixtures';

const WAREHOUSE = 'Gikondo warehouse';
const SHOP = 'Main shop';

/** Opens a page the way people do, through the menu of this screen size. */
async function openFromMenu(page: Page, name: string) {
  const openMenu = page.getByRole('button', { name: 'Open menu' });
  if (await openMenu.isVisible()) {
    await openMenu.click();
  }
  await page.getByRole('link', { name, exact: true }).click();
  await expect(page.getByRole('heading', { level: 1, name, exact: true })).toBeVisible();
  await expect(page.getByRole('dialog', { name: 'Menu' })).toBeHidden();
}

async function startNew(page: Page, name: string) {
  await page.getByRole('link', { name }).click();
  await expect(page.getByRole('heading', { level: 1, name })).toBeVisible();
}

async function chooseProducts(page: Page, names: string[]) {
  await page.getByRole('button', { name: 'Add products' }).click();
  for (const name of names) {
    await page.getByRole('button', { name: `Add ${name}`, exact: true }).click();
  }
  await page.getByRole('button', { name: 'Done' }).click();
}

/** Goods worth 900 for one kilogram, so 35 kg are worth 31,500. */
test('a shop buys, moves, sells and corrects, and every number agrees', async ({
  page,
  browser,
}) => {
  // One long story for two people.
  test.slow();
  await signUpOwner(page, 'Kigali Traders');
  await addLocation(page, WAREHOUSE, 'WH-1');
  await addLocation(page, SHOP, 'SHOP-1');
  await addProduct(page, 'Rice', 'RICE-1');
  await addProduct(page, 'Sugar', 'SUGAR-1');
  const employee = await addEmployee(page, browser, SHOP);

  await openFromMenu(page, 'Purchases');
  await startNew(page, 'New purchase');
  await page.getByLabel('Received at').selectOption(WAREHOUSE);
  await chooseProducts(page, ['Rice', 'Sugar']);
  await page.getByLabel('Quantity').first().fill('30');
  await page.getByLabel('Quantity').last().fill('5');
  await expectUsablePage(page);
  await page.getByRole('button', { name: 'Confirm purchase' }).click();
  await expect(page.getByText('The purchase is saved')).toBeVisible();

  await openFromMenu(employee, 'Transfers');
  await startNew(employee, 'New transfer');
  await employee.getByLabel('From').selectOption(WAREHOUSE);
  await employee.getByLabel('To', { exact: true }).selectOption(SHOP);
  await chooseProducts(employee, ['Rice']);
  await employee.getByLabel('Rice', { exact: true }).fill('10');
  await employee.getByRole('button', { name: 'Save transfer' }).click();
  await expect(employee.getByText('The transfer is saved.')).toBeVisible();

  await openFromMenu(page, 'Transfers');
  await page.getByRole('link', { name: 'Open TR-1' }).click();
  await page.getByRole('button', { name: 'Send goods' }).click();
  await page.getByRole('button', { name: 'Send now' }).click();
  await expect(page.getByText('The goods are in transit.')).toBeVisible();
  await employee.reload();
  await employee.getByRole('button', { name: 'Receive goods' }).click();
  await employee.getByRole('button', { name: 'Add to stock' }).click();
  await expect(employee.getByText('The goods are added to the stock.')).toBeVisible();

  await openFromMenu(employee, 'Sales');
  await startNew(employee, 'New sale');
  await chooseProducts(employee, ['Rice']);
  // The company has 30 kg, but only 10 kg are in this shop.
  await employee.getByLabel('Quantity').fill('11');
  await employee.getByRole('button', { name: 'Confirm sale' }).click();
  await expect(employee.getByText('There is not enough of this product')).toBeVisible();
  await employee.getByLabel('Quantity').fill('4');
  await employee.getByRole('button', { name: 'Confirm sale' }).click();
  await expect(employee.getByText('The sale is saved')).toBeVisible();
  await expectUsablePage(employee);

  await openFromMenu(page, 'Dashboard');
  await expect(page.getByText('RWF 27,900')).toBeVisible();
  await expectUsablePage(page);
  await page.getByRole('link', { name: 'SA-1' }).click();
  await page.getByRole('button', { name: 'Cancel sale' }).click();
  await page.getByLabel('Reason').fill('Wrong customer');
  await page.getByRole('button', { name: 'Yes, cancel it' }).click();
  await expect(page.getByText('The sale is cancelled')).toBeVisible();
  await openFromMenu(page, 'Dashboard');
  await expect(page.getByRole('definition').filter({ hasText: 'RWF 31,500' })).toBeVisible();

  await openFromMenu(page, 'Reports');
  await page.getByRole('link', { name: 'Stock report' }).click();
  await expect(page.getByText('RWF 31,500')).toBeVisible();
  await page.goto('/reports/sales');
  await expect(page.getByText('There are no sales in this period.')).toBeVisible();
  await openFromMenu(page, 'Activity');
  await expect(page.getByText('SA-1')).toHaveCount(2);
  await expectUsablePage(page);

  await signOut(employee);
  await employee.goto('/stock');
  await expect(employee.getByRole('heading', { name: 'Sign in' })).toBeVisible();
  await employee.context().close();
});
