import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { expect, test, type Page, type TestInfo } from '@playwright/test';
import { signIn } from '../support/accounts';
import { addToCart, newPerson } from '../support/buying';
import { confirmDialog, openOrder, openSale } from '../support/orders';
import { isPhone, pickPhotos, searchFor, settle, tick, toast } from '../support/ui';

/**
 * Walkthrough capture: the five journeys a team demo walks, as the seeded personas, with a
 * screenshot at every step. It is the rehearsal and the picture source for the walkthrough page in
 * one: a step that no longer works fails here before it fails in front of people.
 *
 * Run with `pnpm demo:capture` (resets the local database before each viewport, because the
 * journeys spend the seeded state: they buy, ship and review seeded items). Needs the seeds
 * `pnpm demo:reset` applies and a production build on :3001 with `NESSI_TEST_PAYMENTS=1`.
 *
 * Shots land in audit-captures/walkthrough/<phone|desktop>/<journey>/<nn>-<step>.png (git-ignored).
 */

const OUT = path.join(__dirname, '../../audit-captures/walkthrough');
const PASSWORD = 'password123'; // supabase/seeds/audit-density.sql; local only

const DANA = { email: 'dana@nessi.test', password: PASSWORD };
const PRIYA = { email: 'priya@nessi.test', password: PASSWORD };

const FUEGO = {
  path: '/listing/b0000011-0000-4000-8000-000000000011',
  title: 'Daiwa Fuego LT 2500',
};
const TFO = 'Temple Fork Outfitters Pro II 9ft 5wt';
/**
 * Real photographs for the listing the seller creates (the repo's own category tiles): the journey
 * suite's fixtures are flat color blocks, which is right for a test and wrong for a walkthrough.
 */
const LISTING_PHOTOS = ['reels.jpg', 'line.jpg'].map((file) =>
  path.join(__dirname, '../../public/categories', file),
);
/** Seeded order 01: Dana bought it from Priya, paid, waiting to ship. */
const CURADO_ORDER = 'Shimano Curado DC 150';

/** A numbered screenshot of what is on screen now, once motion has settled. */
function shooter(testInfo: TestInfo, journey: string) {
  const device = testInfo.project.name.replace('demo-', '');
  const dir = path.join(OUT, device, journey);
  mkdirSync(dir, { recursive: true });
  let n = 0;
  return async (page: Page, name: string) => {
    n += 1;
    await page.waitForTimeout(700);
    await page.screenshot({ path: path.join(dir, `${String(n).padStart(2, '0')}-${name}.png`) });
  };
}

async function scrollTo(page: Page, y: number) {
  await page.evaluate((top) => window.scrollTo({ top, behavior: 'instant' }), y);
  await page.waitForTimeout(400);
}

async function send(page: Page, text: string) {
  const compose = page.getByRole('form', { name: 'Compose Message' });
  await compose.getByRole('textbox', { name: 'Type a message' }).fill(text);
  await compose.getByRole('button', { name: 'Send Message' }).click();
}

async function openThreadWith(page: Page, otherName: string) {
  await page.goto('/dashboard/messages');
  await settle(page);
  await page
    .getByRole('main')
    .getByRole('link', { name: new RegExp(otherName) })
    .first()
    .click();
  await expect(page).toHaveURL(/\/dashboard\/messages\/[0-9a-f-]{36}/);
  await settle(page);
}

/** On the Pay step: choose "Payment Succeeds", pay whatever the total is, wait for the receipt. */
async function payTestPayment(page: Page) {
  const main = page.getByRole('main');
  await expect(main.getByRole('heading', { name: 'Test Payment' })).toBeVisible();
  await tick(main.getByRole('radio', { name: 'Payment Succeeds' }));
  await main.getByRole('button', { name: /^Pay \$[\d,.]+ \(test\)$/ }).click();
  await expect(page).toHaveURL(/\/checkout\/complete\?checkout=/, { timeout: 30_000 });
  await expect(main.getByRole('heading', { level: 1, name: 'Order Placed' })).toBeVisible({
    timeout: 30_000,
  });
}

test.describe.configure({ mode: 'serial' });

test('1. A guest browses: home, search, filters, category, listing, shop', async ({
  page,
}, testInfo) => {
  const shot = shooter(testInfo, '1-browse');
  const main = page.getByRole('main');

  await page.goto('/');
  await settle(page);
  await shot(page, 'home');
  await scrollTo(page, isPhone(page) ? 760 : 820);
  await shot(page, 'home-rows');

  await scrollTo(page, 0);
  await searchFor(page, 'reel');
  await settle(page);
  await shot(page, 'search-results');

  if (isPhone(page)) {
    await main.getByRole('button', { name: /^Filters/ }).click();
    const sheet = page.getByRole('dialog', { name: 'Filters' });
    await tick(sheet.getByRole('checkbox', { name: /^Like New/ }));
    await shot(page, 'filters');
    await sheet.getByRole('button', { name: /^Show/ }).click();
  } else {
    const rail = main.getByRole('region', { name: 'Filters' });
    if (!(await rail.isVisible())) await main.getByRole('button', { name: /^Filters/ }).click();
    await tick(rail.getByRole('checkbox', { name: /^Like New/ }));
  }
  await settle(page);
  await shot(page, 'search-filtered');

  await page.goto('/category/reels');
  await settle(page);
  await shot(page, 'category');

  await page.goto(FUEGO.path);
  await settle(page);
  await expect(main.getByRole('heading', { level: 1, name: FUEGO.title })).toBeVisible();
  await shot(page, 'listing');
  await main.getByRole('region', { name: 'Product Specs' }).scrollIntoViewIfNeeded();
  await shot(page, 'listing-details');

  await page.goto('/shop/ozark-bait-and-barrel');
  await settle(page);
  await shot(page, 'shop');

  await page.goto('/member/priya-nair');
  await settle(page);
  await shot(page, 'member');
});

test('2. A buyer purchases: cart, sign-in, address, review, pay, order', async ({
  page,
}, testInfo) => {
  const shot = shooter(testInfo, '2-buy');
  const main = page.getByRole('main');

  await page.goto(FUEGO.path);
  await addToCart(page);
  await shot(page, 'added-to-cart');

  await main.getByRole('link', { name: 'In Your Cart · View Cart' }).click();
  await expect(main.getByRole('heading', { level: 1, name: 'Your Cart' })).toBeVisible();
  await settle(page);
  await shot(page, 'cart-guest');

  await main.getByRole('button', { name: 'Sign In to Check Out' }).first().click();
  const dialog = page.getByRole('dialog', { name: 'Sign In to Check Out' });
  await expect(dialog).toContainText('Your cart stays right where it is.');
  await dialog.getByRole('textbox', { name: /^Email/ }).fill(DANA.email);
  await dialog.getByRole('textbox', { name: /^Password/ }).fill(DANA.password);
  await shot(page, 'sign-in-to-check-out');
  await dialog.getByRole('button', { name: 'Sign In' }).click();

  await expect(page).toHaveURL(/\/checkout/, { timeout: 30_000 });
  await expect(main.getByRole('group', { name: 'Ship To' })).toBeVisible();
  await settle(page);
  await shot(page, 'checkout-address');

  await main.getByRole('button', { name: 'Review Order' }).click();
  await expect(page).toHaveURL(/step=review/);
  await expect(main.getByRole('timer', { name: 'Time left on your hold' })).toBeVisible();
  await shot(page, 'checkout-review');

  await main.getByRole('button', { name: 'Continue to Payment' }).click();
  await expect(page).toHaveURL(/step=pay/);
  await expect(main.getByRole('heading', { name: 'Test Payment' })).toBeVisible();
  await tick(main.getByRole('radio', { name: 'Payment Succeeds' }));
  await shot(page, 'checkout-pay');

  await payTestPayment(page);
  await shot(page, 'order-placed');

  await main.getByRole('link', { name: 'View Your Orders' }).click();
  await expect(main.getByRole('heading', { level: 1, name: 'Your Orders' })).toBeVisible();
  await settle(page);
  await shot(page, 'orders');
  const row = main.getByRole('button', { name: FUEGO.title, exact: true });
  await expect(row).toHaveAccessibleDescription('Waiting to Ship');
  await row.click();
  await expect(page.getByRole('button', { name: 'Close Order Details' })).toBeVisible();
  await shot(page, 'order-waiting-to-ship');
});

test('3. A seller lists an item: sell page, six-step wizard, live listing', async ({
  page,
}, testInfo) => {
  const shot = shooter(testInfo, '3-sell');
  const main = page.getByRole('main');
  const title = 'Abu Garcia Ambassadeur 5500 C3';

  await page.goto('/sell');
  await settle(page);
  await shot(page, 'sell-landing');
  await signIn(page, DANA);
  await settle(page);

  await main
    .getByRole('button', { name: /^(Get Started|List Another Item|List an Item)$/ })
    .or(main.getByRole('link', { name: /^(Get Started|List Another Item|List an Item)$/ }))
    .first()
    .click();
  await expect(page).toHaveURL(/\/dashboard\/listings\/new/, { timeout: 30_000 });

  await expect(main.getByRole('heading', { level: 1, name: 'Photos' })).toBeVisible();
  await pickPhotos(page, main.getByRole('button', { name: /^Add photos/ }), LISTING_PHOTOS);
  await expect(main.getByRole('img', { name: 'Listing photo 2' })).toBeVisible({ timeout: 30_000 });
  await shot(page, 'wizard-photos');
  await main.getByRole('button', { name: 'Next' }).click();

  await expect(
    main.getByRole('heading', { level: 1, name: 'Category and Condition' }),
  ).toBeVisible();
  await tick(main.getByRole('radio', { name: 'Reels', exact: true }));
  await tick(main.getByRole('radio', { name: 'Like New', exact: true }));
  await scrollTo(page, 0);
  await shot(page, 'wizard-category');
  await main.getByRole('radio', { name: 'Like New', exact: true }).scrollIntoViewIfNeeded();
  await shot(page, 'wizard-condition');
  await main.getByRole('button', { name: 'Next' }).click();

  await expect(main.getByRole('heading', { level: 1, name: 'Details' })).toBeVisible();
  await main.getByRole('textbox', { name: /^Title/ }).fill(title);
  await main
    .getByRole('textbox', { name: /^Description/ })
    .fill(
      'Fished two seasons for pike. Smooth drag, no corrosion, comes with the box and the tool kit.',
    );
  await main.getByRole('combobox', { name: 'Type' }).selectOption('Baitcasting');
  await main.getByRole('textbox', { name: 'Size' }).fill('5500');
  await shot(page, 'wizard-details');
  await main.getByRole('button', { name: 'Next' }).click();

  await expect(main.getByRole('heading', { level: 1, name: 'Pricing' })).toBeVisible();
  await main.getByRole('textbox', { name: /^Price/ }).fill('120.00');
  await main.getByRole('button', { name: /^I'll Ship This Item/ }).click();
  await shot(page, 'wizard-pricing');
  await main.getByRole('button', { name: 'Next' }).click();

  await expect(main.getByRole('heading', { level: 1, name: 'Shipping' })).toBeVisible();
  await main.getByRole('spinbutton', { name: 'Weight in Pounds' }).fill('1');
  await main.getByRole('spinbutton', { name: 'Weight in Ounces' }).fill('4');
  // The buyer pays unless the seller offers free shipping: the switch starts off.
  await expect(main.getByRole('switch', { name: 'Offer Free Shipping' })).not.toBeChecked();
  await main.getByRole('textbox', { name: /^Shipping Price/ }).fill('9.00');
  await shot(page, 'wizard-shipping');
  await main.getByRole('button', { name: 'Next' }).click();

  await expect(main.getByRole('heading', { level: 1, name: 'Review' })).toBeVisible();
  await expect(
    main
      .getByRole('figure', { name: 'How Buyers Will See It' })
      .getByRole('heading', { name: title }),
  ).toBeVisible();
  await shot(page, 'wizard-review');
  await main.getByRole('button', { name: 'Publish Listing' }).click();

  await expect(page).toHaveURL(/\/listing\/[0-9a-f-]{36}$/, { timeout: 30_000 });
  await expect(toast(page, 'Listing Published')).toBeVisible();
  await shot(page, 'listing-live');

  await page.goto('/dashboard/listings');
  await settle(page);
  await shot(page, 'my-listings');
});

test('4. A seller fulfills: sale, ship, arrival, payout, review', async ({
  page,
  browser,
}, testInfo) => {
  const shot = shooter(testInfo, '4-fulfill');
  const sellerPage = page;
  const sellerMain = sellerPage.getByRole('main');
  const buyerSide = await newPerson(browser, testInfo);
  const buyerPage = buyerSide.page;

  await sellerPage.goto('/');
  await signIn(sellerPage, PRIYA);
  await sellerPage.goto('/dashboard');
  await settle(sellerPage);
  await shot(sellerPage, 'seller-hub');

  let sale = await openSale(sellerPage, CURADO_ORDER, 'To Do');
  await expect(sale.getByRole('heading', { name: 'Ship It to Dana Rivers' })).toBeVisible();
  await shot(sellerPage, 'sale-to-ship');

  await sellerPage.goto('/dashboard/sales');
  await settle(sellerPage);
  await sellerMain.getByRole('button', { name: `Ship ${CURADO_ORDER} to Dana Rivers` }).click();
  const ship = sellerPage.getByRole('dialog', { name: 'Mark as Shipped' });
  await ship.getByRole('combobox', { name: 'Carrier' }).selectOption('USPS');
  await ship.getByRole('textbox', { name: 'Tracking Number' }).fill('9400111899223344556677');
  await shot(sellerPage, 'mark-as-shipped');
  await ship.getByRole('button', { name: 'Mark as Shipped' }).click();
  await expect(toast(sellerPage, 'Marked as Shipped')).toBeVisible();
  await shot(sellerPage, 'shipped');

  await buyerPage.goto('/');
  await signIn(buyerPage, DANA);
  let order = await openOrder(buyerPage, CURADO_ORDER);
  await expect(order.getByRole('heading', { name: 'On Its Way' })).toBeVisible();
  await shot(buyerPage, 'order-on-its-way');

  await order.getByRole('button', { name: 'It Arrived', exact: true }).click();
  await expect(toast(buyerPage, 'Marked as Arrived')).toBeVisible();
  await expect(order.getByRole('heading', { name: 'It arrived. Check it over' })).toBeVisible();
  await shot(buyerPage, 'order-arrived');

  await order.getByRole('button', { name: 'It’s as Described', exact: true }).click();
  const confirm = confirmDialog(buyerPage, 'Pay the seller?');
  await expect(confirm).toBeVisible();
  await shot(buyerPage, 'pay-the-seller');
  await confirm.getByRole('button', { name: 'Yes, It’s as Described' }).click();
  await expect(confirm).toBeHidden();

  order = await openOrder(buyerPage, CURADO_ORDER, 'Complete');
  await expect(order.getByRole('heading', { name: 'How did it go?' })).toBeVisible();
  await shot(buyerPage, 'order-complete');

  await order.getByRole('button', { name: 'Leave a Review' }).click();
  const form = buyerPage.getByRole('dialog', { name: `Review: ${CURADO_ORDER}` });
  await tick(form.getByRole('radio', { name: '5 stars, Excellent' }));
  await form
    .getByRole('textbox', { name: 'Your Review (Optional)' })
    .fill(
      'Packed like it was glass and shipped the next morning. The reel is exactly as described.',
    );
  await shot(buyerPage, 'leave-a-review');
  await form.getByRole('button', { name: 'Post Review' }).click();
  await expect(toast(buyerPage, 'Review Posted')).toBeVisible();
  await expect(form).toBeHidden();

  sale = await openSale(sellerPage, CURADO_ORDER, 'Completed');
  await expect(sale.getByRole('region', { name: 'Your Money' })).toContainText(/released/i);
  await shot(sellerPage, 'sale-paid-out');

  await sellerPage.goto('/dashboard/payouts');
  await settle(sellerPage);
  await shot(sellerPage, 'payouts');

  await buyerPage.goto('/member/priya-nair');
  await settle(buyerPage);
  const review = buyerPage.getByRole('main').getByText('Packed like it was glass');
  await review.first().scrollIntoViewIfNeeded();
  await shot(buyerPage, 'review-on-profile');

  await buyerSide.context.close();
});

test('5. A conversation: message, offer, counter, accept, pay the agreed price', async ({
  page,
  browser,
}, testInfo) => {
  const shot = shooter(testInfo, '5-offer');
  const buyerPage = page;
  const buyerMain = buyerPage.getByRole('main');
  const sellerSide = await newPerson(browser, testInfo);
  const sellerPage = sellerSide.page;

  await buyerPage.goto('/');
  await signIn(buyerPage, DANA);
  await buyerPage.goto('/dashboard/messages');
  await settle(buyerPage);
  await shot(buyerPage, 'inbox');

  await openThreadWith(buyerPage, 'Priya');
  await shot(buyerPage, 'thread-open-offer');

  await send(buyerPage, 'Any wear on the cork? Text me at 406-555-0134 if photos are easier.');
  await expect(buyerPage.getByRole('log')).toContainText('We removed a phone number');
  await shot(buyerPage, 'phone-number-removed');

  await sellerPage.goto('/');
  await signIn(sellerPage, PRIYA);
  await openThreadWith(sellerPage, 'Dana');
  const sellerLog = sellerPage.getByRole('log');
  await expect(sellerLog).toContainText('$125.00');
  await shot(sellerPage, 'seller-sees-offer');

  await sellerLog.getByRole('button', { name: 'Counter' }).last().click();
  const counter = sellerPage.getByRole('dialog', { name: 'Counter-Offer' });
  await counter.getByRole('textbox', { name: 'Your Counter-Offer' }).fill('135.00');
  await shot(sellerPage, 'counter-offer');
  await counter.getByRole('button', { name: 'Send Counter-Offer' }).click();
  await expect(counter).toBeHidden();
  await expect(sellerLog).toContainText('$135.00');

  await openThreadWith(buyerPage, 'Priya');
  const buyerLog = buyerPage.getByRole('log');
  await expect(buyerLog).toContainText('$135.00');
  await shot(buyerPage, 'buyer-sees-counter');

  await buyerLog.getByRole('button', { name: 'Accept' }).last().click();
  const confirm = confirmDialog(buyerPage, `Accept $135.00 for ${TFO}?`);
  await expect(confirm).toBeVisible();
  await shot(buyerPage, 'accept-offer');
  await confirm.getByRole('button', { name: 'Accept Offer' }).click();
  await expect(confirm).toBeHidden();
  const checkout = buyerPage.getByRole('button', { name: 'Check Out at $135.00' }).first();
  await expect(checkout).toBeVisible();
  await shot(buyerPage, 'offer-accepted');

  await checkout.click();
  await expect(buyerPage).toHaveURL(/\/checkout/);
  await buyerMain.getByRole('button', { name: 'Review Order' }).click();
  await expect(buyerMain).toContainText('Your accepted offer');
  await shot(buyerPage, 'checkout-at-agreed-price');

  await buyerMain.getByRole('button', { name: 'Continue to Payment' }).click();
  await payTestPayment(buyerPage);

  await openThreadWith(buyerPage, 'Priya');
  await expect(buyerLog).toContainText('Bought at $135');
  await shot(buyerPage, 'thread-bought');

  await sellerPage.goto('/dashboard/notifications');
  await settle(sellerPage);
  await shot(sellerPage, 'seller-notifications');

  await sellerSide.context.close();
});

test('6. The design system: tokens and the real components', async ({ page }, testInfo) => {
  const shot = shooter(testInfo, '6-system');
  await page.goto('/dev/components');
  await settle(page);
  // The library only renders in a build made with `pnpm demo:build`.
  test.skip(
    await page.getByRole('heading', { level: 1, name: 'Not Available' }).isVisible(),
    'Component library is off in this build (use pnpm demo:build)',
  );
  for (const section of ['foundation', 'tokens', 'controls', 'feedback', 'commerce']) {
    await page.goto(`/dev/components#${section}`);
    await page.locator(`#${section}`).scrollIntoViewIfNeeded();
    await page.evaluate((id) => {
      const top = document.getElementById(id)!.getBoundingClientRect().top + window.scrollY;
      window.scrollTo({ top: Math.max(0, top - 96), behavior: 'instant' });
    }, section);
    await settle(page);
    await shot(page, section);
  }
});
