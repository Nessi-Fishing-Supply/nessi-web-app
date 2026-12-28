import { useMemo } from 'react';

import type { ListingWithPhotos } from '@/features/listings/types/listing';
import { useIsMounted } from '@/features/shared/hooks/use-is-mounted';

import styles from './components.module.scss';

/**
 * The library page's scaffolding and made-up data, shared by every section file.
 *
 * Scaffolding is a label, the real component and an optional note. Nothing here styles a
 * component: if a specimen looks wrong, the component is wrong, which is the point of the page.
 */

export function Specimen({
  label,
  note,
  children,
}: {
  label: string;
  note?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={styles.specimen}>
      <p className={styles.specimenLabel}>{label}</p>
      {children}
      {note ? <p className={styles.specimenNote}>{note}</p> : null}
    </div>
  );
}

/** A section's opening: its number and group, its `<h2>`, and a paragraph saying what is in it. */
export function SectionHead({
  number,
  group,
  title,
  id,
  children,
}: {
  number: string;
  group: string;
  title: string;
  /** The `<h2>`'s id, for the section's `aria-labelledby`. */
  id: string;
  children: React.ReactNode;
}) {
  return (
    <>
      <div className={styles.sectionNumber}>
        {number} · {group}
      </div>
      <h2 id={id} className={styles.sectionTitle}>
        {title}
      </h2>
      <p className={styles.sectionDesc}>{children}</p>
    </>
  );
}

/** Live `:root` values for a set of custom properties, read once mounted (the server has none). */
export function useRootValues(names: string[]) {
  const mounted = useIsMounted();
  return useMemo(() => {
    if (!mounted) return {} as Record<string, string>;
    const style = getComputedStyle(document.documentElement);
    return Object.fromEntries(names.map((n) => [n, style.getPropertyValue(n).trim()]));
  }, [mounted, names]);
}

export function Card({
  label,
  id,
  children,
}: {
  label: string;
  /** An in-page link target (`#listing-card`). */
  id?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={styles.componentCard} id={id}>
      <div className={styles.componentCardLabel}>{label}</div>
      {children}
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════
// Fixture photos
// ═══════════════════════════════════════════════════════════════════

/**
 * A drawn stand-in photo, for the two cases a real one cannot show on demand: a very light and a
 * very dark picture (what a control laid over a photo has to survive) and a banner-shaped one.
 * An inline SVG data URI, which `next/image` serves unoptimized.
 *
 * They carry no color literals: the default SVG fill is black and `fill-opacity` alone produces the
 * tint, so a fixture photo cannot smuggle an untokenized color onto the page that documents them.
 */
export function fixturePhoto(label: string, tint: number, width = 480, height = 480) {
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" ` +
    `viewBox="0 0 ${width} ${height}">` +
    `<rect width="${width}" height="${height}" fill-opacity="${tint}"/>` +
    `<circle cx="${width / 2}" cy="${height / 2 - 20}" r="${Math.min(width, height) / 5}" ` +
    `fill-opacity="${Math.min(tint + 0.06, 1)}"/>` +
    `<text x="50%" y="${height - 32}" text-anchor="middle" font-family="sans-serif" ` +
    `font-size="24" fill-opacity="0.5">${label}</text>` +
    `</svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

// Listing photos are the real category photographs the app ships in `public/categories/`, so a
// card here looks like a card on the site (gray drawings hid how the badge, the heart and the
// photo arrows sit on a picture).
export const PHOTO_REEL = '/categories/reels.jpg';
export const PHOTO_ROD = '/categories/rods.jpg';
export const PHOTO_LURE = '/categories/lures.jpg';
export const PHOTO_BOX = '/categories/tackle.jpg';
export const PHOTO_LIGHT = fixturePhoto('Light Photo', 0.05);
export const PHOTO_DARK = fixturePhoto('Dark Photo', 0.8);
export const PHOTO_BANNER = fixturePhoto('Shop Banner', 0.16, 1200, 400);

// ═══════════════════════════════════════════════════════════════════
// Time
// ═══════════════════════════════════════════════════════════════════

export const DAY_MS = 1000 * 60 * 60 * 24;
export const HOUR_MS = 1000 * 60 * 60;

/** What the server and the first client render call "now", so their HTML matches. */
const SERVER_NOW = new Date('2026-03-23T12:00:00Z');

/**
 * "Now" for the fixtures: a fixed date on the server and while hydrating, the real time once
 * mounted. Relative dates and countdowns ("2h ago", "Expires in 4h") are then about today; with a
 * fixed date alone they all read as months old or expired.
 */
export function useDemoNow(): Date {
  const mounted = useIsMounted();
  return useMemo(() => (mounted ? new Date() : SERVER_NOW), [mounted]);
}

// ═══════════════════════════════════════════════════════════════════
// Listings
// ═══════════════════════════════════════════════════════════════════

type PhotoRows = ListingWithPhotos['listing_photos'];

/** Listing photo rows for a card: one photo is a still, two or more make a strip with arrows. */
export function photoRows(...photos: string[]): PhotoRows {
  return photos.map((photo, index) => ({
    id: `photo-${index}`,
    thumbnail_url: photo,
    image_url: photo,
  })) as unknown as PhotoRows;
}

export function makeListing(
  overrides: Partial<ListingWithPhotos> = {},
  now: Date = SERVER_NOW,
): ListingWithPhotos {
  return {
    id: 'listing-1',
    title: 'St. Croix Mojo Bass 7′2" MH',
    status: 'active',
    category: 'rods',
    condition: 'like_new',
    price_cents: 14000,
    view_count: 128,
    watcher_count: 9,
    cover_photo_url: PHOTO_ROD,
    listing_photos: photoRows(PHOTO_ROD),
    published_at: new Date(now.getTime() - 12 * DAY_MS).toISOString(),
    created_at: new Date(now.getTime() - 14 * DAY_MS).toISOString(),
    seller: { kind: 'member', name: 'Nicholas Dobbs', slug: 'nicholas', avatar_url: null },
    ...overrides,
  } as unknown as ListingWithPhotos;
}
