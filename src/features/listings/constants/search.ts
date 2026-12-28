/**
 * DOM id of the SearchOverlay's text input.
 *
 * Shared with `SearchPill` (src/features/shell/components/search-pill), which opens the overlay
 * inside `flushSync` and then focuses this element synchronously in the same user-activation
 * task so iOS shows the keyboard on the first tap.
 */
export const SEARCH_OVERLAY_INPUT_ID = 'search-overlay-input';
