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

async function openStock(page: Page, product: string) {
  await page.goto('/stock');
  await page.getByRole('link', { name: `Open ${product}` }).click();
  await expect(page.getByRole('heading', { level: 1, name: product })).toBeVisible();
}

interface Entry {
  button: string;
  quantity: string;
  reason: string;
  submit: string;
}

async function enterStock(page: Page, { button, quantity, reason, submit }: Entry) {
  await page.getByRole('button', { name: button, exact: true }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel(/quantity/i).fill(quantity);
  await dialog.getByLabel('Reason').fill(reason);
  await dialog.getByRole('button', { name: submit }).click();
}

test('an owner records, corrects and reverses stock', async ({ page }) => {
  await signUpOwner(page, 'Kigali Traders');
  await addProduct(page, 'Rice', 'RICE-1');
  await openStock(page, 'Rice');
  await expect(page.getByText('Add a location first')).toBeVisible();
  await addLocation(page, 'Main shop with quite a long name', 'SHOP-1');

  await openStock(page, 'Rice');
  await page.getByRole('button', { name: 'Opening stock' }).click();
  await expectUsablePage(page);
  await page.getByRole('dialog').getByLabel('Quantity').fill('10.5');
  await page.getByRole('button', { name: 'Save opening stock' }).click();
  await expect(page.getByText('The opening stock is saved.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Opening stock' })).toBeHidden();

  await enterStock(page, {
    button: 'Stock out',
    quantity: '20',
    reason: 'Damaged',
    submit: 'Take from stock',
  });
  await expect(page.getByRole('alert')).toContainText('There is not enough stock');
  await page.getByRole('dialog').getByLabel('Quantity').fill('0.5');
  await page.getByRole('button', { name: 'Take from stock' }).click();
  await expect(page.getByText('The stock is taken out.')).toBeVisible();

  await enterStock(page, {
    button: 'Correct quantity',
    quantity: '8',
    reason: 'Monthly count',
    submit: 'Save count',
  });
  await expect(page.getByText('The quantity is corrected.')).toBeVisible();
  await expect(page.getByText('-2 kg')).toBeVisible();
  await expectUsablePage(page);

  await page.getByRole('button', { name: 'Reverse -2 kg of Rice' }).click();
  await expectUsablePage(page);
  await page.getByRole('dialog').getByLabel('Reason').fill('Counted the wrong shelf');
  await page.getByRole('button', { name: 'Reverse entry' }).click();
  await expect(page.getByText('The entry is reversed.')).toBeVisible();
  await expect(page.getByText('+2 kg')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Reverse -2 kg of Rice' })).toBeHidden();

  await page.goto('/stock');
  await expect(page.getByText('10 kg')).toBeVisible();
  await expectUsablePage(page);

  await page.goto('/movements');
  await expect(page.getByText('1 to 4 of 4')).toBeVisible();
  await expectUsablePage(page);
  await page.getByLabel('Kind of entry').selectOption('Correction');
  await expect(page.getByText('1 to 1 of 1')).toBeVisible();

  await page.goto('/activity');
  await expect(page.getByText('Reversed a stock entry')).toBeVisible();
  await expectUsablePage(page);
});

test('an employee records stock only at their own location', async ({ page, browser }) => {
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
  await openStock(employee, 'Rice');
  await expect(employee.getByText('No location is assigned to you yet.')).toBeVisible();

  await page.reload();
  await page.getByRole('button', { name: 'Edit Eric Mugabo' }).click();
  await page.getByLabel('Main shop').check();
  await page.getByRole('button', { name: 'Save changes' }).click();
  await expect(page.getByText('Eric Mugabo is updated.')).toBeVisible();

  await employee.reload();
  await expect(employee.getByRole('button', { name: 'Opening stock' })).toBeHidden();
  await enterStock(employee, {
    button: 'Stock in',
    quantity: '5',
    reason: 'Supplier',
    submit: 'Add to stock',
  });
  await expect(employee.getByText('The stock is added.')).toBeVisible();
  await expect(employee.getByText('+5 kg')).toBeVisible();
  await expect(employee.getByText('Warehouse')).toBeHidden();
  await expect(employee.getByRole('button', { name: /^Reverse/ })).toBeHidden();
  await employee.goto('/activity');
  await expect(employee.getByText('Your role does not allow this.')).toBeVisible();
  await context.close();
});
