export const BODY_CLASS_BOTTOM_BAR = 'hasBottomBar';
export const BODY_CLASS_TOP_BAR = 'hasTopBar';
export const BODY_CLASS_TOP_BAR_DESKTOP = 'hasTopBarDesktop';
export const ACCOUNT_TRIGGER_ID = 'shell-account-trigger';
export const ACCOUNT_MENU_ID = 'shell-account-menu';
export const KEYBOARD_CLOSE_DEBOUNCE_MS = 150;
/** visualViewport.height < innerHeight * ratio ⇒ the on-screen keyboard is open. */
export const KEYBOARD_VIEWPORT_RATIO = 0.75;

/**
 * The pathname the 404 document draws its shell for, on the server and in the browser alike
 * (see `context/shell-pathname.tsx`). A plain module, so the server `global-not-found` reads the
 * string itself rather than a client reference.
 */
export const NOT_FOUND_PATHNAME = '/_not-found';
