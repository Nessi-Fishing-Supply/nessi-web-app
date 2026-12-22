#!/usr/bin/env bash
# Walkthrough capture: rehearse the five demo journeys at phone and desktop width and screenshot
# every step (e2e/demo/walkthrough.spec.ts).
#
#   pnpm demo:capture
#
# The journeys spend the seeded state (they buy, ship and review seeded items), so the local
# database is reset before each viewport and once more at the end, which leaves it ready for a
# live walkthrough. Needs the local Supabase stack and a production build served by
# `pnpm demo:serve`. Shots land in audit-captures/walkthrough/ (git-ignored).
set -euo pipefail

cd "$(dirname "$0")/.."

for device in phone desktop; do
  bash scripts/demo-reset.sh >/dev/null
  E2E_DEMO=1 pnpm exec playwright test -c e2e/playwright.config.ts --project="demo-$device" "$@"
done

bash scripts/demo-reset.sh
