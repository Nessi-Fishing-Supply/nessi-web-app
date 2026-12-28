# OTP Auth Refactor — Email Link to One-Time Code Verification

**Date:** 2026-03-23
**Status:** Shipped 2026-03-23 — historical record
**Scope:** Registration verification, password reset, onboarding gating

> **Status: shipped — historical record.** `OtpInput` (`8a1b5237`) and the multi-step
> `/auth/reset-password` page (`d908a799`) both landed on 2026-03-23. Several things read differently
> today and are corrected inline below. For how auth behaves now, read `src/features/auth/CLAUDE.md` —
> the repo is the source of truth, not this document.
>
> **The code is 8 digits, not 6.** This document specified 6, and 6 is what shipped — wrongly. The
> hosted Supabase project emails 8-digit codes, so `OtpInput` rendered six boxes and auto-submitted
> after six digits; in the words of the fix, signup, password reset and email change "could never
> accept a real code". `a5c58b6e` (2026-09-01) corrected it by extracting `OTP_LENGTH = 8`
> (`src/features/auth/constants.ts:11`), which now drives every box, the paste slice and the
> aria-label. It must match Authentication → Email → "Email OTP Length" in the hosted project and
> `[auth.email] otp_length` in `supabase/config.toml:211`. Every "6" below now reads `OTP_LENGTH`
> rather than a hardcoded 8, because the number is a project setting, not a design choice.
>
> **`Navbar` no longer exists.** Its session-wide hooks, auth modals and `?login`/`?register` URL
> contract are `src/features/shell/`; the visible chrome is `src/components/navigation/top-bar/`.
> The `navbar` paths in §Navbar Changes are historical.

## Problem

Nessi uses email link-based verification for both signup and password reset. Users must leave the app, open their email, click a link, get redirected back, and then sign in manually. This creates friction, especially for users mid-purchase who just need an account to check out.

## Solution

Replace link-based email verification with emailed one-time codes for both signup and password reset. Users stay in the app the entire time. Registration becomes a two-step modal (form then code input). Password reset becomes a multi-step page. Onboarding is no longer forced after login — a persistent banner nudges users instead.

## Design Decisions

| Decision            | Choice                                        | Rationale                                                                           |
| ------------------- | --------------------------------------------- | ----------------------------------------------------------------------------------- |
| Verification method | Emailed OTP code                              | Modern UX standard, user stays in-app                                               |
| Both flows          | OTP for signup AND password reset             | Consistent UX, one pattern to learn                                                 |
| Registration UI     | Modal with in-place step transition           | User never leaves their current page (critical for checkout conversion)             |
| Password reset UI   | Standalone page at `/auth/reset-password`     | Infrequent flow, benefits from a dedicated URL                                      |
| Post-verification   | Auto-login + welcome toast                    | Zero friction — user just proved email ownership                                    |
| Onboarding          | Remove forced redirect, use persistent banner | Purchases don't require a complete profile; don't block the primary conversion path |
| Shared component    | Single `OtpInput` component for both flows    | DRY, consistent behavior and styling                                                |

## Flow 1: Registration (Modal)

### User Journey

1. User clicks "Sign Up / Log In" in navbar
2. Switches to Register modal, fills out form (first name, last name, email, password, terms)
3. Submits → `POST /api/auth/register` creates user via admin client
4. Modal transitions in-place from form to OTP verification step
5. User sees: their email displayed, `OTP_LENGTH` input fields for the code, "Resend code" link
6. User checks email, receives the code (Supabase template uses `{{ .Token }}`)
7. User enters or pastes code → auto-submits when every digit is entered
8. Client calls `supabase.auth.verifyOtp({ email, token, type: 'signup' })`
9. Session established automatically (Supabase sets cookies via browser client)
10. Modal closes, `AuthProvider` picks up session via `onAuthStateChange`
11. Toast: "Welcome to Nessi! Your account is ready."
12. User stays on current page (product page, cart, homepage — wherever they were)
13. Persistent "Complete your profile" banner appears in `OnboardingBanner`

### Error Handling

- **Invalid code:** "Invalid code. Please try again." — fields clear, focus returns to first input
- **Expired code:** "Code expired. We've sent a new one." — auto-resend, fields clear
- **Network timeout:** Standard 8-second timeout with retry messaging
- **Duplicate email:** Same as today — 409 from register API, "Account already exists" with sign-in link

### Registration Modal State

The register modal becomes a two-step component:

- **Step 1 — Form:** Current registration form (unchanged fields)
- **Step 2 — OTP:** Shared `OtpInput` component with the registered email

Internal state (`step: 'form' | 'otp'`) manages which content is displayed. The email from step 1 is stored in component state and passed to step 2.

## Flow 2: Password Reset (Page)

### User Journey

1. User clicks "Reset your password" in login modal
2. Login modal closes, navigates to `/auth/reset-password`
3. Multi-step form on one page:

**Step 1 — Email:**

- User enters email, clicks "Send Code"
- Calls `supabase.auth.resetPasswordForEmail(email)` (no `redirectTo` needed)
- Supabase sends the code by email (template uses `{{ .Token }}`)
- Form advances to step 2

**Step 2 — OTP:**

- Same shared `OtpInput` component
- User enters code → calls `supabase.auth.verifyOtp({ email, token, type: 'recovery' })`
- On success, session is established (Supabase logs user in as part of recovery)
- Form advances to step 3

**Step 3 — New Password:**

- User enters new password + confirmation
- Calls `supabase.auth.updateUser({ password })`
- On success → toast "Password updated!" → redirect to homepage (user is now logged in)

### Error Handling

- **Invalid code:** Same as registration — clear fields, show error, focus first input
- **Expired code:** Auto-resend with messaging
- **Password validation:** Same rules as registration (8+ chars, uppercase, lowercase, digit)
- **Passwords don't match:** Client-side validation before submission

### Route Changes

- **Create** `/auth/reset-password` page with multi-step form
- **Delete** `/auth/forgot-password` page and styles
- **Delete** `/auth/callback` page and styles (no longer needed for either flow)
- **Update** `proxy.ts` guard from `/auth/forgot-password` to `/auth/reset-password`

## Shared OTP Component

**Location:** `src/features/auth/components/otp-input/`

### Behavior

- `OTP_LENGTH` individual input fields, one digit each
- Auto-focus first field on mount
- Auto-advance to next field on digit entry
- Backspace moves to previous field and clears it
- Full paste support — paste "12345678" and all fields populate
- Auto-submit when all `OTP_LENGTH` digits entered (no button needed)
- Loading spinner while verifying
- Error state clears fields and refocuses first input
- "Resend code" link with 60-second cooldown timer (shows countdown: "Resend code in 47s")

### Props

```typescript
interface OtpInputProps {
  email: string;
  type: 'signup' | 'recovery' | 'email_change';
  onSuccess: () => void;
  onResend: () => Promise<void>;
}
```

### Accessibility

- `aria-label` on each input, reading "Verification code digit N of `OTP_LENGTH`" (`src/features/auth/components/otp-input/index.tsx:179`)
- `inputMode="numeric"` + `pattern="[0-9]"` for mobile number keyboard
- `autocomplete="one-time-code"` on a hidden input that captures the full code (iOS/Android auto-fill targets a single input), then distributes digits to visual inputs programmatically
- Inputs wrapped in a `role="group"` with `aria-label="Verification code"`
- `aria-describedby` linking to instruction text ("Enter each digit of the {OTP_LENGTH}-digit verification code below.")
- Error messages with `role="alert"` and `aria-live="assertive"`
- Screen reader announcement on auto-submit: "Verifying code..."
- Minimum 44x44px tap target on each input field (mobile)

## Onboarding Gating Changes

### What Changes

- `LoginForm` no longer calls `checkOnboardingComplete()` after successful login
- Registration OTP flow does not check onboarding — auto-logs in and closes modal
- `proxy.ts` keeps existing guard: redirects away from `/onboarding` if already complete
- `proxy.ts` does NOT force users to `/onboarding` if incomplete

### Persistent Banner

`OnboardingBanner` (`src/components/navigation/onboarding-banner/`) shows a "Complete your profile" message when the authenticated user's `onboarding_completed_at` is null. Links to `/onboarding`. Dismissible per session (via `sessionStorage`) but reappears on next visit. The `NotificationBar` this was designed against was retired with the `Navbar`; only its dismissal key survived (`onboarding-banner/index.tsx:11`).

**Data source — decision reversed.** The design said to pass an `onboardingComplete` boolean down from the navbar so the bar stayed presentational. The shipped banner is self-contained instead: it calls `useAuth()` and `useMember()` itself and takes no props, and the app shell renders it bare (`src/features/shell/components/app-shell/index.tsx`). There is no parent left to hold that state.

### Action Gating (Out of Scope)

Seller-specific actions (create listing, open shop) will check onboarding status and redirect to `/onboarding` when those features are built. Not part of this refactor.

## Service Layer Changes

### New Functions in `auth.ts`

```typescript
// Verify an OTP code (used by the signup, recovery and email-change flows)
export const verifyOtp = async (data: {
  email: string;
  token: string;
  type: 'signup' | 'recovery' | 'email_change';
}) => { ... };
```

### Modified Functions

- `forgotPassword()` — remove `redirectTo` option (no longer redirecting via link). Rename to `sendResetCode()` for clarity.
- `register()` — response handling changes (no more "check your email for a link" message)
- `resendVerification()` — unchanged, works for signup OTP resend only. **Note:** For the password reset flow, resending a recovery code requires calling `sendResetCode()` (which calls `resetPasswordForEmail`), NOT `resendVerification()`. Supabase's `resend()` only supports `type: 'signup'`. The `OtpInput` component's `onResend` prop abstracts this — the registration modal wires it to `resendVerification()`, the reset password page wires it to `sendResetCode()`.

### Removed Dependencies

- `checkOnboardingComplete()` call removed from `LoginForm`
- `emailRedirectTo` removed from `/api/auth/register` route
- `onboarding.ts` service — no longer called from auth flows. Keep the file for now; it will be used by the onboarding banner and future action-gating logic. **Neither happened:** `src/features/auth/services/onboarding.ts` still exists but `checkOnboardingComplete()` has no caller outside its own test — `OnboardingBanner` reads `onboarding_completed_at` off `useMember()` directly.

## Navbar Changes

### State Removed

- `isResendModalOpen` — gone (resend is inline in OTP component)
- `loginBanner` — gone (no more "Email verified!" banner in login modal)
- `?verified=true` query param handling — gone
- `?auth_error=true` query param handling — gone
- Resend verification modal — gone

### State Modified

- `handleRegisterSuccess` — instead of closing modal + showing toast, transitions modal to OTP step
- Register modal gets internal step state

### Login Modal

- `LoginForm` loses `banner` prop, `onResendVerification` prop
- "Forgot your password?" text becomes "Reset your password"
- Link target changes from `/auth/forgot-password` to `/auth/reset-password`
- Unverified email error handling changes — instead of showing "Resend verification email" link that opens a separate modal, show inline "Resend verification code" that opens the OTP step with a fresh code

## Files Affected

### New Files

- `src/features/auth/components/otp-input/index.tsx` — shared OTP input component
- `src/features/auth/components/otp-input/otp-input.module.scss` — OTP styles
- `src/app/(frontend)/auth/reset-password/page.tsx` — multi-step reset page
- `src/app/(frontend)/auth/reset-password/reset-password.module.scss` — reset page styles

### Modified Files

- `src/features/auth/services/auth.ts` — add `verifyOtp()`, rename `forgotPassword()` to `sendResetCode()`, remove `emailRedirectTo`
- `src/features/auth/components/registration-form/index.tsx` — add OTP step transition
- `src/features/auth/components/login-form/index.tsx` — remove `checkOnboardingComplete`, remove `banner` prop, update forgot password link, clean up banner/resend styles from `login-form.module.scss`
- `src/features/shell/` — the session-wide hooks, auth modals and `?login`/`?register` URL contract that used to live in `Navbar`: remove resend modal state, remove query param handling, update register success handler. The visible chrome is `src/components/navigation/top-bar/`.
- `src/app/api/auth/register/route.ts` — remove `emailRedirectTo` from `signUp()` options
- `src/app/api/auth/callback/route.ts` — simplify for backwards compat. Update recovery redirect target from `/auth/callback?status=recovery` to `/auth/reset-password` (since the callback page is deleted). Keep handling old signup links gracefully (redirect to homepage with login prompt).
- `src/proxy.ts` — update route guard from `/auth/forgot-password` to `/auth/reset-password`
- `src/features/auth/validations/auth.ts` — add OTP validation schema if needed
- `src/features/auth/types/forms.ts` — add OTP-related form types, remove orphaned `ForgotPasswordFormData`
- `src/features/auth/CLAUDE.md` — update documentation
- `src/components/navigation/onboarding-banner/` — onboarding banner logic

### Deleted Files

- `src/app/(frontend)/auth/forgot-password/page.tsx`
- `src/app/(frontend)/auth/forgot-password/forgot-password.module.scss`
- `src/app/(frontend)/auth/callback/page.tsx`
- `src/app/(frontend)/auth/callback/callback.module.scss`
- `src/features/auth/components/resend-verification-form/index.tsx`
- `src/features/auth/components/resend-verification-form/resend-verification-form.module.scss`
- `src/features/auth/components/forgot-password-form/index.tsx` — replaced by reset-password page
- `src/features/auth/components/reset-password-form/index.tsx` — absorbed into the new multi-step reset-password page

## Supabase Dashboard Changes (Manual)

These must be done by the developer in the Supabase Dashboard before testing:

1. **Authentication > Email Templates > "Confirm signup"** — change template body to show `{{ .Token }}` (the one-time code) instead of the confirmation link
2. **Authentication > Email Templates > "Reset password"** — change template body to show `{{ .Token }}` instead of the reset link
3. **Authentication > Settings** — review OTP expiry duration (default: 1 hour). Consider reducing to 10-15 minutes for security.
4. **Authentication > Rate Limits** — note the default 60-second rate limit between emails for the same user. The OTP component's 60-second resend cooldown matches this. Auto-resend on expiration should also respect this limit and handle rate-limit errors gracefully ("Please wait before requesting a new code").

## Test Updates

### New Tests

- `otp-input` component tests: digit entry, auto-advance, backspace, paste, auto-submit, error state, resend cooldown, accessibility
- `verifyOtp` service tests: success, invalid code, timeout, network error
- Reset password page tests: multi-step flow, step transitions
- Registration modal OTP step tests: step transition from form to OTP

### Modified Tests

- `login-form` tests: remove `checkOnboardingComplete` assertions, remove banner tests
- `registration-form` tests: add OTP step transition assertions
- shell tests (`src/features/shell/components/auth-modals/__tests__/`, `auth-query-listener/__tests__/`): remove resend modal assertions, remove query param handling
- `/api/auth/register` route tests: verify `emailRedirectTo` is no longer in the signUp call
- `proxy.test.ts`: update `/auth/forgot-password` tests to `/auth/reset-password`, update `/auth/callback` page tests for the deleted page
- `onboarding.test.ts`: keep as-is (service is retained for banner/action-gating use)

### Removed Tests

- `resend-verification-form` tests — component is deleted
