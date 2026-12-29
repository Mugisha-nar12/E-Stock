import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

const DESKTOP_MIN_WIDTH = 1024;

test('shows the live server and database status', async ({ page }) => {
  await page.goto('/');

  await expect(page.getByRole('heading', { level: 1, name: 'System status' })).toBeVisible();
  await expect(page.getByText('Working')).toHaveCount(2);
});

test('has no detectable accessibility problems and no sideways scrolling', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByText('Working')).toHaveCount(2);

  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations).toEqual([]);

  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBe(0);
});

test('offers navigation that suits the screen width', async ({ page, viewport }) => {
  await page.goto('/unknown-page');
  await expect(page.getByRole('heading', { name: 'Page not found' })).toBeVisible();

  const isDesktop = (viewport?.width ?? 0) >= DESKTOP_MIN_WIDTH;
  const openMenu = page.getByRole('button', { name: 'Open menu' });
  if (isDesktop) {
    await expect(openMenu).toBeHidden();
  } else {
    await openMenu.focus();
    await page.keyboard.press('Enter');
    await expect(page.getByRole('dialog', { name: 'Menu' })).toBeVisible();
  }

  await page.getByRole('link', { name: 'System status' }).click();

  await expect(page.getByRole('heading', { name: 'System status' })).toBeVisible();
  await expect(page.getByRole('dialog')).toBeHidden();
});
