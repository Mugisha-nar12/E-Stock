import { expect, expectUsablePage, invite, signUpOwner, test, uniqueEmail } from './fixtures';

const TABLET_MIN_WIDTH = 768;
const LAPTOP_MIN_WIDTH = 1024;

test('public pages fit the screen and are accessible', async ({ page }) => {
  const pages = [
    ['/sign-in', 'Sign in'],
    ['/sign-up', 'Create an account'],
    ['/forgot-password', 'Reset your password'],
    ['/reset-password#token=x', 'Choose a new password'],
    ['/sign-up/complete', 'This link is not complete'],
    ['/unknown-page', 'Page not found'],
  ] as const;
  for (const [path, heading] of pages) {
    await page.goto(path);
    await expect(page.getByRole('heading', { level: 1, name: heading })).toBeVisible();
    await expectUsablePage(page);
  }

  await page.goto('/status');
  await expect(page.getByText('Working')).toHaveCount(2);
  await expectUsablePage(page);
});

test('company pages fit the screen and are accessible', async ({ page }) => {
  await signUpOwner(page, 'A company with a very long name that has to fit on small phones Ltd');
  await expectUsablePage(page);

  await invite(page, uniqueEmail('a-long-address-that-has-to-wrap-on-a-phone'), 'Manager');
  await expectUsablePage(page);
  await page.getByRole('button', { name: 'Invite someone' }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await expectUsablePage(page);

  for (const [path, heading] of [
    ['/company', 'Company profile'],
    ['/companies', 'Your companies'],
    ['/companies/new', 'Create a company'],
    ['/account', 'Your account'],
  ] as const) {
    await page.goto(path);
    await expect(page.getByRole('heading', { level: 1, name: heading })).toBeVisible();
    await expectUsablePage(page);
  }
});

test('navigation suits the screen width and works with the keyboard', async ({
  page,
  viewport,
}) => {
  const width = viewport?.width ?? 0;
  await signUpOwner(page, 'Kigali Traders');

  const openMenu = page.getByRole('button', { name: 'Open menu' });
  const expandSidebar = page.getByRole('button', { name: 'Show menu labels' });
  const usersLink = page.getByRole('link', { name: 'Users' });

  if (width < TABLET_MIN_WIDTH) {
    await expect(usersLink).toBeHidden();
    await openMenu.focus();
    await page.keyboard.press('Enter');
    await expect(page.getByRole('dialog', { name: 'Menu' })).toBeVisible();
  } else {
    await expect(openMenu).toBeHidden();
  }

  if (width >= TABLET_MIN_WIDTH && width < LAPTOP_MIN_WIDTH) {
    const sidebar = page.getByRole('complementary');
    expect((await sidebar.boundingBox())?.width).toBeLessThan(80);
    await expandSidebar.focus();
    await page.keyboard.press('Enter');
    await expect.poll(async () => (await sidebar.boundingBox())?.width).toBeGreaterThan(200);
    await expectUsablePage(page);
  } else {
    await expect(expandSidebar).toBeHidden();
  }

  await usersLink.focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { level: 1, name: 'Users' })).toBeVisible();
  await expect(page.getByRole('dialog')).toBeHidden();
});
