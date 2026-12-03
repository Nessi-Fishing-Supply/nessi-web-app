import { expect, type Locator, type Page } from '@playwright/test';
import { isPhone, settle } from './ui';

/**
 * The detail of an order (buyer) or a sale (seller). On a phone it is a dialog named "Order
 * details" / "Sale details"; on a desktop the same content renders inline as a region with the
 * same name.
 */
export function detailPanel(page: Page, kind: 'order' | 'sale'): Locator {
  const name = kind === 'order' ? 'Order details' : 'Sale details';
  if (isPhone(page)) return page.getByRole('dialog', { name });
  return page.getByRole('main').getByRole('region', { name });
}

/** Buyer: open /dashboard/orders and the order whose row names `title` and `status`. */
export async function openOrder(page: Page, title: string, status?: string) {
  await page.goto('/dashboard/orders');
  await settle(page);
  const main = page.getByRole('main');
  await expect(main.getByRole('heading', { level: 1, name: 'Your orders' })).toBeVisible();
  // Each order card is a button named by the listing title and described by its status.
  const row = main.getByRole('button', { name: title, exact: true });
  await expect(row).toBeVisible();
  if (status) await expect(row).toHaveAccessibleDescription(status);
  await row.click();
  await expect(row).toHaveAttribute('aria-current', 'true');
  await expect(page.getByRole('button', { name: 'Close order details' })).toBeVisible();
  const panel = detailPanel(page, 'order');
  await expect(panel).toBeVisible();
  return panel;
}

/** Seller: open /dashboard/sales on `tab`, and the sale row that starts with `title`. */
export async function openSale(
  page: Page,
  title: string,
  tab?: 'To do' | 'With buyer' | 'Under review' | 'Completed',
) {
  await page.goto('/dashboard/sales');
  await settle(page);
  const main = page.getByRole('main');
  await expect(main.getByRole('heading', { level: 1, name: 'Sales' })).toBeVisible();
  if (tab) {
    await main
      .getByRole('navigation', { name: 'Sales status filter' })
      .getByRole('button', { name: new RegExp(`^${tab} \\d+$`) })
      .click();
  }
  await main.getByRole('button', { name: new RegExp(`^${escape(title)} `) }).click();
  await expect(page.getByRole('button', { name: 'Close sale details' })).toBeVisible();
  return detailPanel(page, 'sale');
}

export function escape(text: string) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** A confirmation dialog by its title, whether it is a dialog or an alertdialog. */
export function confirmDialog(page: Page, title: string) {
  return page
    .getByRole('alertdialog', { name: title })
    .or(page.getByRole('dialog', { name: title }));
}
