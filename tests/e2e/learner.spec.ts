import { expect, test } from '@playwright/test';
import { createUser, latestEmail, login } from './fixtures';

test('landing page shows live categories and has no console errors @mobile', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !/favicon|Failed to load resource.*sw\.js/.test(m.text())) errors.push(m.text()); });
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  for (const name of ['Tajweed', 'Hadith', 'Seerah']) await expect(page.getByText(name, { exact: false }).first()).toBeVisible();
  await expect(page.getByRole('link', { name: /create.*account|get started|start learning/i }).first()).toBeVisible();
  expect(errors).toEqual([]);
});

test('a learner registers, confirms their email and reaches the dashboard', async ({ page }) => {
  const email = `e2e${Date.now()}@example.test`;
  await page.goto('/register');
  await page.getByLabel('First name or nickname').fill('Maryam');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill('Learn1ng!rocks');
  await page.getByLabel('Age group').selectOption('ages-7-9');
  await page.getByLabel('Parent or guardian consent').click();
  await page.getByLabel('Accept terms').click();
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page).toHaveURL(/verify-email/);

  // Unconfirmed accounts cannot sign in.
  await page.goto('/login');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill('Learn1ng!rocks');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByRole('alert')).toContainText(/confirm|verify/i);

  const mail = await latestEmail(email);
  const link = mail.html.match(/href="([^"]+verify[^"]+)"/)?.[1]?.replace(/&amp;/g, '&');
  expect(link).toBeTruthy();
  await page.goto(link!);
  await expect(page).toHaveURL(/\/app$/, { timeout: 20_000 });
  await expect(page.getByText(/Maryam/).first()).toBeVisible();
});

test('a learner takes a quiz, submits once and sees a detailed results page', async ({ page }) => {
  const u = await createUser({ display_name: 'Yusuf', age_group: 'ages-10-12' });
  await login(page, u, /\/app/);
  await page.goto('/app/categories');
  await page.getByRole('link', { name: /Seerah/ }).first().click();
  await page.getByRole('listitem').filter({ has: page.getByRole('heading', { name: /Early Life of the Prophet/ }) }).getByRole('link', { name: 'Start quiz' }).click();
  await page.getByRole('button', { name: /Start quiz/ }).click();
  await expect(page).toHaveURL(/\/app\/play\//);

  // Answer every question with the first available choice.
  for (let i = 0; i < 30; i++) {
    const radio = page.getByRole('radio').first();
    const checkbox = page.getByRole('checkbox').first();
    const text = page.getByRole('textbox').first();
    if (await radio.isVisible().catch(() => false)) await radio.click();
    else if (await checkbox.isVisible().catch(() => false)) await checkbox.click();
    else if (await text.isVisible().catch(() => false)) await text.fill('answer');
    const submit = page.getByRole('button', { name: 'Submit quiz' });
    if (await submit.isVisible()) { await submit.click(); break; }
    await page.getByRole('button', { name: /^Next/ }).click();
  }
  const confirm = page.getByRole('button', { name: 'Submit now' });
  if (await confirm.isVisible().catch(() => false)) await confirm.click();
  await expect(page).toHaveURL(/\/app\/results\//, { timeout: 20_000 });
  await expect(page.getByText(/%/).first()).toBeVisible();
  await expect(page.getByRole('button', { name: /try again/i }).or(page.getByRole('link', { name: /try again/i })).first()).toBeVisible();
  // Results include explanations and references.
  await expect(page.getByText('Source:').first()).toBeVisible();
  await page.screenshot({ path: 'test-results/results-page.png', fullPage: true });

  // Going back to the player for a submitted attempt shows results, never a second submission.
  const attemptId = page.url().split('/').pop();
  await page.goto(`/app/play/${attemptId}`);
  await expect(page).toHaveURL(new RegExp(`/app/results/${attemptId}`));
});

test('students cannot open the admin area', async ({ page }) => {
  const u = await createUser({ display_name: 'Ali' });
  await login(page, u, /\/app/);
  for (const path of ['/admin', '/admin/users', '/admin/questions', '/parent']) {
    await page.goto(path);
    await expect(page.getByText("This area isn't for your account")).toBeVisible();
  }
});
