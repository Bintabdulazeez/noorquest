import { expect, type Page } from '@playwright/test';
import { createAdmin, createUser, serviceClient, type TestUser } from '../integration/helpers';

export { createAdmin, createUser, serviceClient };
export type { TestUser };

/** Sign in through the real login form. */
export async function login(page: Page, u: Pick<TestUser, 'email' | 'password'>, expectPath: RegExp = /\/(app|parent|admin)/) {
  await page.goto('/login');
  await page.getByLabel('Email').fill(u.email);
  await page.getByLabel('Password').fill(u.password);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page).toHaveURL(expectPath);
}

/** Fetch the most recent email sent to an address from the local Mailpit inbox. */
export async function latestEmail(to: string, tries = 20): Promise<{ html: string; text: string }> {
  const base = process.env.MAILPIT_URL ?? 'http://127.0.0.1:54324';
  for (let i = 0; i < tries; i++) {
    const res = await fetch(`${base}/api/v1/search?query=${encodeURIComponent(`to:"${to}"`)}`);
    const body = (await res.json()) as { messages: { ID: string }[] };
    if (body.messages?.length) {
      const msg = (await (await fetch(`${base}/api/v1/message/${body.messages[0].ID}`)).json()) as { HTML: string; Text: string };
      return { html: msg.HTML, text: msg.Text };
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error(`No email arrived for ${to}`);
}
