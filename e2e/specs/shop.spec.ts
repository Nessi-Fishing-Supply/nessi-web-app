import { expect, test, type Browser, type Page, type TestInfo } from '@playwright/test';
import { registerFromHome } from '../support/accounts';
import {
  addAddressAtCheckout,
  addToCart,
  checkoutFromCart,
  goToPayStep,
  newPerson,
  paySuccessfully,
} from '../support/buying';
import { escape } from '../support/orders';
import { toast } from '../support/ui';
import { fillWizardAndPublish, startSellingFirstTime, uniqueTitle } from '../support/selling';

/** From the account hub, act as `name` (a shop name, or the member's own name). */
async function actAs(page: Page, name: string) {
  await page.goto('/dashboard');
  const main = page.getByRole('main');
  await main.getByRole('button', { name: /^Acting as .* Switch$/ }).click();
  const sheet = page.getByRole('dialog', { name: 'Act as' });
  await expect(sheet).toBeVisible();
  const option = sheet
    .getByRole('listbox', { name: 'Act as' })
    .getByRole('option', { name: new RegExp(`^${escape(name)} (Personal profile|Shop)$`) });
  await option.click();
  await expect(option).toHaveAttribute('aria-selected', 'true');
  const done = sheet.getByRole('button', { name: 'Done' });
  if (await done.isVisible()) await done.click();
  await expect(sheet).toBeHidden();
  await expect(main.getByRole('button', { name: `Acting as ${name} Switch` })).toBeVisible();
}

/**
 * Shared setup, walked in the browser: a member creates a shop, lists as it, invites a second
 * member as a Contributor through the copyable link, who accepts and is held to that role.
 */
async function openShopWithTeammate(page: Page, browser: Browser, testInfo: TestInfo) {
  const ownerPage = page;
  const main = ownerPage.getByRole('main');
  const shopName = `E2E Tackle ${Date.now().toString(36)}${Math.floor(Math.random() * 1296).toString(36)}`;
  const title = uniqueTitle('Shop-listed Abu Garcia Revo SX');

  const owner = await test.step('a member creates a shop', async () => {
    const member = await registerFromHome(ownerPage, 'shopowner');
    await startSellingFirstTime(ownerPage, 'shop');
    await expect(main.getByRole('heading', { level: 1, name: 'Create your shop' })).toBeVisible();
    await main.getByRole('textbox', { name: 'Shop name' }).fill(shopName);
    await expect(main.getByRole('textbox', { name: 'Handle' })).not.toHaveValue('');
    await main.getByRole('textbox', { name: 'Description' }).fill('Tackle from the e2e suite.');
    await main.getByRole('button', { name: 'Create shop' }).click();
    await expect(toast(ownerPage, 'Shop created!')).toBeVisible();
    await expect(main.getByRole('heading', { level: 1, name: shopName })).toBeVisible();
    await expect(main.getByRole('button', { name: `Acting as ${shopName} Switch` })).toBeVisible();
    return member;
  });

  let listingPath = '';
  await test.step('the owner lists as the shop, and the listing is sold by the shop', async () => {
    await ownerPage.goto('/dashboard/listings/new');
    listingPath = await fillWizardAndPublish(ownerPage, {
      title,
      priceDollars: '150.00',
      delivery: { kind: 'ship', shippingDollars: '12.00' },
    });
    await expect(main).toContainText(shopName);
  });

  const teammate = await newPerson(browser, testInfo);
  const mate = await registerFromHome(teammate.page, 'shopmate');
  let inviteLink = '';

  await test.step('the owner invites a contributor and copies the invite link', async () => {
    await ownerPage.goto('/dashboard/shop/roles');
    const members = main.getByRole('region', { name: 'Members' });
    await members.getByRole('button', { name: 'Invite member' }).click();
    const invite = ownerPage.getByRole('dialog', { name: 'Invite a member to this shop' });
    await invite.getByRole('textbox', { name: 'Email address' }).fill(mate.email);
    await expect(invite.getByRole('combobox', { name: 'Role for invited member' })).toHaveValue(
      /.+/,
    );
    await expect(
      invite.getByRole('combobox', { name: 'Role for invited member' }).locator('option:checked'),
    ).toHaveText('Contributor');
    await invite.getByRole('button', { name: 'Send invite' }).click();
    // Locally no email is sent, so the app hands over the link to share.
    const share = ownerPage.getByRole('dialog', { name: 'Share the invite link' });
    await expect(share).toBeVisible();
    await share.getByRole('button', { name: 'Copy link' }).click();
    inviteLink = await share.getByRole('textbox', { name: 'Invite link' }).inputValue();
    expect(inviteLink).toMatch(/\/invite\/[0-9a-f-]{36}$/);
    await share.getByRole('button', { name: 'Done' }).click();
    await expect(
      main
        .getByRole('list', { name: 'Pending invitations' })
        .getByRole('listitem')
        .filter({ hasText: mate.email }),
    ).toContainText(/Contributor\s*Pending/);
  });

  await test.step('the invited member accepts and lands in the shop as a contributor', async () => {
    await teammate.page.goto(new URL(inviteLink).pathname);
    const tmMain = teammate.page.getByRole('main');
    await expect(tmMain).toContainText(shopName);
    await tmMain.getByRole('button', { name: /accept/i }).click();
    await expect(
      teammate.page
        .getByText(new RegExp(`(joined|welcome to|member of) ${escape(shopName)}`, 'i'))
        .first(),
    ).toBeVisible();
    await ownerPage.goto('/dashboard/shop/roles');
    await expect(
      main
        .getByRole('list', { name: 'Shop members' })
        .getByRole('listitem')
        .filter({ hasText: mate.fullName }),
    ).toContainText('Contributor');
  });

  await test.step('the contributor can list for the shop but cannot open its settings', async () => {
    await actAs(teammate.page, shopName);
    await teammate.page.goto('/dashboard/shop/settings');
    await expect(teammate.page.getByRole('main')).toContainText('Not part of your role');
    await teammate.page.goto('/dashboard/listings/new');
    await expect(
      teammate.page.getByRole('main').getByRole('heading', { level: 1, name: 'Photos' }),
    ).toBeVisible();
  });

  return { ownerPage, main, owner, teammate, mate, shopName, title, listingPath };
}

test('a member opens a shop, lists as it, adds a contributor, and a shop sale stays with the shop', async ({
  page,
  browser,
}, testInfo) => {
  const { main, ownerPage, owner, teammate, shopName, title, listingPath } =
    await openShopWithTeammate(page, browser, testInfo);

  await test.step('a buyer buys the shop’s listing', async () => {
    const buyer = await newPerson(browser, testInfo);
    await registerFromHome(buyer.page, 'shopbuyer');
    await buyer.page.goto(listingPath);
    await addToCart(buyer.page);
    await checkoutFromCart(buyer.page);
    await addAddressAtCheckout(buyer.page);
    await goToPayStep(buyer.page);
    await paySuccessfully(buyer.page, '$162.00');
    await expect(
      buyer.page.getByRole('main').getByRole('list', { name: 'Your new orders' }),
    ).toContainText(shopName);
    await buyer.context.close();
  });

  await test.step('the sale shows in the shop’s Sales and not in the member’s personal Sales', async () => {
    await actAs(ownerPage, shopName);
    await ownerPage.goto('/dashboard/sales');
    await expect(
      main.getByRole('button', { name: new RegExp(`^${escape(title)} `) }),
    ).toBeVisible();
    await actAs(ownerPage, owner.fullName);
    await ownerPage.goto('/dashboard/sales');
    await expect(main.getByRole('heading', { level: 1, name: 'Sales' })).toBeVisible();
    await expect(main.getByRole('button', { name: new RegExp(`^${escape(title)} `) })).toHaveCount(
      0,
    );
  });

  await teammate.context.close();
});

// The person asked to take over a shop hears about it in the app whether or not email is
// configured (locally there is no RESEND_API_KEY), and the owner always has the accept link to
// pass on. It used to sit pending: the email threw and the notification was never written.
test('the owner hands over the shop and it lands with exactly one owner', async ({
  page,
  browser,
}, testInfo) => {
  const { main, ownerPage, owner, teammate, mate, shopName } = await openShopWithTeammate(
    page,
    browser,
    testInfo,
  );

  await test.step('the owner transfers ownership; it lands with exactly one owner', async () => {
    await ownerPage.goto('/dashboard/shop/roles');
    await main.getByRole('button', { name: `Actions for ${mate.fullName}` }).click();
    await ownerPage.getByRole('menuitem', { name: 'Transfer ownership' }).click();
    const confirm = ownerPage.getByRole('dialog', { name: 'Confirm ownership transfer' });
    await confirm
      .getByRole('textbox', { name: 'Transfer confirmation phrase' })
      .fill(`Transfer Ownership to ${mate.fullName}`);
    await confirm.getByRole('button', { name: 'Send request' }).click();
    await expect(confirm).toBeHidden();
    // No email provider locally: the owner is told, and is handed the link to send themselves.
    await expect(main.getByRole('button', { name: 'Copy accept link' })).toBeVisible();

    await teammate.page.goto('/dashboard/notifications');
    await teammate.page
      .getByRole('main')
      .getByRole('button', { name: /^Shop ownership notification/ })
      .filter({ hasText: shopName })
      .first()
      .click();
    await expect(teammate.page).toHaveURL(/\/shop\/transfer\//);
    const transfer = teammate.page.getByRole('main');
    await expect(transfer.getByRole('heading', { level: 1, name: shopName })).toBeVisible();
    await transfer.getByRole('button', { name: 'Accept ownership' }).click();
    await expect(toast(teammate.page, `You now own ${shopName}`)).toBeVisible();
    await expect(teammate.page).toHaveURL(/\/dashboard$/);

    // The former owner is now a Manager, whose role does not include the member roster.
    await ownerPage.goto('/dashboard/shop/roles');
    await expect(
      main.getByRole('heading', { level: 2, name: 'Not part of your role' }),
    ).toBeVisible();

    // The new owner sees the roster: one Owner (them), and the former owner as a Manager.
    await actAs(teammate.page, shopName);
    await teammate.page.goto('/dashboard/shop/roles');
    const roster = teammate.page.getByRole('main').getByRole('list', { name: 'Shop members' });
    await expect(roster.getByRole('listitem').filter({ hasText: mate.fullName })).toContainText(
      'Owner',
    );
    await expect(roster.getByRole('listitem').filter({ hasText: owner.fullName })).toContainText(
      'Manager',
    );
    await expect(roster.getByRole('listitem').filter({ hasText: /Owner$/ })).toHaveCount(1);
  });

  await teammate.context.close();
});
