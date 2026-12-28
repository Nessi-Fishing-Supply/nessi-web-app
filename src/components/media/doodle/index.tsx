/**
 * Doodles: the drawings an empty, finished, missing or failed state shows in place of a stock
 * glyph. One drawing per meaning, in the same hand as the category illustrations
 * (`features/editorial/components/category-art`), whose rules these keep:
 *
 * - One plate. A square of 120 units. The subject is centered, about 80 units across, and stays
 *   10 units clear of the sides; only a fishing line may run off the top.
 * - One line. Forest green ink (`--text-brand`), bold, round caps and joins, no dashes, no
 *   shading. The weight is the frame's to set (`--art-line`), in screen pixels: the stroke does
 *   not scale with the drawing. Nothing is detailed finer than the line can say at 80px: no two
 *   strokes run closer than about eight units.
 * - Line on paper. A body is never filled with a paper color, so a doodle sits on any ground:
 *   where one thing passes behind another, its line simply stops. Two fills only. `ink` is a
 *   part filled solid with the line's own green, with `cut` for a line drawn across it in the
 *   paper's color (`--art-ground`, the page unless the frame says otherwise); `accent` is the one
 *   small orange part a drawing is allowed (solid red, `alert`, on the declined payment only).
 * - One mark of attention. `Ticks`: three short strokes fanning from a point in the open corner
 *   of the plate, the way a doodle says "look".
 * - Still. Nothing animates, in or otherwise.
 *
 * Each drawing is its own file, so a page ships only the ones it shows: import it from there
 * (`import { CartDoodle } from '@/components/media/doodle/cart'`), never from this index. The
 * bundler keeps a file whole: while all of them shared one, every page downloaded every drawing.
 * This index is for the component library page and the test, which show them all.
 *
 * Decoration only: the words beside a doodle say what happened, so every plate is hidden from
 * assistive technology. Server-rendered; no client JavaScript and no image request.
 */
export { CartDoodle } from './cart';
export { SearchDoodle } from './search';
export { NetDoodle } from './net';
export { FiltersDoodle } from './filters';
export { MessagesDoodle } from './messages';
export { ReviewsDoodle } from './reviews';
export { SalesDoodle } from './sales';
export { OrdersDoodle } from './orders';
export { SavedDoodle } from './saved';
export { FollowingDoodle } from './following';
export { ShieldDoodle } from './shield';
export { DoneDoodle } from './done';
export { AddressDoodle } from './address';
export { ShopDoodle } from './shop';
export { SwitchDoodle } from './switch';
export { LockDoodle } from './lock';
export { BellDoodle } from './bell';
export { HookDoodle } from './hook';
export { SnappedDoodle } from './snapped';
export { DeclinedDoodle } from './declined';
export { WaitingDoodle } from './waiting';
export { PhotosDoodle } from './photos';
