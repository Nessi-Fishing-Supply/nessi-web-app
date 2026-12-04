import { expect, test } from '@playwright/test';
import { registerFromHome } from '../support/accounts';
import { addToCart, checkoutFromCart, newPerson, paySuccessfully } from '../support/buying';
import { confirmDialog, openOrder, openSale } from '../support/orders';
import { fillWizardAndPublish, startSellingFirstTime, uniqueTitle } from '../support/selling';

test('a pickup-only listing is bought without an address, handed over and accepted', async ({
  page,
  browser,
}, testInfo) => {
  const title = uniqueTitle('Old Town canoe paddle pair');
  const sellerPage = page;

  const seller = await test.step('a seller lists a pickup-only item', async () => {
    const member = await registerFromHome(sellerPage, 'pickupseller');
    await startSellingFirstTime(sellerPage);
    return member;
  });
  const listingPath = await fillWizardAndPublish(sellerPage, {
    title,
    category: 'Other',
    priceDollars: '30.00',
    delivery: { kind: 'pickup', city: 'Missoula', state: 'MT' },
  });

  const buyerSide = await newPerson(browser, testInfo);
  const buyerPage = buyerSide.page;
  const main = buyerPage.getByRole('main');

  const buyer = await test.step('the listing says pickup only, and the buyer adds it', async () => {
    const member = await registerFromHome(buyerPage, 'pickupbuyer');
    await buyerPage.goto(listingPath);
    await expect(main.getByRole('heading', { level: 1, name: title })).toBeVisible();
    await expect(main).toContainText(/pickup/i);
    await expect(main).toContainText('Missoula, MT');
    await expect(main).not.toContainText(/Shipping \$/);
    await addToCart(buyerPage);
    return member;
  });

  await test.step('checkout skips the address step and opens on Review', async () => {
    await checkoutFromCart(buyerPage);
    await expect(buyerPage).toHaveURL(/step=review/);
    const steps = main.getByRole('navigation', { name: 'Checkout steps' });
    await expect(
      steps
        .getByText(/Address, step 1 of 3 — not needed/)
        .or(steps.getByRole('button', { name: /Address, step 1 of 3 — not needed/ })),
    ).toBeVisible();
    await expect(main.getByRole('heading', { name: 'Where should it go?' })).toHaveCount(0);
    await expect(main).toContainText(/pick(ed)?[ -]?up/i);
    await expect(main).toContainText('Missoula, MT');
    await main.getByRole('button', { name: 'Continue to payment' }).click();
    await expect(buyerPage).toHaveURL(/step=pay/);
    await paySuccessfully(buyerPage, '$30.00');
    await expect(main.getByRole('region', { name: 'Shipping to' })).toHaveCount(0);
  });

  await test.step('the buyer’s order asks them to arrange the pickup', async () => {
    const order = await openOrder(buyerPage, title, 'Arrange pickup');
    await expect(
      order.getByRole('heading', { name: `Arrange the pickup with ${seller.fullName}` }),
    ).toBeVisible();
    await expect(order.getByRole('region', { name: 'Shipping to' })).toHaveCount(0);
  });

  await test.step('the seller marks it picked up', async () => {
    const sale = await openSale(sellerPage, title, 'To do');
    await expect(sale).toContainText(buyer.fullName);
    await expect(sale.getByRole('region', { name: 'Ship to' })).toHaveCount(0);
    await sale.getByRole('button', { name: 'Mark as picked up' }).click();
    const confirm = confirmDialog(sellerPage, 'Mark as picked up?');
    if (await confirm.isVisible().catch(() => false)) {
      await confirm.getByRole('button', { name: /picked up/i }).click();
    }
    await expect(sale.getByRole('heading', { name: 'The buyer has it' })).toBeVisible();
    await expect(sale).toContainText('The buyer is checking it over.');
  });

  await test.step('the buyer accepts it and the order completes', async () => {
    const order = await openOrder(buyerPage, title);
    await order.getByRole('button', { name: 'It’s as described', exact: true }).click();
    const confirm = confirmDialog(buyerPage, 'Pay the seller?');
    await confirm.getByRole('button', { name: 'Yes, it’s as described' }).click();
    await expect(confirm).toBeHidden();
    const done = await openOrder(buyerPage, title, 'Complete');
    await expect(done.getByRole('heading', { name: 'How did it go?' })).toBeVisible();
  });

  await test.step('the seller sees it completed and the money released', async () => {
    const sale = await openSale(sellerPage, title, 'Completed');
    await expect(sale.getByRole('region', { name: 'Your money' })).toContainText(/released/i);
  });

  await buyerSide.context.close();
});
