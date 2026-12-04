/**
 * Early actions: a tap made before the page is interactive is kept, not lost.
 *
 * On a slow phone the server's HTML is on screen for seconds before React hydrates. A tap on
 * "Make an offer" in that window used to land on markup with no handler and do nothing. This
 * script is inlined in the document head (`RootDocument`), so it runs before any of the app's
 * JavaScript. It listens at the document, in the capture phase, for a click or an Enter / Space
 * keydown on an element marked `data-early-action="<name>:<id>"`, records that one intent and
 * marks the control `data-early-pressed` so the shopper sees it was taken. When the island
 * mounts, `useEarlyAction` takes the record and runs the action once, through the same handler a
 * normal tap uses (so `useMemberAction` still resolves the session first).
 *
 * Safety rules, all enforced here or in `takeEarlyAction`:
 * - Only names in `ALLOWED` are kept: actions that open something, saving (which replays as
 *   "save unless already saved", never a toggle) and add to cart (which the server refuses to
 *   add twice). Nothing destructive.
 * - One record at a time: a later tap on any other element supersedes it, and a second tap on the
 *   same control only refreshes it, so a double tap replays once.
 * - Expires after `EARLY_ACTION_MAX_AGE_MS`, and its pressed look goes with it.
 * - Bound to the page it was made on (path + query), and cleared on `pagehide` and on a
 *   back-forward cache restore.
 * - The marker is only in the server paint: once an island is interactive it stops rendering
 *   `data-early-action`, so a hydrated control is never recorded.
 *
 * The function below is serialized with `toString()`, so it must stay self-contained ES5: no
 * imports, no closures over module scope, no syntax a transpiler would rewrite into helpers.
 */

/** How long a recorded tap stays eligible for replay. */
export const EARLY_ACTION_MAX_AGE_MS = 8000;

/** The action names that may be replayed. Keep in step with `ALLOWED` inside the script. */
export const EARLY_ACTION_NAMES = ['add-to-cart', 'make-offer', 'message-seller', 'save'] as const;
export type EarlyActionName = (typeof EARLY_ACTION_NAMES)[number];

export interface EarlyActionRecord {
  key: string;
  at: number;
  path: string;
}

export interface EarlyActionState {
  rec: EarlyActionRecord | null;
  live: Record<string, boolean>;
  maxAge: number;
  clear: () => void;
}

/* eslint-disable no-var -- serialized into the document head; kept ES5 on purpose. */
function installEarlyActionCapture(win: Window & { __nessiEarly?: EarlyActionState }) {
  if (win.__nessiEarly) return;
  var MAX_AGE = 8000;
  var ALLOWED = ['add-to-cart', 'make-offer', 'message-seller', 'save'];
  var doc = win.document;
  var timer = 0;
  var state: EarlyActionState = {
    rec: null,
    live: {},
    maxAge: MAX_AGE,
    clear: function () {
      state.rec = null;
      if (timer) {
        win.clearTimeout(timer);
        timer = 0;
      }
      var marked = doc.querySelectorAll('[data-early-pressed]');
      for (var i = 0; i < marked.length; i++) marked[i].removeAttribute('data-early-pressed');
    },
  };
  win.__nessiEarly = state;

  function record(target: EventTarget | null) {
    var el =
      target && (target as Element).closest
        ? (target as Element).closest('[data-early-action]')
        : null;
    var key = el ? el.getAttribute('data-early-action') || '' : '';
    var name = key.split(':')[0];
    if (state.rec || timer) state.clear();
    if (!el || !key || ALLOWED.indexOf(name) === -1 || state.live[key]) return;
    state.rec = { key: key, at: Date.now(), path: win.location.pathname + win.location.search };
    el.setAttribute('data-early-pressed', 'true');
    timer = win.setTimeout(state.clear, MAX_AGE) as unknown as number;
  }

  doc.addEventListener(
    'click',
    function (event) {
      record(event.target);
    },
    true,
  );
  doc.addEventListener(
    'keydown',
    function (event) {
      if (event.key === 'Enter' || event.key === ' ') record(event.target);
    },
    true,
  );
  win.addEventListener('pagehide', function () {
    state.clear();
  });
  win.addEventListener('pageshow', function (event) {
    if ((event as PageTransitionEvent).persisted) state.clear();
  });
}
/* eslint-enable no-var */

/** The inline script for the document head. */
export const EARLY_ACTION_SCRIPT = `(${installEarlyActionCapture.toString()})(window);`;
