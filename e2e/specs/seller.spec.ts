import { expect, test } from '@playwright/test';
import { registerFromHome } from '../support/accounts';
import {
  addAddressAtCheckout,
  addressText,
  addToCart,
  checkoutFromCart,
  goToPayStep,
  newPerson,
  paySuccessfully,
  type Address,
} from '../support/buying';
import { confirmDialog, openOrder, openSale } from '../support/orders';
import { fillWizardAndPublish, startSellingFirstTime, uniqueTitle } from '../support/selling';
import { searchFor, tick, toast } from '../support/ui';

const ASHEVILLE: Address = {
  street: '480 French Broad Ave',
  city: 'Asheville',
  state: 'NC',
  stateName: 'NC',
  zip: '28801',
};

test('a new seller lists, sells, ships and is paid, and the buyer’s review lands on their profile', async ({
  page,
  browser,
}, testInfo) => {
  const title = uniqueTitle('Shimano Sedona 2500 spinning reel');
  const reviewText = `Packed well and exactly as described ${Date.now().toString(36)}.`;
  const sellerPage = page;
  const main = sellerPage.getByRole('main');

  const seller = await test.step('a brand-new member starts selling', async () => {
    const member = await registerFromHome(sellerPage, 'seller');
    await startSellingFirstTime(sellerPage, 'profile');
    return member;
  });

  let listingPath = '';
  await test.step('the wizard takes photos, attributes and shipping, and publishes', async () => {
    listingPath = await fillWizardAndPublish(sellerPage, {
      title,
      priceDollars: '64.00',
      category: 'Reels',
      condition: /^Like New /,
      attributes: { type: 'Spinning', size: '2500', retrieve: 'Switchable' },
      delivery: { kind: 'ship', shippingDollars: '9.50' },
    });
    await expect(main.getByText('Shipping $9.50')).toBeVisible();
  });

  const buyerSide = await newPerson(browser, testInfo);
  const buyerPage = buyerSide.page;
  const buyerMain = buyerPage.getByRole('main');

  await test.step('the listing is public and searchable, with its attributes', async () => {
    await buyerPage.goto('/');
    await searchFor(buyerPage, title);
    await expect(buyerMain.getByRole('status').filter({ hasText: /^1 result$/ })).toBeVisible();
    await buyerMain.getByRole('link', { name: title }).click();
    await expect(buyerPage).toHaveURL(listingPath);
    await expect(buyerMain.getByRole('heading', { level: 1, name: title })).toBeVisible();
    // Product specs are a description list: each term is followed by its value.
    const specs = buyerMain.getByRole('region', { name: 'Product specs' });
    for (const [term, value] of [
      ['Condition', 'Like New'],
      ['Category', 'Reels'],
      ['Type', 'Spinning'],
      ['Size', '2500'],
      ['Retrieve', 'Switchable'],
    ]) {
      await expect(
        specs
          .getByRole('term')
          .filter({ hasText: new RegExp(`^${term}$`) })
          .locator('xpath=following-sibling::dd[1]'),
      ).toHaveText(value);
    }
    await expect(buyerMain.getByRole('img', { name: `${title} photo 2` })).toBeAttached();
  });

  const buyer = await test.step('a buyer signs up and buys it', async () => {
    const member = await registerFromHome(buyerPage, 'buyer');
    await buyerPage.goto(listingPath);
    await addToCart(buyerPage);
    await checkoutFromCart(buyerPage);
    await addAddressAtCheckout(buyerPage, ASHEVILLE);
    await goToPayStep(buyerPage);
    await paySuccessfully(buyerPage, '$73.50');
    return member;
  });

  await test.step('the seller is notified of the sale', async () => {
    await sellerPage.goto('/dashboard/notifications');
    await expect(main.getByRole('heading', { level: 1, name: 'Notifications' })).toBeVisible();
    await expect(
      main.getByRole('button', {
        name: new RegExp(`You made a sale ${title} sold for \\$64\\.00`),
      }),
    ).toBeVisible();
  });

  await test.step('the seller sees the ship-to address and the money held', async () => {
    const sale = await openSale(sellerPage, title, 'To do');
    await expect(sale.getByRole('heading', { name: `Ship it to ${buyer.fullName}` })).toBeVisible();
    await expect(sale.getByRole('region', { name: 'Ship to' })).toContainText(
      addressText(ASHEVILLE),
    );
    const money = sale.getByRole('region', { name: 'Your money' });
    await expect(money).toContainText(
      'Held by Nessi until you ship and the buyer confirms it arrived.',
    );
    // $64 item + $9.50 shipping − 6% of $64 ($3.84).
    await expect(money).toContainText(/You receive\s*\$69\.66/);
  });

  await test.step('the seller marks it shipped with a tracking number', async () => {
    await sellerPage.goto('/dashboard/sales');
    await main.getByRole('button', { name: `Ship ${title} to ${buyer.fullName}` }).click();
    const ship = sellerPage.getByRole('dialog', { name: 'Mark as shipped' });
    await expect(ship).toContainText(addressText(ASHEVILLE));
    await ship.getByRole('combobox', { name: 'Carrier' }).selectOption('USPS');
    await ship.getByRole('textbox', { name: 'Tracking number' }).fill('9400111899223344556677');
    await ship.getByRole('button', { name: 'Mark as shipped' }).click();
    await expect(toast(sellerPage, 'Marked as shipped')).toBeVisible();
    await expect(
      main
        .getByRole('navigation', { name: 'Sales status filter' })
        .getByRole('button', { name: 'With buyer 1' }),
    ).toBeVisible();
  });

  await test.step('the buyer sees it on its way, says it arrived, and accepts it', async () => {
    let order = await openOrder(buyerPage, title);
    await expect(order.getByRole('heading', { name: 'On its way' })).toBeVisible();
    await expect(order).toContainText(/Tracking\s*USPS/);
    await expect(
      order.getByRole('link', { name: '9400111899223344556677 (opens in a new tab)' }),
    ).toBeVisible();
    await order.getByRole('button', { name: 'It arrived', exact: true }).click();
    await expect(toast(buyerPage, 'Marked as arrived')).toBeVisible();
    await expect(order.getByRole('heading', { name: 'It arrived. Check it over' })).toBeVisible();
    await order.getByRole('button', { name: 'It’s as described', exact: true }).click();
    const confirm = confirmDialog(buyerPage, 'Pay the seller?');
    await expect(confirm).toContainText(
      `${seller.fullName} is paid now and the order is complete.`,
    );
    await confirm.getByRole('button', { name: 'Yes, it’s as described' }).click();
    await expect(confirm).toBeHidden();
    order = await openOrder(buyerPage, title, 'Complete');
    await expect(order.getByRole('heading', { name: 'How did it go?' })).toBeVisible();
  });

  await test.step('the seller’s money line reads released', async () => {
    const sale = await openSale(sellerPage, title, 'Completed');
    await expect(sale.getByRole('region', { name: 'Your money' })).toContainText(/released/i);
  });

  await test.step('the buyer leaves a five-star review', async () => {
    const order = await openOrder(buyerPage, title);
    await order.getByRole('button', { name: 'Leave a review' }).click();
    const form = buyerPage.getByRole('dialog', { name: `Review: ${title}` });
    await tick(form.getByRole('radio', { name: '5 stars, Excellent' }));
    await form.getByRole('textbox', { name: 'Your review (optional)' }).fill(reviewText);
    await form.getByRole('button', { name: 'Post review' }).click();
    await expect(toast(buyerPage, 'Review posted')).toBeVisible();
    await expect(form).toBeHidden();
  });

  await test.step('the review shows on the seller’s public profile', async () => {
    const guest = await newPerson(browser, testInfo);
    await guest.page.goto(listingPath);
    await guest.page.getByRole('main').getByRole('link', { name: 'View profile' }).click();
    await expect(
      guest.page.getByRole('main').getByRole('heading', { level: 1, name: seller.fullName }),
    ).toBeVisible();
    await expect(guest.page.getByRole('main')).toContainText(reviewText);
    await expect(guest.page.getByRole('main')).toContainText(buyer.firstName);
    await guest.context.close();
  });

  await buyerSide.context.close();
});
