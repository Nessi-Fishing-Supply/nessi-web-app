import { expect, test } from '@playwright/test';
import { completeRegistration, newMember, registerFromHome } from '../support/accounts';
import {
  addAddressAtCheckout,
  addressText,
  addToCart,
  BOZEMAN,
  newPerson,
  payWithTestOutcome,
} from '../support/buying';
import { detailPanel } from '../support/orders';
import { fillWizardAndPublish, startSellingFirstTime, uniqueTitle } from '../support/selling';
import { searchFor, toast } from '../support/ui';

test('a guest browses, searches, buys as a new member and sees the order waiting to ship', async ({
  page,
  browser,
}, testInfo) => {
  const title = uniqueTitle('Pflueger Trion 30 spinning reel');
  let listingPath = '';
  let sellerName = '';

  await test.step('setup: a seller lists a reel', async () => {
    const seller = await newPerson(browser, testInfo);
    const member = await registerFromHome(seller.page, 'seller');
    sellerName = member.fullName;
    await startSellingFirstTime(seller.page);
    listingPath = await fillWizardAndPublish(seller.page, {
      title,
      priceDollars: '48.00',
      delivery: { kind: 'ship', shippingDollars: '8.00' },
    });
    await seller.context.close();
  });

  const main = page.getByRole('main');

  await test.step('browse: the home page leads to all gear', async () => {
    await page.goto('/');
    await expect(
      main.getByRole('heading', { level: 1, name: 'Nessi — Buy and Sell Fishing Gear' }),
    ).toBeVisible();
    await page
      .getByRole('navigation', { name: 'Primary' })
      .getByRole('link', { name: 'Browse' })
      .click();
    await expect(page).toHaveURL(/\/search$/);
    await expect(main.getByRole('heading', { level: 1, name: 'Browse Gear' })).toBeVisible();
    await expect(main.getByRole('region', { name: 'Shop by Category' })).toBeVisible();
  });

  await test.step('search: the new listing is the one result for its title', async () => {
    await searchFor(page, title);
    await expect(
      main.getByRole('heading', { level: 1, name: `Results for “${title}”` }),
    ).toBeVisible();
    await expect(main.getByRole('heading', { level: 2, name: 'Results' })).toBeAttached();
    await expect(main.getByRole('status').filter({ hasText: /^1 result$/ })).toBeVisible();
    await main.getByRole('link', { name: title }).click();
  });

  await test.step('listing: title, price and shipping, then add to cart as a guest', async () => {
    await expect(page).toHaveURL(listingPath);
    await expect(main.getByRole('heading', { level: 1, name: title })).toBeVisible();
    // The first "$48" in the page is the listing's own price; similar items may repeat it.
    await expect(main.getByText('$48', { exact: true }).first()).toBeVisible();
    await expect(main.getByText('Shipping $8')).toBeVisible();
    await expect(page.getByRole('banner').getByRole('button', { name: 'Sign In' })).toBeVisible();
    await addToCart(page);
  });

  const buyer = newMember('buyer');

  await test.step('cart: the guest is asked to sign in to check out, and creates an account', async () => {
    await main.getByRole('link', { name: 'In Your Cart · View Cart' }).click();
    await expect(main.getByRole('heading', { level: 1, name: 'Your Cart' })).toBeVisible();
    await expect(main.getByRole('link', { name: title })).toBeVisible();
    await expect(main.getByRole('definition').filter({ hasText: '$56.00' }).first()).toBeVisible();
    await main.getByRole('button', { name: 'Sign In to Check Out' }).first().click();
    const dialog = page.getByRole('dialog', { name: 'Sign In to Check Out' });
    await expect(dialog).toContainText('Your cart stays right where it is.');
    await dialog.getByRole('button', { name: 'Create an Account' }).click();
    await completeRegistration(page, buyer);
    await expect(page).toHaveURL(/\/checkout$/);
    await expect(toast(page, 'Welcome to Nessi')).toBeVisible();
  });

  await test.step('address: a new address is added and chosen', async () => {
    await expect(main.getByRole('navigation', { name: 'Checkout Steps' })).toContainText(
      'Address, step 1 of 3 — you are here',
    );
    await addAddressAtCheckout(page, BOZEMAN);
    await main.getByRole('button', { name: 'Review Order' }).click();
  });

  await test.step('review: the address, the item and the seller are shown with the hold timer', async () => {
    await expect(page).toHaveURL(/step=review/);
    // Each step opens with a heading that takes focus, so a keyboard user keeps their place.
    await expect(
      main.getByRole('heading', { level: 2, name: 'Step 2 of 3: Review Your Order' }),
    ).toBeFocused();
    await expect(main.getByRole('region', { name: 'Shipping To' })).toContainText(
      addressText(BOZEMAN),
    );
    const items = main.getByRole('region', { name: `Items from ${sellerName}` });
    await expect(items.getByRole('link', { name: title })).toBeVisible();
    await expect(main.getByRole('timer', { name: 'Time left on your hold' })).toBeVisible();
    await main.getByRole('button', { name: 'Continue to Payment' }).click();
    await expect(page).toHaveURL(/step=pay/);
    await expect(main.getByRole('heading', { level: 2, name: 'Step 3 of 3: Pay' })).toBeFocused();
  });

  await test.step('pay: a declined card is explained and nothing is charged', async () => {
    await payWithTestOutcome(page, 'declined', '$56.00');
    const alert = main.getByRole('alert').filter({ hasText: 'Payment didn’t go through' });
    await expect(alert).toBeVisible();
    await expect(alert).toContainText('Your card was declined.');
    await expect(page).toHaveURL(/step=pay/);
  });

  await test.step('pay: the second attempt succeeds and the confirmation names the next step', async () => {
    await payWithTestOutcome(page, 'succeeds', '$56.00');
    await expect(page).toHaveURL(/\/checkout\/complete\?checkout=/, { timeout: 30_000 });
    await expect(main.getByRole('heading', { level: 1, name: 'Order Placed' })).toBeVisible({
      timeout: 30_000,
    });
    await expect(main).toContainText('You paid $56.00.');
    const orders = main.getByRole('list', { name: 'Your New Orders' });
    await expect(orders.getByRole('link', { name: title })).toBeVisible();
    await expect(orders).toContainText(`${sellerName} has been told to ship it.`);
    await expect(main.getByRole('region', { name: 'Shipping To' })).toContainText(BOZEMAN.street);
  });

  await test.step('orders: the order is listed as waiting to ship, and its detail says so', async () => {
    await main.getByRole('link', { name: 'View Your Orders' }).click();
    await expect(main.getByRole('heading', { level: 1, name: 'Your Orders' })).toBeVisible();
    const row = main.getByRole('button', { name: title, exact: true });
    await expect(row).toHaveAccessibleDescription('Waiting to Ship');
    const card = main
      .getByRole('article')
      .filter({ has: page.getByRole('button', { name: title, exact: true }) });
    await expect(card).toContainText('$56.00');
    await row.click();
    await expect(row).toHaveAttribute('aria-current', 'true');
    const detail = detailPanel(page, 'order');
    await expect(
      detail.getByRole('heading', { name: `Waiting for ${sellerName} to Ship` }),
    ).toBeVisible();
    await expect(detail).toContainText('You’ll see tracking here once it ships.');
    await expect(detail.getByRole('region', { name: 'What You Paid' })).toContainText('$56.00');
  });

  await test.step('the cart is empty after the purchase', async () => {
    await page.goto('/cart');
    await expect(main.getByRole('link', { name: title })).toHaveCount(0);
  });
});
