import { expect, type Page } from '@playwright/test';
import { pickPhotos, tick, toast } from './ui';

export interface ListingInput {
  title: string;
  description?: string;
  category?: string; // radio label in the wizard, e.g. "Reels"
  condition?: string; // the radio's exact name, e.g. 'Good' (its description is separate)
  priceDollars: string; // "64.00"
  /** Ship with the buyer paying `shippingDollars`, or local pickup only from `pickup`. */
  delivery:
    | { kind: 'ship'; shippingDollars: string }
    | { kind: 'pickup'; city: string; state: string };
  attributes?: { type?: string; size?: string; retrieve?: string };
}

export function uniqueTitle(base: string) {
  return `${base} e2e${Date.now().toString(36)}${Math.floor(Math.random() * 46656).toString(36)}`;
}

/**
 * First-time seller entry from the marketing page: "Get Started" → seller terms → "How do you want
 * to sell?" → the listing wizard. `as` picks "Sell on Your Profile" or "Create a Shop".
 */
export async function startSellingFirstTime(page: Page, as: 'profile' | 'shop' = 'profile') {
  await page.goto('/sell');
  await page.getByRole('main').getByRole('button', { name: 'Get Started' }).click();
  const terms = page.getByRole('dialog', { name: 'Start Selling on Nessi' });
  await expect(terms.getByRole('button', { name: 'Next' })).toBeDisabled();
  await tick(terms.getByRole('checkbox', { name: /seller terms/ }));
  await terms.getByRole('button', { name: 'Next' }).click();
  const how = page.getByRole('dialog', { name: 'How do you want to sell?' });
  await how
    .getByRole('radio', { name: as === 'profile' ? /^Sell on Your Profile/ : /^Create a Shop/ })
    .check();
  await how.getByRole('button', { name: 'Get Started' }).click();
}

/** Walks the six-step wizard from step 1 and publishes. Returns the new listing's URL path. */
export async function fillWizardAndPublish(page: Page, listing: ListingInput): Promise<string> {
  await expect(page).toHaveURL(/\/dashboard\/listings\/new/);
  const main = page.getByRole('main');
  await expect(main.getByRole('heading', { level: 1, name: 'Photos' })).toBeVisible();
  await pickPhotos(page, main.getByRole('button', { name: /^Add photos/ }));
  await expect(main.getByRole('img', { name: 'Listing photo 2' })).toBeVisible({ timeout: 30_000 });
  await expect(main.getByRole('button', { name: /^Photo 1 of 2\. Cover photo/ })).toBeVisible();
  await main.getByRole('button', { name: 'Next' }).click();

  await expect(
    main.getByRole('heading', { level: 1, name: 'Category and Condition' }),
  ).toBeVisible();
  await tick(main.getByRole('radio', { name: listing.category ?? 'Reels', exact: true }));
  await tick(main.getByRole('radio', { name: listing.condition ?? 'Good', exact: true }));
  await main.getByRole('button', { name: 'Next' }).click();

  await expect(main.getByRole('heading', { level: 1, name: 'Details' })).toBeVisible();
  await main.getByRole('textbox', { name: /^Title/ }).fill(listing.title);
  await main
    .getByRole('textbox', { name: /^Description/ })
    .fill(listing.description ?? 'Fished two seasons, light wear, works exactly as it should.');
  if (listing.attributes?.type) {
    await main.getByRole('combobox', { name: 'Type' }).selectOption(listing.attributes.type);
  }
  if (listing.attributes?.size) {
    await main.getByRole('textbox', { name: 'Size' }).fill(listing.attributes.size);
  }
  if (listing.attributes?.retrieve) {
    await main
      .getByRole('combobox', { name: 'Retrieve' })
      .selectOption(listing.attributes.retrieve);
  }
  await main.getByRole('button', { name: 'Next' }).click();

  await expect(main.getByRole('heading', { level: 1, name: 'Pricing' })).toBeVisible();
  await main.getByRole('textbox', { name: /^Price/ }).fill(listing.priceDollars);
  if (listing.delivery.kind === 'pickup') {
    await main.getByRole('button', { name: /^Local Pickup Only/ }).click();
    await expect(main.getByRole('button', { name: /^Local Pickup Only/ })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await main.getByRole('textbox', { name: /^City/ }).fill(listing.delivery.city);
    await main.getByRole('combobox', { name: /^State/ }).selectOption(listing.delivery.state);
    await main.getByRole('button', { name: 'Next' }).click();
  } else {
    await main.getByRole('button', { name: /^I'll Ship This Item/ }).click();
    await main.getByRole('button', { name: 'Next' }).click();
    await expect(main.getByRole('heading', { level: 1, name: 'Shipping' })).toBeVisible();
    await main.getByRole('spinbutton', { name: 'Weight in Pounds' }).fill('1');
    await main.getByRole('spinbutton', { name: 'Weight in Ounces' }).fill('4');
    // The buyer pays unless the seller offers free shipping: the switch starts off.
    await expect(main.getByRole('switch', { name: 'Offer Free Shipping' })).not.toBeChecked();
    await main
      .getByRole('textbox', { name: /^Shipping Price/ })
      .fill(listing.delivery.shippingDollars);
    await main.getByRole('button', { name: 'Next' }).click();
  }

  await expect(main.getByRole('heading', { level: 1, name: 'Review' })).toBeVisible();
  const preview = main.getByRole('figure', { name: 'How Buyers Will See It' });
  await expect(preview.getByRole('heading', { name: listing.title })).toBeVisible();
  await main.getByRole('button', { name: 'Publish Listing' }).click();

  await expect(page).toHaveURL(/\/listing\/[0-9a-f-]{36}$/, { timeout: 30_000 });
  await expect(toast(page, 'Listing Published')).toBeVisible();
  await expect(main.getByRole('heading', { level: 1, name: listing.title })).toBeVisible();
  return new URL(page.url()).pathname;
}
