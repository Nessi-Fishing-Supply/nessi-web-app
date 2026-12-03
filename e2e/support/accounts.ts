import { expect, type Page } from '@playwright/test';
import { waitForAuthMail } from './mail';
import { settle, tick } from './ui';

/**
 * Every account the suite creates is `e2e-<role>-<stamp>@nessi.test` with first name "E2E", so
 * one `LIKE 'e2e-%@nessi.test'` finds all of them (see e2e/README.md for the cleanup SQL).
 */
export const PASSWORD = 'E2eJourney1';

export interface Member {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
  /** "E2E Seller4821" — the name other members see. */
  fullName: string;
}

let counter = 0;

export function newMember(role: string): Member {
  const stamp = `${Date.now().toString(36)}${(counter++).toString(36)}${Math.floor(
    Math.random() * 1296,
  ).toString(36)}`;
  // Last name doubles as a unique, human-readable handle in names, slugs and search.
  const lastName = `${role[0].toUpperCase()}${role.slice(1)}${stamp}`;
  return {
    email: `e2e-${role}-${stamp}@nessi.test`.toLowerCase(),
    password: PASSWORD,
    firstName: 'E2E',
    lastName,
    fullName: `E2E ${lastName}`,
  };
}

/** Types an 8-digit code into the OTP boxes (focus moves on by itself, as on a phone). */
export async function enterCode(page: Page, code: string) {
  const first = page.getByRole('textbox', { name: 'Verification code digit 1 of 8' });
  await first.click();
  await page.keyboard.type(code, { delay: 30 });
}

/**
 * Fills the open "Create an account" dialog, reads the emailed code and enters it. Leaves the
 * member signed in on whatever page they were on, with the dialog closed.
 */
export async function completeRegistration(page: Page, member: Member) {
  const dialog = page.getByRole('dialog', { name: 'Create an account' });
  await expect(dialog).toBeVisible();
  await dialog.getByRole('textbox', { name: /^First name/ }).fill(member.firstName);
  await dialog.getByRole('textbox', { name: /^Last name/ }).fill(member.lastName);
  await dialog.getByRole('textbox', { name: /^Email/ }).fill(member.email);
  await dialog.getByRole('textbox', { name: /^Password/ }).fill(member.password);
  await tick(dialog.getByRole('checkbox', { name: /I agree to the terms of service/ }));
  const sentAfter = Date.now();
  await dialog.getByRole('button', { name: 'Create account' }).click();

  const verify = page.getByRole('dialog', { name: 'Check your email' });
  await expect(verify).toBeVisible();
  await expect(verify).toContainText(`We sent an 8-digit code to ${member.email}`);
  const mail = await waitForAuthMail(member.email, 'Your Nessi code', sentAfter);
  await enterCode(page, mail.code);
  await expect(verify).toBeHidden({ timeout: 20_000 });
}

/** A brand-new member, registered through the sign-up dialog from the home page. */
export async function registerFromHome(page: Page, role: string): Promise<Member> {
  const member = newMember(role);
  await page.goto('/');
  await settle(page);
  await openSignIn(page);
  await page
    .getByRole('dialog', { name: 'Sign in' })
    .getByRole('button', { name: 'Create an account' })
    .click();
  await completeRegistration(page, member);
  await expectSignedIn(page);
  return member;
}

export async function openSignIn(page: Page) {
  await page.getByRole('banner').getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByRole('dialog', { name: 'Sign in' })).toBeVisible();
}

/** Signs in through the dialog, from the home page unless already on a page with the banner. */
export async function signIn(page: Page, member: Pick<Member, 'email' | 'password'>) {
  if (!page.url().startsWith('http')) await page.goto('/');
  await openSignIn(page);
  const dialog = page.getByRole('dialog', { name: 'Sign in' });
  await dialog.getByRole('textbox', { name: /^Email/ }).fill(member.email);
  await dialog.getByRole('textbox', { name: /^Password/ }).fill(member.password);
  await dialog.getByRole('button', { name: 'Sign in' }).click();
  await expect(dialog).toBeHidden({ timeout: 20_000 });
  await expectSignedIn(page);
}

/**
 * The banner shows the member's account control (a link below `lg`, a menu button at `lg`), so the
 * page knows who is signed in. Until then it shows a placeholder, and a member-only control on the
 * page still takes a tap as a guest's (see the fixme in offers-and-messaging.spec.ts).
 */
export async function expectSignedIn(page: Page) {
  const banner = page.getByRole('banner');
  await expect(banner.getByRole('button', { name: 'Sign in' })).toHaveCount(0);
  await expect(
    banner
      .getByRole('link', { name: /^Account/ })
      .or(banner.getByRole('button', { name: /^Account/ }))
      .filter({ visible: true }),
  ).toBeVisible();
}
