# Shell Feature

## Overview

The shell owns everything that used to live in the 567-line `Navbar` but is not navigation chrome: session-wide hooks, the auth modals, the `?login`/`?register` URL contract and sign-out. It is the foundation for the SP1 navigation shell (`docs/superpowers/specs/2026-09-02-redesign-sp1-navigation-shell-design.md`). This file is a stub — step 8 of SP1 rewrites it once the TopBar, BottomTabBar and Account Hub have landed.

## Architecture (step 2)

- **types.ts** — `TabId`, `NavGateReason`, `GuestGateReason`, `Continuation`, `GateState`, `TopBarVariant`, `TopBarDesktopVariant`
- **constants.ts** — body class names, account trigger/menu ids, keyboard heuristic constants
- **config/routes.ts** — pure route registry: `TABS`, `SHELL_ROUTES`, `DEFAULT_SHELL_CONFIG`, `DASHBOARD_TITLES`, `getDashboardTitle()`, `getShellConfig(pathname)`. No effects; table-tested.
- **stores/auth-modal-store.ts** — `useAuthModalStore` (Zustand + `createSelectors`, not persisted): which auth modal is open, the invite token, `returnFocusTo`, and the post-login `continueWith` continuation
- **stores/shell-store.ts** — `useShellStore` (not persisted): search overlay, account menu, context sheet, seller onboarding, `gate`, `pendingSell`, `keyboardOpen`, `signingOut`; `openGate()` short-circuits guest reasons to the login modal at `lg`
- **utils/sanitize-return-to.ts** — `sanitizeReturnTo()`: same-origin path check for `?returnTo=`. **Security boundary.** Accepts a value only when it contains no ASCII control character (`/[\x00-\x1f\x7f]/`), starts with `/`, does not start with `//`, and contains neither `\` nor `://`. The control-character rule is the one that is easy to drop and expensive to lose: the WHATWG URL parser strips tab/CR/LF _before_ parsing, so `/\t/evil.com` reads as a same-origin path to a naive check and then resolves to `https://evil.com/` — an open redirect fired mid-login. Reject the whole C0 range plus DEL, not just the three characters the parser strips today. Changes here must keep the `new URL(value, origin).origin` assertions in `__tests__/sanitize-return-to.test.ts` green.
- **hooks/use-logout.ts** — `useLogout(redirectTo = '/')`: the single sign-out implementation
- **components/session-effects/** — renders `null`; mounts `useCartMerge`, `useRecentlyViewedMerge`, `useRealtimeUnreadCount`, `useRealtimeNotifications`, `useOnlineStatus`, the context-change query invalidation and the sign-out watcher. **The only subscriber of the two realtime channels.**
- **components/auth-query-listener/** — renders `null`; the only `useSearchParams` consumer in the shell (mounted under `<Suspense fallback={null}>`). Handles `login`, `register`, `invite`, `verified`, `auth_error`, `account_deleted`, `returnTo`, then strips them in one `history.replaceState`.
- **components/auth-modals/** — the Login/Register `Modal` pair; runs the continuation on success. The accepted-invite shop name is a `useRef`, not state: `OtpInput` fires `onInviteAccepted()` and `onSuccess()` in one synchronous stretch, so a scheduled state update would never reach `handleRegisterSuccess`.

## URL contract

- `?login=true[&returnTo=<same-origin path>]` — guest: login modal (continues to `returnTo` after sign-in); member: strip, and `router.replace(returnTo)` when valid
- `?register=true[&invite=<token>]` — guest: register modal; member with invite: `router.replace('/invite/<token>')`
- `?verified=true`, `?auth_error=true`, `?account_deleted=true` — toast (+ login modal for guests on the first two)
- The proxy sends guests from `/dashboard/*` and `/shop/transfer/*` to `/?login=true&returnTo=<encoded pathname + search>`

## Key patterns

- In-app auth gates call `useAuthModalStore.getState().openLogin({ continueWith })` / `openRegister(undefined, { continueWith })` — always pass where the user was going. Never link to `/auth/login` or `/register`.
- `close()` clears the continuation (a dismissed modal never continues); `takeContinuation()` returns it exactly once — call it **before** `close()`.
- Intentional sign-outs go through `useLogout`, which sets `signingOut` first so the `SessionEffects` watcher does not toast or soft-navigate during the synchronous `SIGNED_OUT` event.
