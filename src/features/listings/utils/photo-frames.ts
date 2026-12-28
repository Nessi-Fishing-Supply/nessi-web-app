import type { PhotoFocus } from './photo-focus';

/**
 * Every shape a listing photo is cropped to on the site, in one list.
 *
 * The photo editor's previews, the crop shapes it offers, the smallest crop it allows and the
 * docs all read this constant, so they cannot disagree. A frame crops the photo to fill it
 * (`object-fit: cover`) around the photo's focal point; the full-screen viewer is not here because
 * it never crops.
 *
 * The shapes come from the stylesheets (`aspect-ratio` on each frame) and the sizes from measuring
 * the rendered pages at 390, 768 and 1440 wide. Changing a frame's shape in a stylesheet, or
 * adding a cropped rendering of a listing photo, means updating this list.
 */
export interface ListingPhotoFrame {
  id: 'card' | 'stage' | 'tile' | 'banner';
  /** Where buyers see it, as the editor names the preview. */
  label: string;
  /** One sentence saying what the frame is. */
  where: string;
  /** The frame's shape, width / height. For a family of shapes, the most demanding one. */
  aspect: number;
  /** The frame at its largest, in CSS pixels (one entry per layout that differs in shape). */
  largest: readonly { width: number; height: number }[];
  /** Shown as a live preview in the editor. */
  preview: boolean;
  /**
   * Every listing photo is shown this way, so a crop shape has to suit it. `false` for the wide
   * banner strip: only a listing that stands in for a banner is shown that way, and no single
   * shape suits both it and a square card, so it is covered by the focal point and its preview.
   */
  everyday: boolean;
  /** The surfaces that use the frame, with the shape each one declares. */
  surfaces: readonly string[];
}

export const LISTING_PHOTO_FRAMES = [
  {
    id: 'card',
    label: 'Search Results',
    where: 'The square on every listing card, and every small thumbnail.',
    aspect: 1,
    largest: [{ width: 432, height: 432 }],
    preview: true,
    everyday: true,
    surfaces: [
      'Listing cards in every layout: Home, search, category, shop, member, Saved (1:1)',
      'The listing page photo on a phone and a tablet (1:1)',
      'Price-drop cards, scroll strips, the gallery thumbnail rail (1:1)',
      'Cart lines, checkout, order and sale rows, message headers, the offer sheet (1:1)',
    ],
  },
  {
    id: 'stage',
    label: 'Listing Page',
    where: 'The large photo on the listing page on a computer.',
    aspect: 5 / 4,
    // A tablet shows the stage square and nearly as wide, so both sizes set the smallest crop.
    largest: [
      { width: 804, height: 643 },
      { width: 720, height: 720 },
    ],
    preview: true,
    everyday: true,
    surfaces: ['The listing gallery stage from the xl breakpoint (5:4; square below it)'],
  },
  {
    id: 'tile',
    label: 'Shop Tiles',
    where: 'The small landscape tiles on shop pages and shop cards.',
    aspect: 4 / 3,
    largest: [{ width: 443, height: 240 }],
    // Always between the square and the wide strip, so those two previews already cover it.
    preview: false,
    everyday: true,
    surfaces: [
      'Shop highlight tiles on Home (4:3; 3:2 from xxl)',
      'Storefront collection tiles (4:3, never taller than 240px)',
      'Shop card thumbnails in the shop directory (4:3)',
    ],
  },
  {
    id: 'banner',
    label: 'Shop Page',
    where: 'A wide strip, when a listing photo stands in for a banner.',
    aspect: 4,
    largest: [{ width: 904, height: 340 }],
    preview: true,
    everyday: false,
    surfaces: [
      'The storefront hero of a shop with no banner (about 4:3 on a phone to 8:3 on a computer)',
      'The shop highlight photo on Home for a shop with no banner (5:2, 4:1 on a tablet)',
      'The Home hero when it features a listing (about 1:1 on a phone to 4:1 on a wide screen)',
    ],
  },
] as const satisfies readonly ListingPhotoFrame[];

/** The frames the editor previews, in the order it shows them. */
export const PREVIEW_FRAMES: readonly ListingPhotoFrame[] = LISTING_PHOTO_FRAMES.filter(
  (frame) => frame.preview,
);

/** One shape a seller may crop a listing photo to. */
export interface CropShape {
  value: string;
  /** A plain name, never a ratio. */
  label: string;
  ratio: number;
}

/** Every shape considered. Only the ones `allowedCropShapes` keeps are ever offered. */
export const CROP_SHAPE_CANDIDATES: readonly CropShape[] = [
  { value: 'square', label: 'Square', ratio: 1 },
  { value: 'landscape', label: 'Landscape', ratio: 4 / 3 },
  { value: 'wide', label: 'Wide', ratio: 3 / 2 },
  { value: 'widescreen', label: 'Widescreen', ratio: 16 / 9 },
  { value: 'portrait', label: 'Portrait', ratio: 3 / 4 },
];

/**
 * A crop shape is offered only if every everyday frame still shows at least this share of it.
 * Three quarters: the most a square card hides of a 4:3 photo, which is what phones take and what
 * most of the catalog already is. Anything that loses more reads as "the site cut my photo".
 */
export const MIN_VISIBLE_SHARE = 0.75;

/** Below this share a preview says how little of the photo it shows. */
export const LOW_VISIBLE_SHARE = 0.5;

const EPSILON = 1e-6;

/** The share (0–1) of a photo's area a frame shows when the photo fills it. */
export function visibleShare(photoAspect: number, frameAspect: number): number {
  if (!(photoAspect > 0) || !(frameAspect > 0)) return 1;
  return Math.min(photoAspect / frameAspect, frameAspect / photoAspect);
}

/** The smallest share of a photo of this shape that any everyday frame shows. */
export function worstVisibleShare(
  photoAspect: number,
  frames: readonly ListingPhotoFrame[] = LISTING_PHOTO_FRAMES,
): number {
  return Math.min(
    1,
    ...frames.filter((frame) => frame.everyday).map((f) => visibleShare(photoAspect, f.aspect)),
  );
}

/**
 * The crop shapes that still frame well everywhere a listing photo is shown: the candidates of
 * which every everyday frame shows at least `MIN_VISIBLE_SHARE`. The first is the recommended one.
 */
export function allowedCropShapes(
  candidates: readonly CropShape[] = CROP_SHAPE_CANDIDATES,
  frames: readonly ListingPhotoFrame[] = LISTING_PHOTO_FRAMES,
): CropShape[] {
  return candidates.filter(
    (shape) => worstVisibleShare(shape.ratio, frames) + EPSILON >= MIN_VISIBLE_SHARE,
  );
}

/** The shapes the editor offers. With today's frames: Square (recommended) and Landscape. */
export const LISTING_CROP_SHAPES: readonly CropShape[] = allowedCropShapes();

/**
 * How far under a frame's size a crop may fall. A photo shown a quarter larger than its pixels is
 * only a little soft; without the slack an ordinary 1200×800 photo was refused for being 4px short.
 */
const ENLARGEMENT_SLACK = 0.8;

/**
 * The smallest crop of a given shape, in photo pixels, that fills the largest everyday rendering
 * without being stretched on a standard (1x) screen.
 *
 * A frame of `w × h` filled by a crop of shape `a` needs the crop to be at least `w` wide and `h`
 * tall, so at least `max(w, h × a)` wide. The largest rendering is the listing page photo (about
 * 804×643 on a computer, 720×720 on a tablet), and `ENLARGEMENT_SLACK` of that gives 644×644 for a
 * square and 768×576 for a landscape crop. 1x and not 2x on purpose: demanding retina sharpness
 * would refuse most photos that are not straight off a recent phone, and the upload keeps 2000px
 * at most anyway.
 */
export function minimumCropSize(
  cropAspect: number,
  frames: readonly ListingPhotoFrame[] = LISTING_PHOTO_FRAMES,
): { width: number; height: number } {
  let width = 0;
  for (const frame of frames) {
    if (!frame.everyday) continue;
    for (const size of frame.largest) {
      width = Math.max(width, size.width, size.height * cropAspect);
    }
  }
  width = Math.ceil(width * ENLARGEMENT_SLACK - EPSILON);
  return { width, height: Math.ceil(width / cropAspect - EPSILON) };
}

/**
 * How far a photo can be zoomed while cropping to a shape before the crop falls under the
 * smallest size. Under 1: the photo is too small to be cropped to that shape at all.
 */
export function maxCropZoom(
  photo: { width: number; height: number },
  cropAspect: number,
  frames: readonly ListingPhotoFrame[] = LISTING_PHOTO_FRAMES,
): number {
  if (!(photo.width > 0) || !(photo.height > 0) || !(cropAspect > 0)) return 0;
  // The crop box at zoom 1: as large as the shape allows inside the photo.
  const widest = Math.min(photo.width, photo.height * cropAspect);
  return widest / minimumCropSize(cropAspect, frames).width;
}

/** A region of a photo, each value a fraction (0–1) of its width or height. */
export interface PhotoRegion {
  x: number;
  y: number;
  width: number;
  height: number;
}

const WHOLE: PhotoRegion = { x: 0, y: 0, width: 1, height: 1 };

/**
 * The part of a photo a frame shows: the photo (or the `crop` taken from it) filling the frame,
 * positioned by the focal point exactly as `object-position` does. This is what the editor's
 * previews draw, so a preview is the real crop and never an approximation.
 */
export function frameView(
  photoAspect: number,
  frameAspect: number,
  focus: PhotoFocus | null | undefined,
  crop: PhotoRegion = WHOLE,
): PhotoRegion {
  if (!(photoAspect > 0) || !(frameAspect > 0) || !(crop.width > 0) || !(crop.height > 0)) {
    return crop;
  }
  const cropAspect = (photoAspect * crop.width) / crop.height;
  const widthShare = Math.min(1, frameAspect / cropAspect);
  const heightShare = Math.min(1, cropAspect / frameAspect);
  const fx = Math.min(100, Math.max(0, focus?.x ?? 50)) / 100;
  const fy = Math.min(100, Math.max(0, focus?.y ?? 50)) / 100;
  return {
    x: crop.x + (1 - widthShare) * fx * crop.width,
    y: crop.y + (1 - heightShare) * fy * crop.height,
    width: widthShare * crop.width,
    height: heightShare * crop.height,
  };
}

/** "about a third", "about half": a share said the way a person would. */
export function describeShare(share: number): string {
  const percent = Math.round(share * 100);
  if (percent <= 28) return 'about a quarter';
  if (percent <= 40) return 'about a third';
  if (percent <= 58) return 'about half';
  if (percent <= 70) return 'about two thirds';
  if (percent <= 80) return 'about three quarters';
  return 'most';
}
