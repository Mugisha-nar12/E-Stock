import {
  expect,
  expectUsablePage,
  fillNewAccount,
  invite,
  linkFromEmail,
  signUpOwner,
  test,
  uniqueEmail,
} from './fixtures';
import type { Page } from '@playwright/test';

async function addLocation(page: Page, name: string, code: string) {
  await page.goto('/locations');
  await page.getByRole('button', { name: 'Add location' }).click();
  await page.getByLabel('Name').fill(name);
  await page.getByLabel('Code').fill(code);
  await page.getByRole('dialog').getByRole('button', { name: 'Add location' }).click();
  await expect(page.getByText(`${name} is saved.`)).toBeVisible();
}

async function addProduct(page: Page, name: string, sku: string) {
  await page.goto('/products/new');
  await page.getByLabel('Name').fill(name);
  await page.getByLabel('SKU').fill(sku);
  await page.getByLabel('Unit').fill('kg');
  await page.getByLabel('Purchase price').fill('900');
  await page.getByLabel('Selling price').fill('1200.50');
  await page.getByRole('button', { name: 'Add product' }).click();
  await expect(page.getByText(`${name} is added.`)).toBeVisible();
}

test('an owner sets up a location, a category and products', async ({ page }) => {
  await signUpOwner(page, 'Kigali Traders');

  await page.goto('/locations');
  await expect(page.getByText('Add your first location')).toBeVisible();
  await addLocation(page, 'Main shop with quite a long name', 'shop-1');
  await expect(page.getByText('SHOP-1')).toBeVisible();
  await expectUsablePage(page);
  await page.getByRole('button', { name: 'Edit Main shop' }).click();
  await page.getByLabel('Person in charge').selectOption('Aline Uwase');
  await expectUsablePage(page);
  await page.getByRole('button', { name: 'Save changes' }).click();
  await expect(page.getByText('Aline Uwase')).toBeVisible();

  await page.goto('/categories');
  await page.getByRole('button', { name: 'Add category' }).click();
  await page.getByLabel('Name').fill('Food');
  await page.getByRole('dialog').getByRole('button', { name: 'Add category' }).click();
  await expect(page.getByText('Food is saved.')).toBeVisible();
  await expectUsablePage(page);

  await addProduct(page, 'Rice', 'rice-1');
  await addProduct(page, 'Washing soap', 'soap-1');
  await expectUsablePage(page);
  await page.getByRole('link', { name: 'Edit Rice' }).click();
  // Both pages have a Category field, so wait for the new page before using it.
  await expect(page.getByRole('heading', { name: 'Rice' })).toBeVisible();
  await page.getByLabel('Category').selectOption('Food');
  await expectUsablePage(page);
  await page.getByRole('button', { name: 'Save changes' }).click();
  await expect(page.getByText('Your changes are saved.')).toBeVisible();

  await page.getByRole('link', { name: 'Back to products' }).click();
  await expect(page.getByRole('heading', { name: 'Products' })).toBeVisible();
  await page.getByLabel('Category').selectOption('Food');
  await expect(page.getByText('1 to 1 of 1')).toBeVisible();
  await page.getByLabel('Name, SKU or barcode').fill('soap');
  await page.keyboard.press('Enter');
  await expect(page.getByText('No product matches your search.')).toBeVisible();
  await page.getByRole('link', { name: 'Clear search and filters' }).click();
  await expect(page.getByText('1 to 2 of 2')).toBeVisible();

  await page.goto('/categories');
  await page.getByRole('button', { name: 'Delete Food' }).click();
  await page.getByRole('button', { name: 'Delete category' }).click();
  await expect(page.getByRole('alert')).toContainText('still has products');
});

test('an employee sees assigned locations and products, without purchase prices', async ({
  page,
  browser,
}) => {
  await signUpOwner(page, 'Kigali Traders');
  await addLocation(page, 'Main shop', 'SHOP-1');
  await addLocation(page, 'Warehouse', 'WH-1');
  await addProduct(page, 'Rice', 'RICE-1');
  const email = uniqueEmail('eric');
  await invite(page, email, 'Employee');

  const context = await browser.newContext();
  const employee = await context.newPage();
  await employee.goto(await linkFromEmail(employee, email, 'Join Kigali Traders'));
  await fillNewAccount(employee, 'Eric Mugabo', 'Create account and join');
  await expect(employee.getByRole('heading', { name: 'Company profile' })).toBeVisible();
  await employee.goto('/locations');
  await expect(employee.getByText('No location is assigned to you yet.')).toBeVisible();

  await page.reload();
  await page.getByRole('button', { name: 'Edit Eric Mugabo' }).click();
  await page.getByLabel('Main shop').check();
  await expectUsablePage(page);
  await page.getByRole('button', { name: 'Save changes' }).click();
  await expect(page.getByText('Eric Mugabo is updated.')).toBeVisible();

  await employee.reload();
  await expect(employee.getByText('Main shop')).toBeVisible();
  await expect(employee.getByText('Warehouse', { exact: true })).toBeHidden();
  await employee.goto('/products');
  await employee.getByRole('link', { name: 'View Rice' }).click();
  await expect(employee.getByRole('heading', { name: 'Rice' })).toBeVisible();
  await expect(employee.getByText(/1,200\.5/)).toBeVisible();
  await expect(employee.getByText('Purchase price')).toBeHidden();
  await context.close();
});
