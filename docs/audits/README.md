# Audits: index and status

Read this first. Each audit below was written before the fixes it led to. Those that have been
acted on carry a "Status after the fix pass" or "Status as of 2026-12-03" section near the top;
the findings tables under it are left as written, as the record of what was found. Open items
that outlive the audits are in `docs/launch-checklist.md`, under "Open after the 2026-12-03 pass".

## The audits, in date order

| Date       | Document                                    | Covered                                                      | Findings                         | Status                                                                              |
| ---------- | ------------------------------------------- | ------------------------------------------------------------ | -------------------------------- | ----------------------------------------------------------------------------------- |
| 2026-11-30 | `2026-11-30-customer-ui-ux-audit.md`        | Everything a shopper reaches without signing in              | 40 (7 blockers)                  | All implemented; 38 seen fixed in a browser, 1 built but unproven (B1), 1 unrepro'd |
| 2026-12-02 | `2026-12-02-signed-in-audit-buyer.md`       | Signed-in buyer and ordinary member                          | 45 (4 blockers)                  | 44 of 45 confirmed in a browser over two rounds; 1 not in the verifier's tally      |
| 2026-12-02 | `2026-12-02-signed-in-audit-seller.md`      | Sellers, shops, shop members                                 | 55 (9 blockers)                  | 52 of 55 confirmed in a browser; 3 not checked                                      |
| 2026-12-02 | `2026-12-02-accessibility-audit.md`         | WCAG 2.1 AA, every route and overlay                         | 34                               | 33 fixed and verified by axe and a verifier; 1 deliberately not done (A-N6)         |
| 2026-12-03 | `2026-12-03-hover-interaction-audit.md`     | Every hover, pressed and focus style, plus a proposed system | 30                               | 27 fixed in code, 3 partly; none seen in a browser                                  |
| 2026-12-03 | `2026-12-03-style-architecture-audit.md`    | Tokens, hard-coded values, duplicated component styles       | Plan in 8 waves, no finding IDs  | Waves 0-7 done in code; pixel and computed-style diffs never run                    |
| 2026-12-03 | `2026-12-03-style-refactor-handoff.md`      | The rules and file lists for waves 2-7 of the plan above     | Not an audit                     | Complete; living rules are in `src/styles/CLAUDE.md`                                |
| 2026-12-03 | `2026-12-03-performance-and-image-audit.md` | Card motion, image loading, Core Web Vitals (lab only)       | 10 recommendations (P-1 to P-10) | Implementation in progress; nothing committed                                       |

Finding IDs: `B`, `T`, `M`, `F`, `P` (customer), `SB-` (buyer), `SS-` (seller), `A-`
(accessibility), `H-` (hover). The letter after the prefix is the severity (B blocker, S should fix
or serious, M moderate, N minor, P polish).

## The order the work was done

1. Customer audit, then its fix pass (2026-11-30 to 2026-12-02), including checkout and test payments
   (`be864de4`).
2. Signed-in buyer and seller audits (`4e4639ca`), then the fixes in `b79acb72`, `95d28074`,
   `0834934b`, `82717b63`, `e38624a0` and `943a7a95` (security from a code review), with the legal
   drafts in `9d5f6f05`.
3. Verification round one, then `2b5716dd`; the journey suite in `e2e/` (`d8f8ea6a`).
4. Accessibility audit and `54614ff1`; round-two verifier, then `e5fc9973` and `8c5da902`; toasts
   in `41201bb5` and `41aa6e26`; consistency sweep `aa0bdeb6`.
5. Hover audit (`03bb8255`) and style architecture audit (`284ce0a2`), then the implementations
   `c7bdccc1`, `480a2849` and `31b1d228`.
6. Performance audit (`f50a5551`); fixes not started in the repository yet.

## Where the evidence and tools live

- `audit-captures/` holds screenshots, probe results and scripts. It is **git-ignored local
  evidence** that exists on one machine only; paths in the audits are relative to it. Regenerate
  with `pnpm audit:capture sparse|dense`, `node scripts/audit-capture-signed-in.mjs <personas>`.
- `e2e/` is the Playwright journey suite: six core journeys against a production build, phone and
  desktop (`pnpm e2e`). `e2e/README.md` has setup, test data and cleanup.
- `scripts/` holds checks: `check-css-module-keys.mjs`, `check-dead-classes.mjs`,
  `check-unused-tokens.mjs`, `scss-budget.mjs`, `contrast-audit.mjs` (`pnpm audit:contrast`),
  `perf-budget.mjs` (`pnpm perf:budget`), `shell-smoke.mjs`, and two proofs
  (`prove-auth-email.ts`, `prove-account-deletion.ts`).
- Lint guards: `pnpm lint:styles` runs stylelint with the custom rules in `stylelint/` (no literal
  values, semantic colors only, one stylesheet entry, interaction states by mixin) plus the token,
  dead-class and size-budget scripts; `pnpm lint:css-keys` fails on a class a stylesheet does not
  define.
- The verifier's per-finding reports for the buyer, seller and accessibility audits were not kept,
  so row-level "verified" marks in the status tables rest on the totals recorded in commit messages.
