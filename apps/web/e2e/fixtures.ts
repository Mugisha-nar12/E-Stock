import { randomInt, randomUUID } from 'node:crypto';
import AxeBuilder from '@axe-core/playwright';
import { test as base, expect, type Browser, type Page } from '@playwright/test';

export { expect };

export const PASSWORD = 'correct horse battery';

const INBOX_URL = 'http://localhost:8025/api/v1';

function randomAddress(): string {
  return `10.${String(randomInt(256))}.${String(randomInt(256))}.${String(randomInt(256))}`;
}

export const test = base.extend({
  /** Fails a test when the content security policy stops a part of the app. */
  page: async ({ page }, use) => {
    const blocked: string[] = [];
    page.on('console', (message) => {
      if (message.text().includes('Content Security Policy')) {
        blocked.push(message.text());
      }
    });
    await use(page);
    expect(blocked).toEqual([]);
  },
  /** Gives each test its own network address, because the API limits requests per address. */
  // Playwright reads the first parameter, so it must be a pattern even when nothing is needed.
  // eslint-disable-next-line no-empty-pattern
  extraHTTPHeaders: async ({}, use) => {
    await use({ 'X-Forwarded-For': randomAddress() });
  },
});

export function uniqueEmail(name: string): string {
  return `${name}-${randomUUID()}@example.test`;
}

/** Waits for an email in the local test inbox and returns the link inside it. */
export async function linkFromEmail(page: Page, email: string, subject: string): Promise<string> {
  let link: string | undefined;
  await expect(async () => {
    const query = encodeURIComponent(`to:"${email}" subject:"${subject}"`);
    const search = await page.request.get(`${INBOX_URL}/search?query=${query}`);
    const { messages } = (await search.json()) as { messages: { ID: string }[] };
    const message = await page.request.get(`${INBOX_URL}/message/${messages[0]?.ID ?? 'none'}`);
    const { Text } = (await message.json()) as { Text: string };
    link = /http\S+#token=\S+/.exec(Text)?.[0];
    expect(link).toBeDefined();
  }).toPass();
  return link ?? '';
}

export async function requestSignUp(page: Page, email: string): Promise<string> {
  await page.goto('/sign-up');
  await page.getByLabel('Email address').fill(email);
  await page.getByRole('button', { name: 'Send the link' }).click();
  await expect(page.getByRole('heading', { name: 'Check your email' })).toBeVisible();
  return linkFromEmail(page, email, 'Confirm your email address');
}

export async function fillNewAccount(page: Page, fullName: string, button: string) {
  await page.getByLabel('Full name').fill(fullName);
  await page.getByLabel('Password', { exact: true }).fill(PASSWORD);
  await page.getByRole('button', { name: button }).click();
}

export async function createCompany(page: Page, name: string) {
  await page.goto('/companies/new');
  await page.getByLabel('Company name').fill(name);
  await page.getByLabel('Currency').selectOption('RWF');
  await page.getByRole('button', { name: 'Create company' }).click();
  await expect(page.getByRole('heading', { name: `Set up ${name}` })).toBeVisible();
}

/** Creates an account and a company through the screens. Returns the email address. */
export async function signUpOwner(page: Page, companyName: string): Promise<string> {
  const email = uniqueEmail('owner');
  await page.goto(await requestSignUp(page, email));
  await fillNewAccount(page, 'Aline Uwase', 'Create account');
  await expect(page.getByText('You are not in a company yet')).toBeVisible();
  await createCompany(page, companyName);
  await page.getByRole('link', { name: 'Skip this for now' }).click();
  await expect(page.getByText(`How ${companyName} is doing now.`)).toBeVisible();
  return email;
}

export async function signIn(page: Page, email: string, password = PASSWORD) {
  await page.getByLabel('Email address').fill(email);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Sign in' }).click();
}

export async function signOut(page: Page) {
  await page.getByRole('button', { name: /^Your account/ }).click();
  await page.getByRole('menuitem', { name: 'Sign out' }).click();
  await expect(page.getByRole('heading', { name: 'Sign in' })).toBeVisible();
}

export async function invite(page: Page, email: string, role: 'Owner' | 'Manager' | 'Employee') {
  await page.goto('/users');
  await page.getByRole('button', { name: 'Invite someone' }).click();
  await page.getByLabel('Email address').fill(email);
  await page.getByLabel('Role').selectOption(role);
  await page.getByRole('button', { name: 'Send invitation' }).click();
  await expect(page.getByText(`We sent an invitation to ${email}.`)).toBeVisible();
}

/** Invites Eric Mugabo as an Employee of one location. Returns a page in a browser of their own. */
export async function addEmployee(page: Page, browser: Browser, location: string): Promise<Page> {
  const email = uniqueEmail('eric');
  await invite(page, email, 'Employee');
  // The accessibility check opens a page of its own, which only a full context allows.
  const employee = await (await browser.newContext()).newPage();
  await employee.goto(await linkFromEmail(employee, email, 'Join Kigali Traders'));
  await fillNewAccount(employee, 'Eric Mugabo', 'Create account and join');
  await expect(employee.getByRole('heading', { name: 'Dashboard' })).toBeVisible();

  await page.reload();
  await page.getByRole('button', { name: 'Edit Eric Mugabo' }).click();
  await page.getByLabel(location).check();
  await page.getByRole('button', { name: 'Save changes' }).click();
  await expect(page.getByText('Eric Mugabo is updated.')).toBeVisible();
  return employee;
}

export async function addLocation(page: Page, name: string, code: string) {
  await page.goto('/locations');
  await page.getByRole('button', { name: 'Add location' }).click();
  await page.getByLabel('Name').fill(name);
  await page.getByLabel('Code').fill(code);
  await page.getByRole('dialog').getByRole('button', { name: 'Add location' }).click();
  await expect(page.getByText(`${name} is saved.`)).toBeVisible();
}

export async function addProduct(page: Page, name: string, sku: string) {
  await page.goto('/products/new');
  await page.getByLabel('Name').fill(name);
  await page.getByLabel('SKU').fill(sku);
  await page.getByLabel('Unit').fill('kg');
  await page.getByLabel('Purchase price').fill('900');
  await page.getByLabel('Selling price').fill('1200.50');
  await page.getByRole('button', { name: 'Add product' }).click();
  await expect(page.getByText(`${name} is added.`)).toBeVisible();
}

/** Checks a page for accessibility problems and for content wider than the screen. */
export async function expectUsablePage(page: Page) {
  // A page is drawn after its code arrives, and an empty page says nothing about the real one.
  await expect(page.locator('h1')).toBeVisible();
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations).toEqual([]);

  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBe(0);
}
