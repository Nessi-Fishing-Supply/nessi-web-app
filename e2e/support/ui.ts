import path from 'node:path';
import { expect, type Locator, type Page } from '@playwright/test';

export const PHOTOS = [
  path.join(__dirname, '../fixtures/gear-1.jpg'),
  path.join(__dirname, '../fixtures/gear-2.jpg'),
];

/** True in the phone project (touch). Phones get sheets where a desktop gets a file picker. */
export function isPhone(page: Page) {
  return (page.viewportSize()?.width ?? 1440) < 768;
}

/**
 * Ticks a custom checkbox or picks a custom radio. The visible control is drawn over the real
 * input, so a person taps the box (its label), not the input underneath: click the label's top-left
 * corner (never the middle, where a label may hold a link), then check the state.
 */
export async function tick(checkbox: Locator) {
  const wrapping = checkbox.locator('xpath=ancestor::label[1]');
  const id = await checkbox.getAttribute('id');
  const label = (await wrapping.count())
    ? wrapping
    : id
      ? checkbox.page().locator(`label[for="${id}"]`).first()
      : null;
  if (label) await label.click({ position: { x: 8, y: 8 } });
  else await checkbox.check({ force: true });
  await expect(checkbox).toBeChecked();
}

/** Opens the photo picker behind `trigger` and picks `files`, through the phone sheet if shown. */
export async function pickPhotos(page: Page, trigger: Locator, files: string[] = PHOTOS) {
  const chooser = page.waitForEvent('filechooser');
  await trigger.click();
  const sheet = page.getByRole('dialog', { name: 'Add photos' });
  const first = await Promise.race([
    chooser.then(() => 'chooser' as const),
    sheet.waitFor({ state: 'visible' }).then(() => 'sheet' as const),
  ]);
  if (first === 'sheet') {
    const fromLibrary = page.waitForEvent('filechooser');
    await sheet.getByRole('button', { name: 'Choose from library' }).click();
    await (await fromLibrary).setFiles(files);
  } else {
    await (await chooser).setFiles(files);
  }
}

/**
 * Searches the way the viewport offers it: the banner's search box on a desktop; on a phone the
 * banner shows only a Search button, which opens the search page with its own box.
 */
export async function searchFor(page: Page, query: string) {
  const banner = page.getByRole('banner');
  if (isPhone(page)) {
    const box = page
      .getByRole('main')
      .getByRole('searchbox', { name: 'Search gear, brands and sellers' });
    if (!(await box.isVisible())) {
      await banner.getByRole('button', { name: 'Search' }).click();
    }
    const input = page
      .getByRole('searchbox', { name: 'Search gear, brands and sellers' })
      .or(page.getByRole('combobox', { name: /Search/ }));
    await input.first().fill(query);
    await input.first().press('Enter');
  } else {
    const box = banner.getByRole('combobox', { name: 'Search fishing gear' });
    await box.fill(query);
    await box.press('Enter');
  }
  await expect(page).toHaveURL(/\/search\?q=/);
}

/**
 * Waits until the page has finished loading its data, so the first tap lands on a hydrated page.
 * A server-rendered button is visible before React attaches its handler; a tap in that gap is lost.
 */
export async function settle(page: Page) {
  await page.waitForLoadState('networkidle', { timeout: 10_000 }).catch(() => {});
}

/**
 * A toast with this text. Toasts are inserted into one permanent polite live region (a region
 * created together with its text is not announced reliably), so a success or info toast carries
 * no role of its own; an error toast is a `role="alert"` inside the same region. Looking inside
 * the live region asserts the toast is announced, not merely painted.
 */
export function toast(page: Page, text: string | RegExp) {
  return page.locator('[aria-live="polite"]').getByText(text);
}
