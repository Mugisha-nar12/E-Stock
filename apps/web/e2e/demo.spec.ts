import { execFile } from 'node:child_process';
import { resolve } from 'node:path';
import { promisify } from 'node:util';
import type { Page } from '@playwright/test';
import { expect, expectUsablePage, signIn, test } from './fixtures';

const SCRIPT = resolve(import.meta.dirname, '../../api/scripts/demo/create-demo.ts');
const DEMO_PASSWORD = 'umurava-demo';

/** Signs in, and opens the newest demo shop when there are several. */
async function openDemo(page: Page, email: string) {
  await page.goto('/sign-in');
  await signIn(page, email, DEMO_PASSWORD);
  const dashboard = page.getByRole('heading', { name: 'Dashboard' });
  const shops = page.getByRole('button', { name: /^Open Umurava/ });
  await expect(dashboard.or(shops.last())).toBeVisible();
  if (await shops.last().isVisible()) {
    await shops.last().click();
  }
  await expect(dashboard).toBeVisible();
}

test('the demo shop can be shown as docs/demo.md describes', async ({ page, browser, baseURL }, {
  project,
}) => {
  // Everyone in the demo has a fixed email address, so only one test at a time can make it.
  test.skip(project.name !== 'wide', 'The demo is the same at every size.');
  test.slow();
  await promisify(execFile)(process.execPath, [SCRIPT], {
    env: { ...process.env, WEB_ORIGIN: baseURL, API_PORT: '3000' },
  });

  await openDemo(page, 'owner@demo.test');
  await expect(page.getByRole('link', { name: 'LED bulb 9 W' })).toBeVisible();
  await expectUsablePage(page);

  const phone = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const employee = await phone.newPage();
  await openDemo(employee, 'employee@demo.test');
  await employee.goto('/sales/new');
  await employee.getByRole('button', { name: 'Add products' }).click();
  await employee.getByRole('button', { name: 'Add Milk powder 400 g', exact: true }).click();
  await employee.getByRole('button', { name: 'Done' }).click();
  await employee.getByLabel('Quantity').fill('20');
  await employee.getByRole('button', { name: 'Confirm sale' }).click();
  await expect(employee.getByText('There is not enough of this product')).toBeVisible();
  await employee.getByLabel('Quantity').fill('2');
  await employee.getByRole('button', { name: 'Confirm sale' }).click();
  await expect(employee.getByText('The sale is saved')).toBeVisible();

  await page.goto('/stock?search=MILK-400');
  await expect(page.getByText('5 tin', { exact: true })).toBeVisible();

  await page.goto('/transfers');
  await page.getByRole('link', { name: 'Open TR-3' }).click();
  await page.getByRole('button', { name: 'Approve' }).click();
  await expect(page.getByText('The transfer is approved.')).toBeVisible();
  await page.getByRole('button', { name: 'Send goods' }).click();
  await page.getByRole('button', { name: 'Send now' }).click();
  await expect(page.getByText('The goods are in transit.')).toBeVisible();

  await employee.goto('/transfers');
  await employee.getByRole('link', { name: 'Open TR-3' }).click();
  await employee.getByRole('button', { name: 'Receive goods' }).click();
  await employee.getByRole('button', { name: 'Add to stock' }).click();
  await expect(employee.getByText('The goods are added to the stock.')).toBeVisible();
  await phone.close();

  await page.goto('/reports/sales');
  const monthAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
  await page.getByLabel('From', { exact: true }).fill(monthAgo);
  await page.getByLabel('Show', { exact: true }).selectOption('Totals for each product');
  await expect(page.getByText('Rice 5 kg')).toBeVisible();
  await expectUsablePage(page);
});
