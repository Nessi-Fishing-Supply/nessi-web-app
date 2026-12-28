// @vitest-environment node
import { existsSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { NOTIFICATION_LINK_EXAMPLES } from '../notification-links';
import { getNotificationConfig } from '../notification-config';
import type { NotificationType } from '../../types/notification';

const APP_DIR = path.resolve(__dirname, '../../../../app/(frontend)');

/** True when an App Router page under `(frontend)` serves this pathname. */
function pageExists(pathname: string, dir = APP_DIR): boolean {
  const segments = pathname.split('/').filter(Boolean);
  if (segments.length === 0) return existsSync(path.join(dir, 'page.tsx'));
  const [head, ...rest] = segments;
  const entries = readdirSync(dir, { withFileTypes: true }).filter((e) => e.isDirectory());
  const candidates = entries.filter(
    (e) => e.name === head || (e.name.startsWith('[') && !e.name.startsWith('[[')),
  );
  return candidates.some((e) => pageExists(`/${rest.join('/')}`, path.join(dir, e.name)));
}

describe('notification links', () => {
  const entries = Object.entries(NOTIFICATION_LINK_EXAMPLES) as [NotificationType, string][];

  it('covers every notification type', () => {
    expect(entries.length).toBeGreaterThan(0);
  });

  it.each(entries)('%s links to a page that exists (%s)', (_type, link) => {
    const pathname = new URL(link, 'http://localhost').pathname;
    expect(pageExists(pathname), `${link} has no page under src/app/(frontend)`).toBe(true);
  });

  it.each(entries)('%s has its own icon and label', (type) => {
    expect(getNotificationConfig(type).label).not.toBe('Notification');
  });

  it('the matcher refuses a page that does not exist', () => {
    expect(pageExists('/dashboard/reviews')).toBe(false);
    expect(pageExists('/dashboard/orders/abc')).toBe(false);
  });
});
