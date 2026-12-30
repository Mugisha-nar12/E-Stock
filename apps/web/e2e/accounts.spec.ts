import {
  expect,
  linkFromEmail,
  PASSWORD,
  requestSignUp,
  signIn,
  signOut,
  signUpOwner,
  test,
} from './fixtures';

const NEW_PASSWORD = 'a different long password';

test('a new owner signs up, sets up a company and comes back later', async ({ page }) => {
  const email = await signUpOwner(page, 'Kigali Traders');

  await page.goto('/company');
  await page.getByLabel('Phone').fill('+250 788 000 000');
  await page.getByRole('button', { name: 'Save changes' }).click();
  await expect(page.getByText('Your changes are saved.')).toBeVisible();

  await signOut(page);
  await signIn(page, email);

  // Signing in returns to the page that was open.
  await expect(page.getByLabel('Phone')).toHaveValue('+250 788 000 000');
});

test('a forgotten password can be replaced', async ({ page }) => {
  const email = await signUpOwner(page, 'Kigali Traders');
  await signOut(page);

  await page.getByRole('link', { name: 'Forgot your password?' }).click();
  await expect(page.getByRole('heading', { name: 'Reset your password' })).toBeVisible();
  await page.getByLabel('Email address').fill(email);
  await page.getByRole('button', { name: 'Send the link' }).click();
  await page.goto(await linkFromEmail(page, email, 'Reset your E-Stock password'));
  await page.getByLabel('New password').fill(NEW_PASSWORD);
  await page.getByRole('button', { name: 'Save new password' }).click();
  await expect(page.getByRole('heading', { name: 'Your password is changed' })).toBeVisible();

  await page.getByRole('link', { name: 'Sign in' }).click();
  await expect(page.getByRole('heading', { name: 'Sign in' })).toBeVisible();
  await signIn(page, email, PASSWORD);
  await expect(page.getByRole('alert')).toContainText('not correct');
  await signIn(page, email, NEW_PASSWORD);
  await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible();
});

test('a used link explains itself', async ({ page }) => {
  const link = await requestSignUp(
    page,
    `used-${String(Date.now())}-${test.info().project.name}@example.test`,
  );
  for (const outcome of ['You are not in a company yet', 'already used']) {
    await page.goto('about:blank');
    await page.goto(link);
    await page.getByLabel('Full name').fill('Aline Uwase');
    await page.getByLabel('Password', { exact: true }).fill(PASSWORD);
    await page.getByRole('button', { name: 'Create account' }).click();
    await expect(page.getByText(outcome)).toBeVisible();
  }
});

test('signing out in one tab signs out the others', async ({ page, context }) => {
  await signUpOwner(page, 'Kigali Traders');
  const otherTab = await context.newPage();
  await otherTab.goto('/account');
  await expect(otherTab.getByRole('heading', { name: 'Your account' })).toBeVisible();

  await signOut(page);

  await expect(otherTab.getByRole('heading', { name: 'Sign in' })).toBeVisible();
});
