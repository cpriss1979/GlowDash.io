# GlowDash Finance — Coastal Glass update

Updated December 12, 2026. This update targets the existing static application served from `index.html`.

## Implemented

- Permanent Finance palette, white cards, compact consistent forms, readable borders and focus states; removed the accumulated workbook CSS overrides.
- One owner/month/year/search/Add toolbar with Undo/Redo; dynamic owner cards; savings and goals inside account disclosures; full-width Income above Bills; text navigation dock.
- Compact account/person management, recurring schedules, reconciliation, directly visible account-grouped archive records, and selection-safe Recently Removed actions.
- Shared day, month, year, year-only and range controls; one open calendar; Escape/outside-click/navigation/modal cleanup; leap-day, invalid-input and date-bound handling.
- Print selection by owner, period and report section; select-all/count/disabled-empty selection; separate print output that excludes the dashboard navigation.
- Mobile registers stack into readable cards. Currency values stay together even beside long account names. Cache versions were updated in `index.html`.

## Components and bug fixes

`workbookPopup`, `form`, `financeAddMenu`, `financeMonthField`, `financeDateField`, `financeYearField`, `financeRangeField`, `financeFooter`, and the owner/savings/print renderers provide shared controls. The previous independent calendar controls and legacy date formatter could coexist without coordinated cleanup. A single calendar owner now removes the prior popup before opening another. Dialog close synchronously removes its calendar; delayed close events cannot remove another dialog's new calendar. Date inputs opt out of the legacy formatter.

Finance styling is scoped to `.coastal-finance`, `.wb-finance-popup` and `.coastal-calendar` in one named cascade layer. Scoped important declarations override legacy unlayered theme rules. The global automatic-contrast routine skips these fixed-palette surfaces. Other pages retain their existing appearance system.

## Files

Application: `index.html`, `cash-flow.js`, `finance-workbook.css`; small Finance-specific integrations in `dashboard-appearance.js`, `dashboard-layout.js`, `master-redesign.js`, and `mobile-app.js`.

Tests: `tests/finance-coastal.test.mjs` (new), `tests/finance-browser.test.mjs`, `tests/finance-core.test.mjs`, `tests/finance-sync.test.mjs`, `tests/appearance-browser.test.mjs`, `tests/home-browser.test.mjs`.

Financial calculation engines (`cash-flow-core.js`, `finance-tools.js`), Firebase synchronization implementation, login implementation and security rules were not changed. Existing tests were aligned with required description fields, existing end-of-day opening-balance semantics, current SDK mocks, confirmation controls and existing protected-page toolbar behavior. Home screenshot paths were moved into the writable project audit directory.

## Verification

| Check | Result |
| --- | --- |
| `npm run test:finance` | 14 passed |
| `node --test tests/firebase-login.test.cjs` | 14 passed |
| Existing Finance browser suite | 13 passed |
| Final `tests/finance-coastal.test.mjs` browser suite | 6 passed |
| Home and appearance browser suites | 12 passed |
| `npm run build` | Passed, with static/framework caveat below |
| Modified JavaScript syntax and `git diff --check` | Passed |

Browser commands use `PLAYWRIGHT_MODULE=/opt/codex/cua_node/lib/node_modules/playwright/index.mjs` and system Chromium. Serve the static root on localhost:3000 before running them. Home/appearance runs used a launch adapter selecting `/usr/bin/chromium`. The combined browser log records all 13 existing Finance tests passing and one new test selector failure; the final six-test Coastal run fixes that selector and passes. Counts above summarize the final results of 59 distinct tests, not one single combined run.

Results and exact command output are included under `audit-results/coastal/`. Browser tests use isolated synthetic fixtures and block external network requests. They cover actual form submissions, balances, transfers, duplicate income protection, historical edits, delete/restore, undo/redo, failed-save rollback, reconciliation, savings allocation, calendar lifecycle, scoped colors, responsive layouts and print content. Screenshots and a generated print PDF are included.

No live financial records were modified by testing. No live account was signed in for verification. Changes outside Finance are limited to the Finance-specific integration conditions listed above; Home and appearance browser regression tests check the surrounding dashboard.

## Limitations and delivery

- Live Firebase multi-device synchronization and shared-account permissions were not exercised against a real account. Mock synchronization and login/security regression tests do not substitute for that acceptance check.
- Print invocation, report content, print CSS and PDF generation were verified. The environment's Chromium policy sets `PrintingEnabled: false` and `DisablePrintPreview: true`; the native print dialog therefore could not be verified. No browser policy was changed.
- The repository's framework build succeeds, but its pre-existing `app/route.ts` serves an older embedded `lib/dashboard-html.ts` snapshot rather than the current static `index.html`. That wrapper has not been migrated. This package updates the static application; deploying the framework wrapper alone will not serve this redesign.
- Existing browser-native confirmation prompts for selected destructive/unsaved/reconciliation flows remain. This does not claim every confirmation has been converted into a custom Coastal dialog.
- This is an implementation and tested static-app update, not a claim that every production acceptance condition above has been verified. No deployment, commit or push was performed.

The update ZIP contains replacement application files, tests and this report. Back up the existing project, then copy the application files into its root while retaining all unchanged assets. Do not replace stored dashboard data. Screenshots/logs are evidence from synthetic fixtures, not production data.
