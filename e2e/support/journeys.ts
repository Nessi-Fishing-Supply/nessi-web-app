import { expect, type Browser, type Page, type TestInfo } from '@playwright/test';
import { registerFromHome, type Member } from './accounts';
import {
  addAddressAtCheckout,
  addToCart,
  checkoutFromCart,
  goToPayStep,
  newPerson,
  paySuccessfully,
} from './buying';
import { fillWizardAndPublish, startSellingFirstTime, uniqueTitle } from './selling';

export interface Sale {
  title: string;
  listingPath: string;
  seller: Member;
  sellerPage: Page;
  buyer: Member;
  buyerPage: Page;
  close: () => Promise<void>;
}

/**
 * Two new members in two browser contexts: `seller` lists a $40 reel ($6 shipping), `buyer` buys
 * it with a new address and a test payment. Pass `buyerPage` to use an already-registered buyer.
 */
export async function newSale(
  browser: Browser,
  testInfo: TestInfo,
  opts: { titleBase?: string; buyer?: { page: Page; member: Member } } = {},
): Promise<Sale> {
  const sellerSide = await newPerson(browser, testInfo);
  const seller = await registerFromHome(sellerSide.page, 'seller');
  await startSellingFirstTime(sellerSide.page);
  const title = uniqueTitle(opts.titleBase ?? 'Lew’s Speed Spool reel');
  const listingPath = await fillWizardAndPublish(sellerSide.page, {
    title,
    priceDollars: '40.00',
    delivery: { kind: 'ship', shippingDollars: '6.00' },
  });

  let buyerPage: Page;
  let buyer: Member;
  let buyerContextClose: (() => Promise<void>) | null = null;
  if (opts.buyer) {
    buyerPage = opts.buyer.page;
    buyer = opts.buyer.member;
  } else {
    const side = await newPerson(browser, testInfo);
    buyerPage = side.page;
    buyer = await registerFromHome(buyerPage, 'buyer');
    buyerContextClose = () => side.context.close();
  }
  await buyerPage.goto(listingPath);
  await addToCart(buyerPage);
  await checkoutFromCart(buyerPage);
  const main = buyerPage.getByRole('main');
  const addFirst = main.getByRole('button', { name: 'Add an address' });
  const saved = main.getByRole('group', { name: 'Ship to' });
  await expect(addFirst.or(saved)).toBeVisible();
  if (await addFirst.isVisible()) await addAddressAtCheckout(buyerPage);
  await goToPayStep(buyerPage);
  await paySuccessfully(buyerPage, '$46.00');

  return {
    title,
    listingPath,
    seller,
    sellerPage: sellerSide.page,
    buyer,
    buyerPage,
    close: async () => {
      await sellerSide.context.close();
      if (buyerContextClose) await buyerContextClose();
    },
  };
}

/** Seller marks the sale shipped with USPS and a tracking number. */
export async function shipSale(sale: Sale) {
  const page = sale.sellerPage;
  await page.goto('/dashboard/sales');
  await page
    .getByRole('main')
    .getByRole('button', { name: `Ship ${sale.title} to ${sale.buyer.fullName}` })
    .click();
  const ship = page.getByRole('dialog', { name: 'Mark as shipped' });
  await ship.getByRole('combobox', { name: 'Carrier' }).selectOption('USPS');
  await ship.getByRole('textbox', { name: 'Tracking number' }).fill('9400111899223344556677');
  await ship.getByRole('button', { name: 'Mark as shipped' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Marked as shipped' })).toBeVisible();
}
