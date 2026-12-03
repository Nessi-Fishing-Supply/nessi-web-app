import {
  expect,
  type Browser,
  type BrowserContext,
  type Page,
  type TestInfo,
} from '@playwright/test';
import { settle, tick } from './ui';

export interface Address {
  street: string;
  city: string;
  state: string; // option value, e.g. "MT"
  stateName: string; // what the page prints after the city, e.g. "MT" in "Bozeman, MT 59715"
  zip: string;
}

export const BOZEMAN: Address = {
  street: '12 River Rd',
  city: 'Bozeman',
  state: 'MT',
  stateName: 'MT',
  zip: '59715',
};

/** Matches an address as the page prints it, lines run together in the text content. */
export function addressText(a: Address) {
  return new RegExp(`${a.street}\\s*${a.city}, ${a.stateName} ${a.zip}`);
}

/**
 * A second person on the same device type: a fresh browser context with the project's viewport,
 * touch and user agent, so a buyer and a seller can act side by side in one test.
 */
export async function newPerson(
  browser: Browser,
  testInfo: TestInfo,
): Promise<{
  context: BrowserContext;
  page: Page;
}> {
  const use = testInfo.project.use;
  const context = await browser.newContext({
    baseURL: use.baseURL,
    viewport: use.viewport ?? undefined,
    hasTouch: use.hasTouch,
    isMobile: use.isMobile,
    userAgent: use.userAgent,
    deviceScaleFactor: use.deviceScaleFactor,
  });
  return { context, page: await context.newPage() };
}

/** On a listing page: "Add to cart", then the page offers the cart instead. */
export async function addToCart(page: Page) {
  const main = page.getByRole('main');
  await settle(page);
  await main.getByRole('button', { name: 'Add to cart' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Added to cart' })).toBeVisible();
  await expect(main.getByRole('link', { name: 'In your cart · View cart' })).toBeVisible();
}

/** On the Address step with no saved address: add one through the dialog; it is then selected. */
export async function addAddressAtCheckout(page: Page, address: Address = BOZEMAN) {
  const main = page.getByRole('main');
  await expect(main.getByRole('heading', { name: 'Where should it go?' })).toBeVisible();
  await expect(main.getByRole('button', { name: 'Review order' })).toBeDisabled();
  await main.getByRole('button', { name: 'Add an address' }).click();
  await fillAddressDialog(page, 'Add an address', address);
  const shipTo = main.getByRole('group', { name: 'Ship to' });
  await expect(
    shipTo.getByRole('radio', { name: new RegExp(`${address.street}.*${address.city}`) }),
  ).toBeChecked();
}

export async function fillAddressDialog(
  page: Page,
  dialogName: string,
  address: Address,
  submit = 'Add address',
) {
  const dialog = page.getByRole('dialog', { name: dialogName });
  await expect(dialog).toBeVisible();
  await dialog.getByRole('textbox', { name: /^Street address/ }).fill(address.street);
  await dialog.getByRole('textbox', { name: /^City/ }).fill(address.city);
  await dialog.getByRole('combobox', { name: /^State/ }).selectOption(address.state);
  await dialog.getByRole('textbox', { name: /^ZIP code/ }).fill(address.zip);
  await dialog.getByRole('button', { name: submit }).click();
  await expect(dialog).toBeHidden();
}

export type TestOutcome = 'succeeds' | 'declined' | 'confirm';

const OUTCOME_LABEL: Record<TestOutcome, string> = {
  succeeds: 'Payment succeeds',
  declined: 'Card is declined',
  confirm: 'Bank asks to confirm, then it succeeds',
};

/** On the Pay step: pick a test outcome and press Pay. Returns nothing; assert after. */
export async function payWithTestOutcome(page: Page, outcome: TestOutcome, totalLabel: string) {
  const main = page.getByRole('main');
  await expect(main.getByRole('heading', { name: 'Test payment' })).toBeVisible();
  await tick(main.getByRole('radio', { name: OUTCOME_LABEL[outcome] }));
  await main.getByRole('button', { name: `Pay ${totalLabel} (test)` }).click();
  if (outcome === 'confirm') {
    await main.getByRole('button', { name: 'Confirm payment' }).click();
  }
}

/**
 * From the cart (signed in): Check out → Review (address already chosen, or none for pickup) →
 * Continue to payment. Leaves the page on the Pay step.
 */
export async function goToPayStep(page: Page) {
  const main = page.getByRole('main');
  await expect(main.getByRole('heading', { level: 1, name: 'Checkout' })).toBeVisible();
  const review = main.getByRole('button', { name: 'Review order' });
  if (await review.isVisible()) await review.click();
  await expect(page).toHaveURL(/step=review/);
  await expect(main.getByRole('timer', { name: 'Time left on your hold' })).toBeVisible();
  await main.getByRole('button', { name: 'Continue to payment' }).click();
  await expect(page).toHaveURL(/step=pay/);
}

/** Pays successfully from the Pay step and waits for "Order placed". */
export async function paySuccessfully(page: Page, totalLabel: string) {
  await payWithTestOutcome(page, 'succeeds', totalLabel);
  await expect(page).toHaveURL(/\/checkout\/complete\?checkout=/, { timeout: 30_000 });
  await expect(
    page.getByRole('main').getByRole('heading', { level: 1, name: 'Order placed' }),
  ).toBeVisible({ timeout: 30_000 });
}

/** Signed-in buyer: cart → "Check out". */
export async function checkoutFromCart(page: Page) {
  await page.goto('/cart');
  const main = page.getByRole('main');
  await expect(main.getByRole('heading', { level: 1, name: 'Your cart' })).toBeVisible();
  await main.getByRole('link', { name: 'Checkout' }).first().click();
  await expect(page).toHaveURL(/\/checkout/);
}
