import { expect, test, type Browser, type Page, type TestInfo } from '@playwright/test';
import { expectSignedIn, registerFromHome } from '../support/accounts';
import { addAddressAtCheckout, newPerson, paySuccessfully } from '../support/buying';
import { confirmDialog } from '../support/orders';
import { fillWizardAndPublish, startSellingFirstTime, uniqueTitle } from '../support/selling';

/** The conversation log of the open thread. */
function log(page: Page) {
  return page.getByRole('log');
}

async function openThreadWith(page: Page, otherName: string) {
  await page.goto('/dashboard/messages');
  await page
    .getByRole('main')
    .getByRole('link', { name: new RegExp(otherName) })
    .first()
    .click();
  await expect(page).toHaveURL(/\/dashboard\/messages\/[0-9a-f-]{36}/);
}

async function send(page: Page, text: string) {
  const compose = page.getByRole('form', { name: 'Compose message' });
  await compose.getByRole('textbox', { name: 'Type a message' }).fill(text);
  await compose.getByRole('button', { name: 'Send message' }).click();
}

/**
 * The shared journey: list at $100 → message (phone number redacted) → offer $75 → counter $85 →
 * accept → check out and pay $95 ($85 + $10 shipping). Leaves both people signed in.
 */
async function negotiateAndBuy(page: Page, browser: Browser, testInfo: TestInfo) {
  const title = uniqueTitle('Daiwa BG 4000 spinning reel');
  const sellerPage = page;

  const seller = await test.step('a seller lists a reel at $100', async () => {
    const member = await registerFromHome(sellerPage, 'offerseller');
    await startSellingFirstTime(sellerPage);
    return member;
  });
  const listingPath = await fillWizardAndPublish(sellerPage, {
    title,
    priceDollars: '100.00',
    delivery: { kind: 'ship', shippingDollars: '10.00' },
  });

  const buyerSide = await newPerson(browser, testInfo);
  const buyerPage = buyerSide.page;
  const buyer = await registerFromHome(buyerPage, 'offerbuyer');

  await test.step('the buyer messages the seller; a phone number is removed and they are told', async () => {
    await buyerPage.goto(listingPath);
    // Wait for the banner to know who is signed in; a tap before that is taken as a guest's.
    await expectSignedIn(buyerPage);
    await buyerPage.getByRole('main').getByRole('button', { name: 'Message seller' }).click();
    await expect(buyerPage).toHaveURL(/\/dashboard\/messages\/[0-9a-f-]{36}/);
    await expect(
      buyerPage.getByRole('main').getByRole('link', { name: new RegExp(`^${title} \\$`) }),
    ).toBeVisible();
    await send(buyerPage, 'Is the drag smooth? Text me at 406-555-0134 if easier.');
    const thread = log(buyerPage);
    await expect(thread).toContainText('Is the drag smooth?');
    await expect(thread).not.toContainText('406-555-0134');
    await expect(thread).toContainText(
      'We removed a phone number from this message. Keep contact and payment on Nessi',
    );
  });

  await test.step('the seller reads it without the number and replies', async () => {
    await openThreadWith(sellerPage, buyer.fullName);
    const thread = log(sellerPage);
    await expect(thread).toContainText('Is the drag smooth?');
    await expect(thread).not.toContainText('406-555-0134');
    // The note is for the sender only.
    await expect(thread).not.toContainText('We removed a phone number');
    await send(sellerPage, 'Smooth as anything. Make me an offer.');
    await expect(thread).toContainText('Smooth as anything.');
  });

  await test.step('the buyer offers $75', async () => {
    await buyerPage.goto(listingPath);
    await expectSignedIn(buyerPage);
    await buyerPage.getByRole('main').getByRole('button', { name: 'Make an offer' }).click();
    const sheet = buyerPage.getByRole('dialog', { name: 'Make an offer' });
    await expect(sheet).toContainText('Listed at $100');
    await sheet.getByRole('textbox', { name: 'Your offer' }).fill('75.00');
    await expect(sheet).toContainText(/Total\s*\$75\.00/);
    await sheet.getByRole('button', { name: 'Send offer' }).click();
    await expect(sheet).toBeHidden();
  });

  await test.step('the seller counters at $85', async () => {
    await openThreadWith(sellerPage, buyer.fullName);
    const thread = log(sellerPage);
    await expect(thread).toContainText('$75.00');
    await thread.getByRole('button', { name: 'Counter' }).last().click();
    const sheet = sellerPage.getByRole('dialog', { name: 'Counter-offer' });
    await sheet.getByRole('textbox', { name: 'Your counter-offer' }).fill('85.00');
    await sheet.getByRole('button', { name: 'Send counter-offer' }).click();
    await expect(sheet).toBeHidden();
    await expect(thread).toContainText('Countered');
    await expect(thread).toContainText('$85.00');
  });

  await test.step('the buyer accepts the counter and checks out at $85', async () => {
    await openThreadWith(buyerPage, seller.fullName);
    const thread = log(buyerPage);
    await thread.getByRole('button', { name: 'Accept' }).last().click();
    // Accepting asks first, and says the price is held but the item is not.
    const confirm = confirmDialog(buyerPage, `Accept $85.00 for ${title}?`);
    await expect(confirm).toContainText('4 hours to check out at this price.');
    await expect(confirm).toContainText('The item stays for sale until someone checks out');
    await confirm.getByRole('button', { name: 'Accept offer' }).click();
    await expect(confirm).toBeHidden();
    await expect(thread).toContainText(
      'Offer of $85.00 accepted. This price is good for 4 hours. The item stays for sale until someone checks out.',
    );
    const checkout = buyerPage.getByRole('button', { name: 'Check out at $85.00' }).first();
    await expect(checkout).toBeVisible();
    await checkout.click();
    await expect(buyerPage).toHaveURL(/\/checkout/);
    await addAddressAtCheckout(buyerPage);
    const main = buyerPage.getByRole('main');
    await main.getByRole('button', { name: 'Review order' }).click();
    await expect(main).toContainText('Your accepted offer');
    await expect(main.getByRole('complementary', { name: 'Order summary' })).toContainText(
      /Total\s*\$95\.00/,
    );
    await main.getByRole('button', { name: 'Continue to payment' }).click();
    await paySuccessfully(buyerPage, '$95.00');
    await expect(main).toContainText('You paid $95.00.');
  });

  return { buyerSide, buyerPage, buyer, seller, listingPath };
}

test('buyer and seller message and negotiate, and the agreed price is paid once', async ({
  page,
  browser,
}, testInfo) => {
  const { buyerSide, buyerPage, listingPath } = await negotiateAndBuy(page, browser, testInfo);

  await test.step('the listing is sold: it cannot be bought or offered on again', async () => {
    await buyerPage.goto(listingPath);
    const main = buyerPage.getByRole('main');
    await expect(main.getByRole('button', { name: 'Add to cart' })).toHaveCount(0);
    await expect(main.getByRole('button', { name: 'Make an offer' })).toHaveCount(0);
    await expect(main).toContainText(/sold/i);
  });

  await buyerSide.context.close();
});

// Once the accepted offer is paid for, the thread says so on both sides: the buyer reads "Bought at
// $85" with a link to the order, the seller "Sold at $85" with a link to the sale, and neither sees
// a countdown or a checkout button (it used to keep "Ready to check out" and a dead button).
test('a used offer reads as bought and sold, with no checkout left in the thread', async ({
  page,
  browser,
}, testInfo) => {
  const { buyerSide, buyerPage, buyer, seller } = await negotiateAndBuy(page, browser, testInfo);
  const sellerPage = page;

  await test.step('the buyer sees the offer as bought, with the order one tap away', async () => {
    await openThreadWith(buyerPage, seller.fullName);
    const thread = log(buyerPage);
    await expect(thread).toContainText('Bought at $85');
    await expect(buyerPage.getByRole('button', { name: 'Check out at $85.00' })).toHaveCount(0);
    const main = buyerPage.getByRole('main');
    await expect(main).not.toContainText('Ready to check out');
    await expect(main).not.toContainText(/Price held/);
    await thread.getByRole('link', { name: 'View your order' }).first().click();
    await expect(buyerPage).toHaveURL(/\/dashboard\/orders\?orderId=[0-9a-f-]{36}/);
  });

  await test.step('the seller sees the offer as sold, with the sale one tap away', async () => {
    await openThreadWith(sellerPage, buyer.fullName);
    const thread = log(sellerPage);
    await expect(thread).toContainText('Sold at $85');
    await expect(sellerPage.getByRole('main')).not.toContainText('Waiting for checkout');
    await expect(thread.getByRole('link', { name: 'View the sale' }).first()).toHaveAttribute(
      'href',
      /\/dashboard\/sales\?orderId=/,
    );
  });

  await buyerSide.context.close();
});

// DEFECT: a signed-in member who taps "Make an offer" (or "Message seller") while the page is still
// looking up who they are gets the guest's "Sign in to make an offer on …" sheet with an email and
// password form, although they are signed in. The buttons wake on hydration (ReadyGate), but
// `handleMakeOffer` / `handleMessageSeller` in src/app/(frontend)/listing/[id]/listing-detail.tsx
// read `isAuthenticated` from useAuth() without waiting for `isLoading`, so "not known yet" is
// treated as "guest". Seen unprovoked in a full run (desktop, the journey above, tap 390ms after
// navigation, before the client had read its session). Here the session read is slowed by two
// seconds so the gap is wide enough to tap in every time.
test.fixme('a signed-in member who taps “Make an offer” at once gets the offer sheet, not a sign-in', async ({
  page,
  browser,
}, testInfo) => {
  await registerFromHome(page, 'gapseller');
  await startSellingFirstTime(page);
  const title = uniqueTitle('Shimano Sedona 2500 reel');
  const listingPath = await fillWizardAndPublish(page, {
    title,
    priceDollars: '60.00',
    delivery: { kind: 'ship', shippingDollars: '7.00' },
  });

  const buyerSide = await newPerson(browser, testInfo);
  const buyerPage = buyerSide.page;
  await registerFromHome(buyerPage, 'gapbuyer');
  // A slow phone: Supabase's browser client reads the session under a Web Lock, and every auth
  // read waits for it. Hold each acquisition two seconds, as a busy main thread would.
  await buyerPage.addInitScript(() => {
    const locks = navigator.locks;
    const request = locks.request.bind(locks) as (...args: unknown[]) => Promise<unknown>;
    (locks as { request: unknown }).request = (name: string, ...rest: unknown[]) =>
      name.startsWith('lock:sb-')
        ? new Promise((resolve) => setTimeout(resolve, 2_000)).then(() => request(name, ...rest))
        : request(name, ...rest);
  });
  await buyerPage.goto(listingPath);
  await buyerPage.getByRole('main').getByRole('button', { name: 'Make an offer' }).click();
  await expect(buyerPage.getByRole('dialog', { name: 'Make an offer' })).toContainText(
    'Listed at $60',
  );
  await expect(buyerPage.getByRole('dialog', { name: /^Sign in/ })).toHaveCount(0);
  await buyerSide.context.close();
});
