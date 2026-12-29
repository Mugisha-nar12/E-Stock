import { createCompany, expect, expectUsablePage, signUpOwner, test } from './fixtures';

test('a new company starts with suggestions for its kind of business', async ({ page }) => {
  await signUpOwner(page, 'First Company');
  await createCompany(page, 'Kigali Pharmacy');
  await expectUsablePage(page);

  await page.getByRole('button', { name: 'Pharmacy Matches your name' }).click();
  await expect(page.getByRole('heading', { name: 'Choose what to add' })).toBeVisible();
  await expectUsablePage(page);
  await page.getByLabel('Mother and baby').uncheck();
  await page.getByRole('button', { name: 'Add 8 items' }).click();

  await expect(page.getByText('6 new categories. 2 new locations.')).toBeVisible();
  await expectUsablePage(page);
  await page.getByRole('link', { name: 'See your categories' }).click();
  await expect(page.getByText('First aid')).toBeVisible();
  await expect(page.getByText('Mother and baby')).toBeHidden();
  await page.goto('/locations');
  await expect(page.getByText('PHARM-1')).toBeVisible();
});

test('an owner describes the business in their own words', async ({ page }) => {
  await signUpOwner(page, 'Uwase and Sons');
  await page.goto('/categories');
  await page.getByRole('link', { name: 'Get suggestions' }).click();

  await page.getByRole('button', { name: 'Suggest what to add' }).click();
  await expect(page.getByText('Fill in this field.')).toBeVisible();
  await page.getByLabel('What does your company do?').fill('We sell paint and cement.');
  await page.getByRole('button', { name: 'Suggest what to add' }).click();

  await expect(page.getByText('Hardware and building materials')).toBeVisible();
  await expect(page.getByLabel('Paint', { exact: false }).first()).toBeChecked();
});
