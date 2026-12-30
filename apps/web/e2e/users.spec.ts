import {
  createCompany,
  expect,
  fillNewAccount,
  invite,
  linkFromEmail,
  signIn,
  signUpOwner,
  test,
  uniqueEmail,
} from './fixtures';

test('an owner invites an employee, promotes them and removes their access', async ({
  page,
  browser,
}) => {
  await signUpOwner(page, 'Kigali Traders');
  const email = uniqueEmail('eric');
  await invite(page, email, 'Employee');

  const employeeContext = await browser.newContext();
  const employee = await employeeContext.newPage();
  await employee.goto(await linkFromEmail(employee, email, 'Join Kigali Traders'));
  await expect(employee.getByText('You are invited as Employee.')).toBeVisible();
  await fillNewAccount(employee, 'Eric Mugabo', 'Create account and join');
  await expect(employee.getByRole('heading', { name: 'Dashboard' })).toBeVisible();
  await employee.goto('/company');
  await expect(employee.getByText('Only an Owner can change these details.')).toBeVisible();
  await employee.goto('/users');
  await expect(employee.getByText('Your role does not allow this.')).toBeVisible();

  await page.reload();
  await page.getByRole('button', { name: 'Edit Eric Mugabo' }).click();
  await page.getByLabel('Role').selectOption('Owner');
  await page.getByRole('button', { name: 'Save changes' }).click();
  await expect(page.getByText('Eric Mugabo is updated.')).toBeVisible();
  await employee.reload();
  await expect(employee.getByRole('button', { name: 'Invite someone' })).toBeVisible();

  await page.getByRole('button', { name: 'Edit Eric Mugabo' }).click();
  await page.getByLabel('Can use this company').uncheck();
  await page.getByRole('button', { name: 'Save changes' }).click();
  await expect(page.getByText('No access')).toBeVisible();
  await employee.reload();
  await expect(employee.getByText('You are not in a company yet')).toBeVisible();
  await employeeContext.close();
});

test('a person with an account joins a second company and switches between both', async ({
  page,
  browser,
}) => {
  const email = await signUpOwner(page, 'First Company');

  const otherContext = await browser.newContext();
  const otherOwner = await otherContext.newPage();
  await signUpOwner(otherOwner, 'Second Company');
  await invite(otherOwner, email, 'Employee');
  const link = await linkFromEmail(otherOwner, email, 'Join Second Company');
  await otherContext.close();

  // Opened in a browser where nobody is signed in.
  const newContext = await browser.newContext();
  const person = await newContext.newPage();
  await person.goto(link);
  await person.getByRole('link', { name: 'Sign in to accept' }).click();
  await signIn(person, email);
  await person.getByRole('button', { name: 'Join company' }).click();
  await expect(person.getByText('How Second Company is doing now.')).toBeVisible();

  await person.getByRole('button', { name: /Switch company/ }).click();
  await person.getByRole('menuitemradio', { name: 'First Company' }).click();
  await expect(person.getByText('How First Company is doing now.')).toBeVisible();
  await person.goto('/company');
  await expect(person.getByRole('button', { name: 'Save changes' })).toBeVisible();
  await newContext.close();
});

test('an owner cancels an invitation', async ({ page }) => {
  await signUpOwner(page, 'Kigali Traders');
  const email = uniqueEmail('cancelled');
  await invite(page, email, 'Manager');
  const link = await linkFromEmail(page, email, 'Join Kigali Traders');

  await page.getByRole('button', { name: `Cancel the invitation to ${email}` }).click();
  await page.getByRole('button', { name: 'Cancel invitation' }).click();
  await expect(page.getByText('No one is waiting to join.')).toBeVisible();

  await page.goto(link);
  await expect(page.getByRole('alert')).toContainText('expired or was already used');
});

test('one person can own several companies', async ({ page }) => {
  await signUpOwner(page, 'First Company');
  await createCompany(page, 'Second Company');

  await page.goto('/companies');
  await page.getByRole('button', { name: 'Open First Company' }).click();

  await expect(page.getByText('How First Company is doing now.')).toBeVisible();
});
