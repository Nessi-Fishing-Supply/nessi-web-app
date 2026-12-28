/**
 * Regenerate listing photo thumbnails at the current size (one-off, 2026-12-03).
 *
 * Why: `POST /api/listings/upload` wrote 400x400 thumbnails until 2026-12-03 and now writes
 * 512x512 (`src/features/listings/utils/listing-photo-variants.ts`, which this script imports, so
 * the two never disagree). A phone card at 3x needs about 477px, so old thumbnails are upscaled
 * there. This rewrites every `thumbs/` object from its full photo.
 *
 * What it does, per `listing_photos` row whose `image_url` is in the `listing-images` bucket:
 *   1. works out the thumbnail path: the stored `thumbnail_url`, else `{user}/{listing}/thumbs/{file}`;
 *   2. skips the row when that object is already a WebP of the current edge (idempotent: a second
 *      run changes nothing);
 *   3. otherwise downloads the full photo, renders the thumbnail, uploads it over the old one
 *      (upsert, `image/webp`) and, if the row had no `thumbnail_url`, records it.
 * Rows outside the bucket (seed photography on Unsplash) are skipped: they have no thumbnail.
 * Full photos are never touched, and paths keep their `{user_id}` prefix (storage RLS and account
 * deletion key off it).
 *
 * Usage (the env file supplies NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SECRET_KEY):
 *   node --env-file=.env.local scripts/regenerate-thumbnails.mjs            # local stack, writes
 *   node --env-file=.env.local scripts/regenerate-thumbnails.mjs --dry-run  # report only
 *   ... --allow-hosted   # required to run against anything but 127.0.0.1 / localhost
 *
 * Against a hosted project, run `--dry-run` first. The thumbnail URLs do not change, so the image
 * optimizer may keep serving a cached transform of the old file until `minimumCacheTTL` (31 days)
 * runs out, and the Storage CDN until its own cache-control does.
 */
import { createClient } from '@supabase/supabase-js';
import sharp from 'sharp';
import {
  LISTING_THUMBNAIL_EDGE,
  renderListingThumbnail,
} from '../src/features/listings/utils/listing-photo-variants.ts';

const BUCKET = 'listing-images';
const MARKER = `/storage/v1/object/public/${BUCKET}/`;
const PAGE = 500;

const args = new Set(process.argv.slice(2));
const dryRun = args.has('--dry-run');
const allowHosted = args.has('--allow-hosted');

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SECRET_KEY;
if (!url || !key) {
  console.error(
    'Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SECRET_KEY (node --env-file=.env.local).',
  );
  process.exit(1);
}
const isLocal = /^http:\/\/(127\.0\.0\.1|localhost)(:|\/|$)/.test(url);
if (!isLocal && !allowHosted) {
  console.error(
    `Refusing to run against ${url}: not a local stack. Pass --allow-hosted to mean it.`,
  );
  process.exit(1);
}

const admin = createClient(url, key, { auth: { persistSession: false } });

/** The object path of a public `listing-images` URL, or null. */
function objectPath(publicUrl) {
  if (!publicUrl) return null;
  try {
    const { pathname } = new URL(publicUrl);
    const at = pathname.indexOf(MARKER);
    return at === -1 ? null : decodeURIComponent(pathname.slice(at + MARKER.length));
  } catch {
    return null;
  }
}

function thumbPathFor(fullPath) {
  const segments = fullPath.split('/');
  if (segments.length !== 3) return null;
  const [userId, listingId, file] = segments;
  return `${userId}/${listingId}/thumbs/${file}`;
}

async function download(path) {
  const { data, error } = await admin.storage.from(BUCKET).download(path);
  if (error || !data) return null;
  return Buffer.from(await data.arrayBuffer());
}

async function isCurrent(path) {
  const existing = await download(path);
  if (!existing) return false;
  try {
    const meta = await sharp(existing).metadata();
    return (
      meta.format === 'webp' &&
      meta.width === LISTING_THUMBNAIL_EDGE &&
      meta.height === LISTING_THUMBNAIL_EDGE
    );
  } catch {
    return false;
  }
}

const counts = { current: 0, regenerated: 0, skipped: 0, failed: 0 };

for (let from = 0; ; from += PAGE) {
  const { data: rows, error } = await admin
    .from('listing_photos')
    .select('id, image_url, thumbnail_url, focal_x, focal_y')
    .order('id')
    .range(from, from + PAGE - 1);
  if (error) {
    console.error('Could not read listing_photos:', error.message);
    process.exit(1);
  }

  for (const row of rows) {
    const fullPath = objectPath(row.image_url);
    const thumbPath = objectPath(row.thumbnail_url) ?? (fullPath && thumbPathFor(fullPath));
    if (!fullPath || !thumbPath || !thumbPath.includes('/thumbs/')) {
      counts.skipped += 1;
      continue;
    }
    if (await isCurrent(thumbPath)) {
      counts.current += 1;
      continue;
    }
    if (dryRun) {
      console.log(`would regenerate ${thumbPath}`);
      counts.regenerated += 1;
      continue;
    }

    const full = await download(fullPath);
    if (!full) {
      console.warn(`missing full photo ${fullPath} (row ${row.id})`);
      counts.failed += 1;
      continue;
    }
    // Cut around the photo's focal point, as the upload and the re-framing route do.
    const thumbnail = await renderListingThumbnail(full, {
      x: row.focal_x ?? 50,
      y: row.focal_y ?? 50,
    });
    const { error: uploadError } = await admin.storage
      .from(BUCKET)
      .upload(thumbPath, thumbnail, { contentType: 'image/webp', upsert: true });
    if (uploadError) {
      console.warn(`could not upload ${thumbPath}: ${uploadError.message}`);
      counts.failed += 1;
      continue;
    }
    if (!row.thumbnail_url) {
      const {
        data: { publicUrl },
      } = admin.storage.from(BUCKET).getPublicUrl(thumbPath);
      await admin.from('listing_photos').update({ thumbnail_url: publicUrl }).eq('id', row.id);
    }
    counts.regenerated += 1;
  }

  if (rows.length < PAGE) break;
}

console.log(
  `${dryRun ? '[dry run] ' : ''}${counts.regenerated} ${dryRun ? 'to regenerate' : 'regenerated'}, ` +
    `${counts.current} already ${LISTING_THUMBNAIL_EDGE}px, ${counts.skipped} not in ${BUCKET}, ` +
    `${counts.failed} failed`,
);
if (counts.failed > 0) process.exitCode = 1;
