import { expect, test, type Page } from '@playwright/test';
import {
  enterCode,
  expectSignedIn,
  openSignIn,
  registerFromHome,
  signIn,
} from '../support/accounts';
import { fillAddressDialog, newPerson, type Address } from '../support/buying';
import { newSale, shipSale } from '../support/journeys';
import { waitForAuthMail } from '../support/mail';
import { confirmDialog, openOrder, openSale } from '../support/orders';
import { tick } from '../support/ui';

const BOISE: Address = {
  street: '77 Harbor Ln',
  city: 'Boise',
  state: 'ID',
  stateName: 'ID',
  zip: '83702',
};
const BOISE_EDITED: Address = { ...BOISE, street: '79 Harbor Ln' };

async function signOut(page: Page) {
  await page.goto('/dashboard/account');
  await page.getByRole('main').getByRole('button', { name: 'Sign out' }).click();
  await expect(page.getByRole('banner').getByRole('button', { name: 'Sign in' })).toBeVisible();
}

async function openAccountSection(page: Page, name: string) {
  await page.goto('/dashboard/account');
  const main = page.getByRole('main');
  await expect(main.getByRole('heading', { level: 1, name: 'Your account' })).toBeVisible();
  const toggle = main.getByRole('button', { name, exact: true });
  if ((await toggle.getAttribute('aria-expanded')) !== 'true') await toggle.click();
  return main.getByRole('region', { name });
}

test('password reset by code, profile edit and address book', async ({ page }) => {
  const member = await registerFromHome(page, 'lifecycle');
  const main = page.getByRole('main');
  const newPassword = 'Ch4ngedPass';

  await test.step('reset the password with the emailed code and sign in with it', async () => {
    await signOut(page);
    await openSignIn(page);
    await page
      .getByRole('dialog', { name: 'Sign in' })
      .getByRole('button', { name: 'Reset your password' })
      .click();
    await expect(
      main.getByRole('heading', { level: 1, name: 'Reset your password' }),
    ).toBeVisible();
    await main.getByRole('textbox', { name: /^Email/ }).fill(member.email);
    const sentAfter = Date.now();
    await main.getByRole('button', { name: 'Send reset code' }).click();
    await expect(main.getByRole('heading', { level: 1, name: 'Check your email' })).toBeVisible();
    const mail = await waitForAuthMail(member.email, 'Reset your Nessi password', sentAfter);
    await enterCode(page, mail.code);
    await expect(main.getByRole('heading', { level: 1, name: 'Set a new password' })).toBeVisible();
    await main.getByRole('textbox', { name: /^New password/ }).fill(newPassword);
    await main.getByRole('textbox', { name: /^Confirm password/ }).fill(newPassword);
    await main.getByRole('button', { name: 'Update password' }).click();
    await expect(page.getByRole('status').filter({ hasText: 'Password updated' })).toBeVisible();
    await expect(page).toHaveURL(/\/$/);
    await expectSignedIn(page);

    await signOut(page);
    await signIn(page, { email: member.email, password: newPassword });
  });

  await test.step('edit the bio and see it on the public profile', async () => {
    const bio = `Drift boat guide on the Madison ${Date.now().toString(36)}.`;
    await page.goto('/dashboard/account');
    await main.getByRole('button', { name: 'Edit bio' }).click();
    await main.getByRole('textbox', { name: 'bio' }).fill(bio);
    await main.getByRole('textbox', { name: 'bio' }).press('Enter');
    await expect(main.getByRole('button', { name: 'Edit bio' })).toContainText(bio);
    await page.reload();
    await expect(main.getByRole('button', { name: 'Edit bio' })).toContainText(bio);
    await main.getByRole('link', { name: 'View public profile' }).click();
    await expect(main.getByRole('heading', { level: 1, name: member.fullName })).toBeVisible();
    await expect(main).toContainText(bio);
  });

  await test.step('add, edit and delete a shipping address', async () => {
    let section = await openAccountSection(page, 'Shipping addresses');
    await expect(section).toContainText('No saved addresses yet');
    await section.getByRole('button', { name: 'Add a new address' }).click();
    await fillAddressDialog(page, 'Add an address', BOISE);
    await expect(section).toContainText(BOISE.street);

    await section
      .getByRole('button', { name: /^Edit / })
      .first()
      .click();
    const edit = page
      .getByRole('dialog')
      .filter({ has: page.getByRole('button', { name: 'Save address' }) });
    await expect(edit.getByRole('textbox', { name: /^Street address/ })).toHaveValue(BOISE.street);
    await edit.getByRole('textbox', { name: /^Street address/ }).fill(BOISE_EDITED.street);
    await edit.getByRole('button', { name: 'Save address' }).click();
    await expect(edit).toBeHidden();
    section = await openAccountSection(page, 'Shipping addresses');
    await expect(section).toContainText(BOISE_EDITED.street);
    await expect(section).not.toContainText(BOISE.street);

    await section
      .getByRole('button', { name: /^Delete / })
      .first()
      .click();
    const ask = section.getByRole('group', { name: /^Delete .*\?$/ });
    await ask.getByRole('button', { name: /delete/i }).click();
    await expect(section).toContainText('No saved addresses yet');
  });
});

test('a member blocks another member', async ({ page, browser }, testInfo) => {
  const blocker = await registerFromHome(page, 'blocker');
  const other = await newPerson(browser, testInfo);
  const blocked = await registerFromHome(other.page, 'blocked');
  const main = page.getByRole('main');
  const slug = blocked.fullName.toLowerCase().replace(/\s+/g, '-');

  await page.goto(`/member/${slug}`);
  await expect(main.getByRole('heading', { level: 1, name: blocked.fullName })).toBeVisible();
  await main.getByRole('button', { name: /^Block/ }).click();
  const confirm = confirmDialog(page, `Block ${blocked.fullName}?`).or(
    page.getByRole('dialog').filter({ hasText: /block/i }),
  );
  await confirm
    .first()
    .getByRole('button', { name: /^Block/ })
    .click();
  await expect(main.getByRole('button', { name: /^Unblock/ })).toBeVisible();

  await page.goto('/dashboard/account/blocked-members');
  await expect(main).toContainText(blocked.fullName);

  // Blocking works both ways: the blocked member no longer reaches the blocker's profile at all.
  await other.page.goto(`/member/${blocker.fullName.toLowerCase().replace(/\s+/g, '-')}`);
  const otherMain = other.page.getByRole('main');
  await expect(otherMain).toContainText("There's no member at this address");
  await expect(otherMain.getByRole('heading', { level: 1, name: blocker.fullName })).toHaveCount(0);
  await expect(otherMain.getByRole('button', { name: /^Message/ })).toHaveCount(0);
  await other.context.close();
});

test('a problem report puts the order under review for both buyer and seller', async ({
  browser,
}, testInfo) => {
  const sale = await newSale(browser, testInfo, { titleBase: 'Report-test Penn Fierce reel' });
  await shipSale(sale);

  await test.step('the buyer reports a problem', async () => {
    const order = await openOrder(sale.buyerPage, sale.title, 'On its way');
    await order.getByRole('button', { name: 'Report a problem' }).click();
    const form = sale.buyerPage.getByRole('dialog', { name: 'Report a problem' });
    await tick(form.getByRole('radio').first());
    await form
      .getByRole('textbox', { name: /^Describe the problem/ })
      .fill('The spool arrived cracked and the handle is missing.');
    await form.getByRole('button', { name: 'Send report' }).click();
    await expect(
      sale.buyerPage.getByRole('status').filter({ hasText: 'Report sent' }),
    ).toBeVisible();
  });

  await test.step('buyer and seller both see "Under review"', async () => {
    const order = await openOrder(sale.buyerPage, sale.title, 'Under review');
    await expect(order.getByRole('heading', { name: 'Under review' })).toBeVisible();
    await sale.sellerPage.goto('/dashboard/sales');
    const sellerSale = await openSale(sale.sellerPage, sale.title, 'Under review');
    await expect(sellerSale).toContainText('Under review');
  });

  await sale.close();
});

test('account deletion is refused while an order is in flight and succeeds once it is finished', async ({
  page,
  browser,
}, testInfo) => {
  const member = await registerFromHome(page, 'deleteme');
  const sale = await newSale(browser, testInfo, {
    titleBase: 'Delete-test Okuma reel',
    buyer: { page, member },
  });
  const main = page.getByRole('main');

  await test.step('deletion is refused and the open order is named', async () => {
    await page.goto('/dashboard/account');
    await main.getByRole('button', { name: 'Delete account' }).click();
    await page
      .getByRole('dialog', { name: 'Delete your account?' })
      .getByRole('button', { name: 'Delete account' })
      .click();
    const blocked = page.getByRole('dialog').filter({ hasText: 'Finish these first' });
    await expect(blocked).toBeVisible();
    await expect(blocked.getByRole('link', { name: new RegExp(sale.title) })).toBeVisible();
    await blocked.getByRole('button').first().click();
  });

  await test.step('the order is finished', async () => {
    await shipSale(sale);
    const order = await openOrder(page, sale.title);
    await order.getByRole('button', { name: 'It arrived and it’s as described' }).click();
    const confirm = confirmDialog(page, 'Pay the seller?');
    await confirm.getByRole('button', { name: 'Yes, it’s as described' }).click();
    await expect(confirm).toBeHidden();
    await openOrder(page, sale.title, 'Complete');
  });

  await test.step('now deletion goes through and the account is gone', async () => {
    await page.goto('/dashboard/account');
    await main.getByRole('button', { name: 'Delete account' }).click();
    await page
      .getByRole('dialog', { name: 'Delete your account?' })
      .getByRole('button', { name: 'Delete account' })
      .click();
    await expect(page).toHaveURL(/\/(\?.*)?$/, { timeout: 30_000 });
    await expect(page.getByRole('banner').getByRole('button', { name: 'Sign in' })).toBeVisible();
    await openSignIn(page);
    const dialog = page.getByRole('dialog', { name: 'Sign in' });
    await dialog.getByRole('textbox', { name: /^Email/ }).fill(member.email);
    await dialog.getByRole('textbox', { name: /^Password/ }).fill(member.password);
    await dialog.getByRole('button', { name: 'Sign in' }).click();
    await expect(dialog.getByRole('alert')).toBeVisible();
  });

  await sale.close();
});
