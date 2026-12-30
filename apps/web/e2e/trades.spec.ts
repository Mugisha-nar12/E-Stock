import type { Page } from '@playwright/test';
import {
  addLocation,
  addProduct,
  expect,
  expectUsablePage,
  fillNewAccount,
  invite,
  linkFromEmail,
  signUpOwner,
  test,
  uniqueEmail,
} from './fixtures';

const SHOP = 'Main shop with quite a long name';

async function createBusiness(page: Page) {
  await signUpOwner(page, 'Kigali Traders');
  await addLocation(page, SHOP, 'SHOP-1');
  await addProduct(page, 'Rice', 'RICE-1');
}

async function addRice(page: Page, quantity: string) {
  await page.getByRole('button', { name: 'Add products' }).click();
  await page.getByRole('button', { name: 'Add Rice' }).click();
  await expect(page.getByRole('button', { name: 'Added' })).toBeDisabled();
  await page.getByRole('button', { name: 'Done' }).click();
  await page.getByLabel('Quantity').fill(quantity);
}

async function buyRice(page: Page, quantity: string) {
  await page.goto('/purchases/new');
  await addRice(page, quantity);
  await page.getByRole('button', { name: 'Confirm purchase' }).click();
  await expect(page.getByText('The purchase is saved')).toBeVisible();
}

test('an owner buys from a new supplier, sells, and cancels both', async ({ page }) => {
  await createBusiness(page);
  await page.goto('/purchases');
  await expect(page.getByText('There are no purchases yet.')).toBeVisible();
  await expectUsablePage(page);

  await page.getByRole('link', { name: 'New purchase' }).click();
  await page.getByRole('button', { name: 'New supplier' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Name').fill('Kigali Wholesale and Distribution Company');
  await expectUsablePage(page);
  await dialog.getByRole('button', { name: 'Add supplier' }).click();
  await expect(page.getByText('Kigali Wholesale and Distribution Company')).toBeVisible();
  await page.getByLabel('Supplier invoice number').fill('INV-7');
  await addRice(page, '10.5');
  await page.getByLabel('Purchase price').fill('950');
  await expect(page.getByRole('status').filter({ hasText: '9,975' })).toBeVisible();
  await expectUsablePage(page);
  await page.getByRole('button', { name: 'Confirm purchase' }).click();
  await expect(page.getByText('The purchase is saved')).toBeVisible();
  await expect(page.getByRole('heading', { level: 1, name: 'PU-1' })).toBeVisible();
  await expectUsablePage(page);

  await page.goto('/sales/new');
  await addRice(page, '20');
  await page.getByRole('button', { name: 'Confirm sale' }).click();
  await expect(page.getByText('There is not enough of this product')).toBeVisible();
  await expectUsablePage(page);
  await page.getByLabel('Quantity').fill('4');
  await page.getByRole('button', { name: 'Confirm sale' }).click();
  await expect(page.getByText('The sale is saved')).toBeVisible();

  await page.goto('/purchases');
  await expect(page.getByRole('link', { name: 'Open PU-1' })).toBeVisible();
  await expectUsablePage(page);
  await page.getByRole('link', { name: 'Open PU-1' }).click();
  await page.getByRole('button', { name: 'Cancel purchase' }).click();
  await page.getByLabel('Reason').fill('Wrong quantity');
  await page.getByRole('button', { name: 'Yes, cancel it' }).click();
  await expect(page.getByText('have already left the location')).toBeVisible();
  await expectUsablePage(page);

  await page.goto('/sales');
  await expect(page.getByRole('link', { name: 'Open SA-1' })).toBeVisible();
  await expectUsablePage(page);
  await page.getByRole('link', { name: 'Open SA-1' }).click();
  await page.getByRole('button', { name: 'Cancel sale' }).click();
  await page.getByLabel('Reason').fill('Customer changed their mind');
  await page.getByRole('button', { name: 'Yes, cancel it' }).click();
  await expect(page.getByText('The sale is cancelled')).toBeVisible();
  await expect(page.getByText('Customer changed their mind')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Cancel sale' })).toBeHidden();
  await expectUsablePage(page);

  await page.goto('/purchases');
  await page.getByRole('link', { name: 'Open PU-1' }).click();
  await page.getByRole('button', { name: 'Cancel purchase' }).click();
  await page.getByLabel('Reason').fill('Wrong quantity');
  await page.getByRole('button', { name: 'Yes, cancel it' }).click();
  await expect(page.getByText('The purchase is cancelled')).toBeVisible();

  await page.goto('/movements');
  await expect(page.getByText('1 to 4 of 4')).toBeVisible();
  await expect(page.getByRole('link', { name: 'PU-1' })).toHaveCount(2);
  await expect(page.getByRole('link', { name: 'SA-1' })).toHaveCount(2);
  await expect(page.getByRole('button', { name: /^Reverse/ })).toHaveCount(0);
  await expectUsablePage(page);
});

test('suppliers and customers are added, found and changed', async ({ page }) => {
  await signUpOwner(page, 'Kigali Traders');
  for (const [path, one] of [
    ['/suppliers', 'supplier'],
    ['/customers', 'customer'],
  ] as const) {
    await page.goto(path);
    await expect(page.getByText(`There are no ${one}s yet.`)).toBeVisible();
    await page.getByRole('button', { name: `Add ${one}` }).click();
    const dialog = page.getByRole('dialog');
    await dialog.getByLabel('Name').fill('Uwase');
    await dialog.getByLabel('Email address').fill('a-long-address-that-has-to-wrap@example.test');
    await dialog.getByRole('button', { name: `Add ${one}` }).click();
    await expect(page.getByText('Uwase is saved.')).toBeVisible();
    await expectUsablePage(page);

    await page.getByRole('button', { name: 'Edit Uwase' }).click();
    await dialog.getByLabel('Status').selectOption('Not in use');
    await dialog.getByRole('button', { name: 'Save changes' }).click();
    await expect(page.getByText(`There are no ${one}s yet.`)).toBeVisible();
    await page.getByLabel('Status').selectOption('Not in use');
    await expect(page.getByRole('button', { name: 'Edit Uwase' })).toBeVisible();
  }
});

test('an employee sells at the usual price and sees no costs', async ({ page, browser }) => {
  await createBusiness(page);
  await buyRice(page, '5');

  const email = uniqueEmail('eric');
  await invite(page, email, 'Employee');
  const context = await browser.newContext();
  const employee = await context.newPage();
  await employee.goto(await linkFromEmail(employee, email, 'Join Kigali Traders'));
  await fillNewAccount(employee, 'Eric Mugabo', 'Create account and join');
  await expect(employee.getByRole('heading', { name: 'Company profile' })).toBeVisible();
  await page.reload();
  await page.getByRole('button', { name: 'Edit Eric Mugabo' }).click();
  await page.getByLabel(SHOP).check();
  await page.getByRole('button', { name: 'Save changes' }).click();
  await expect(page.getByText('Eric Mugabo is updated.')).toBeVisible();

  await employee.goto('/sales/new');
  await addRice(employee, '2');
  await expect(employee.getByLabel('Selling price')).toHaveValue('1200.5');
  await expect(employee.getByLabel('Selling price')).not.toBeEditable();
  await expectUsablePage(employee);
  await employee.getByRole('button', { name: 'Confirm sale' }).click();
  await expect(employee.getByText('The sale is saved')).toBeVisible();
  await expect(employee.getByRole('button', { name: 'Cancel sale' })).toBeHidden();

  await employee.goto('/movements');
  await expect(employee.getByText('Ref. PU-1')).toBeVisible();
  await expect(employee.getByRole('link', { name: 'SA-1' })).toBeVisible();
  await employee.goto('/purchases');
  await expect(employee.getByText('You cannot open this page')).toBeVisible();
  await context.close();
});
