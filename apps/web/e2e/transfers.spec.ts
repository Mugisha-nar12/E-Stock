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

/** A company with 20 kg of rice in the warehouse, and an empty shop. */
async function createBusiness(page: Page) {
  await signUpOwner(page, 'Kigali Traders');
  await addLocation(page, 'Gikondo warehouse', 'WH-1');
  await addLocation(page, 'Main shop with quite a long name', 'SHOP-1');
  await addProduct(page, 'Rice', 'RICE-1');
  await page.goto('/stock');
  await page.getByRole('link', { name: 'Open Rice' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Rice' })).toBeVisible();
  await page.getByRole('button', { name: 'Opening stock' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Location').selectOption('Gikondo warehouse');
  await dialog.getByLabel('Quantity').fill('20');
  await dialog.getByRole('button', { name: 'Save opening stock' }).click();
  await expect(page.getByText('The opening stock is saved.')).toBeVisible();
}

async function askForRice(page: Page, quantity: string) {
  await page.goto('/transfers/new');
  await page.getByLabel('From').selectOption('Gikondo warehouse');
  await page.getByLabel('To', { exact: true }).selectOption('Main shop with quite a long name');
  await page.getByRole('button', { name: 'Add products' }).click();
  await page.getByRole('button', { name: 'Add Rice' }).click();
  await expect(page.getByRole('button', { name: 'Added' })).toBeDisabled();
  await expectUsablePage(page);
  await page.getByRole('button', { name: 'Done' }).click();
  await page.getByLabel('Rice', { exact: true }).fill(quantity);
  await page.getByRole('button', { name: 'Save transfer' }).click();
}

test('an owner moves stock and records what is missing', async ({ page }) => {
  await createBusiness(page);
  await page.goto('/transfers');
  await expect(page.getByText('There are no transfers yet.')).toBeVisible();

  await askForRice(page, '25');
  await expect(page.getByText('There is not enough of this product')).toBeVisible();
  await expectUsablePage(page);
  await page.getByLabel('Rice', { exact: true }).fill('5.5');
  await page.getByRole('button', { name: 'Save transfer' }).click();
  await expect(page.getByText('The transfer is saved.')).toBeVisible();
  await expect(page.getByRole('heading', { level: 1, name: 'TR-1' })).toBeVisible();

  await page.getByRole('button', { name: 'Send goods' }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await expectUsablePage(page);
  await page.getByRole('button', { name: 'Send now' }).click();
  await expect(page.getByText('The goods are in transit.')).toBeVisible();

  await page.goto('/stock');
  await expect(page.getByText('14.5 kg')).toBeVisible();
  await expect(page.getByText('5.5 kg in transit')).toBeVisible();
  await expectUsablePage(page);

  await page.goto('/transfers');
  await page.getByRole('link', { name: 'Open TR-1' }).click();
  await page.getByRole('button', { name: 'Receive goods' }).click();
  await page.getByRole('dialog').getByLabel('Rice').fill('5');
  await page.getByRole('button', { name: 'Add to stock' }).click();
  await expect(page.getByText('Fill in this field.')).toBeVisible();
  await expectUsablePage(page);
  await page.getByLabel('Why are goods missing?').fill('A bag broke');
  await page.getByRole('button', { name: 'Add to stock' }).click();
  await expect(page.getByText('The goods are added to the stock.')).toBeVisible();
  await expect(page.getByText('0.5 kg', { exact: true })).toBeVisible();
  await expect(page.getByText('A bag broke')).toBeVisible();
  await expectUsablePage(page);

  await page.goto('/movements');
  await expect(page.getByText('1 to 3 of 3')).toBeVisible();
  await expect(page.getByRole('link', { name: 'TR-1' })).toHaveCount(2);
  await expect(page.getByRole('button', { name: /^Reverse/ })).toHaveCount(1);
  await expectUsablePage(page);
});

test('an employee asks, and the owner approves when the company wants it', async ({
  page,
  browser,
}) => {
  await createBusiness(page);
  await page.goto('/company');
  await page.getByLabel('Approve transfers from Employees').check();
  await expectUsablePage(page);
  await page.getByRole('button', { name: 'Save transfer setting' }).click();
  await expect(page.getByText('Your changes are saved.')).toBeVisible();

  const email = uniqueEmail('eric');
  await invite(page, email, 'Employee');
  const context = await browser.newContext();
  const employee = await context.newPage();
  await employee.goto(await linkFromEmail(employee, email, 'Join Kigali Traders'));
  await fillNewAccount(employee, 'Eric Mugabo', 'Create account and join');
  await expect(employee.getByRole('heading', { name: 'Dashboard' })).toBeVisible();
  await employee.goto('/company');
  await expect(employee.getByText('An Owner or Manager must approve')).toBeVisible();
  await page.reload();
  await page.getByRole('button', { name: 'Edit Eric Mugabo' }).click();
  await page.getByLabel('Main shop with quite a long name').check();
  await page.getByRole('button', { name: 'Save changes' }).click();
  await expect(page.getByText('Eric Mugabo is updated.')).toBeVisible();

  await askForRice(employee, '4');
  await expect(employee.getByText('Waiting for approval')).toBeVisible();
  await expect(employee.getByRole('button', { name: 'Approve' })).toBeHidden();

  await page.goto('/transfers?status=PENDING_APPROVAL');
  await expect(page.getByRole('link', { name: 'Open TR-1' })).toBeVisible();
  await expectUsablePage(page);
  await page.getByRole('link', { name: 'Open TR-1' }).click();
  await page.getByRole('button', { name: 'Reject' }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await expectUsablePage(page);
  await page.getByRole('button', { name: 'Close' }).click();
  await page.getByRole('button', { name: 'Approve' }).click();
  await expect(page.getByText('The transfer is approved.')).toBeVisible();
  await page.getByRole('button', { name: 'Send goods' }).click();
  await page.getByRole('button', { name: 'Send now' }).click();
  await expect(page.getByText('The goods are in transit.')).toBeVisible();

  await employee.reload();
  await employee.getByRole('button', { name: 'Receive goods' }).click();
  await employee.getByRole('button', { name: 'Add to stock' }).click();
  await expect(employee.getByText('The goods are added to the stock.')).toBeVisible();
  await context.close();
});
