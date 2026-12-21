import { expect, test } from '@playwright/test';
import { createAdmin, createUser, login, serviceClient } from './fixtures';

test('an admin creates a category that learners can then see', async ({ page }) => {
  const admin = await createAdmin();
  await login(page, admin, /\/admin/);
  await expect(page.getByRole('heading', { name: 'Platform overview' })).toBeVisible();
  await page.getByRole('link', { name: 'Categories' }).first().click();
  await page.getByRole('button', { name: 'New category' }).click();
  const name = `Akhlaq ${Date.now() % 100000}`;
  await page.getByRole('textbox', { name: 'Name', exact: true }).fill(name);
  await page.getByLabel('Description').fill('Good character and manners.');
  await page.getByRole('button', { name: 'Save category' }).click();
  await expect(page.getByRole('heading', { name })).toBeVisible();

  const { data } = await serviceClient().from('categories').select('id, slug').eq('name', name).single();
  expect(data?.slug).toMatch(/^akhlaq-/);
  // Visible on the public catalogue.
  await page.goto('/');
  await expect(page.getByText(name).first()).toBeVisible();
  await serviceClient().from('categories').delete().eq('id', data!.id);
});

test('an admin writes a question, a reviewer-only flow gates it, and preview shows the key', async ({ page }) => {
  const admin = await createAdmin();
  await login(page, admin, /\/admin/);
  await page.goto('/admin/questions/new');
  await page.getByLabel('Prompt').fill('How many daily prayers are obligatory?');
  await page.getByRole('textbox', { name: 'Option 1', exact: true }).fill('Five');
  await page.getByRole('textbox', { name: 'Option 2', exact: true }).fill('Three');
  await page.getByRole('textbox', { name: 'Option 3', exact: true }).fill('Seven');
  await page.getByLabel('Explanation').fill('Five daily prayers are obligatory.');
  // Without a reference the question cannot be submitted for review.
  await page.getByRole('button', { name: 'Save & submit for review' }).click();
  await expect(page.getByText(/Add a source reference/).first()).toBeVisible();
  await expect(page).toHaveURL(/\/admin\/questions\/new$/);
  await page.getByLabel('Source reference').fill('Sahih al-Bukhari 46');
  await page.getByRole('button', { name: 'Save & submit for review' }).click();
  await expect(page).toHaveURL(/\/admin\/questions\/[0-9a-f-]{36}/);
  await expect(page.getByText('under review').first()).toBeVisible();
  await page.getByRole('button', { name: 'Show answer key' }).click();
  await expect(page.getByText('Sahih al-Bukhari 46').last()).toBeVisible();
  await page.getByRole('button', { name: 'Approve' }).click();
  await expect(page.getByText('approved').first()).toBeVisible();
  const id = page.url().split('/').pop()!;
  await serviceClient().from('questions').delete().eq('id', id);
});

test('a parent links a child with a one-time code and sees their progress', async ({ browser }) => {
  const child = await createUser({ display_name: 'Zaynab', age_group: 'ages-7-9', guardian_consent: true });
  const parent = await createUser({ display_name: 'Amina', account_type: 'parent' });

  const childCtx = await browser.newContext();
  const parentCtx = await browser.newContext();
  const childPage = await childCtx.newPage();
  await login(childPage, child, /\/app/);
  await childPage.goto('/app/settings');
  await childPage.getByRole('button', { name: /Create link code/ }).click();
  const code = (await childPage.getByTestId('link-code').textContent())!.trim();
  expect(code).toMatch(/^[A-HJ-NP-Z2-9]{8}$/);

  const parentPage = await parentCtx.newPage();
  await login(parentPage, parent, /\/parent/);
  await parentPage.getByRole('button', { name: 'Link a child' }).first().click();
  await parentPage.getByLabel('Link code').fill('WRONG123');
  await parentPage.getByRole('button', { name: 'Link account' }).click();
  await expect(parentPage.getByText(/not valid|expired/)).toBeVisible();
  await parentPage.getByLabel('Link code').fill(code);
  await parentPage.getByRole('button', { name: 'Link account' }).click();
  await expect(parentPage.getByRole('link', { name: /Zaynab/ })).toBeVisible();
  await parentPage.getByRole('link', { name: /Zaynab/ }).click();
  await expect(parentPage).toHaveURL(/\/parent\/child\//);
  await parentPage.screenshot({ path: 'test-results/parent-child.png', fullPage: true });

  // A parent cannot use the admin area either.
  await parentPage.goto('/admin');
  await expect(parentPage.getByText("This area isn't for your account")).toBeVisible();
  await childCtx.close();
  await parentCtx.close();
});
