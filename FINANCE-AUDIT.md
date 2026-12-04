# Finance Workbook audit and repair

Prepared December 3, 2026 (America/Chicago). Source: the supplied `my_dashboard.io-main.zip`.

## Delivery and preservation

This is the complete uploaded project with focused repairs, tests and this report.
The original uploaded ZIP was retained untouched. Work was isolated on a local
`fix/finance-workbook` branch with a baseline source commit. No production account,
financial record, Firebase database, remote repository or deployment was modified.
No CSS, theme, layout or unrelated dashboard feature was redesigned.
Account labels now preserve saved names; the alternative deposit form gains the
same existing separate-deposit checkbox used by other deposit forms.

The active workbook is loaded by the root `index.html`. Open that entry point
through a local HTTP server to review this version. The archive also contains
older HTML copies, nested ZIPs, and a separate Next/vinext application.
`app/route.ts` serves `lib/dashboard-html.ts`, an older embedded dashboard that does
**not** load this Finance Workbook. That separate application was not rewritten or
built. Deploying it will not demonstrate these workbook repairs. No deployment was
performed; review the root static site on a non-main branch before publication.

## Confirmed causes and repairs

| Cause | Evidence from original source | Repair |
|---|---|---|
| Account labels stripped “Checking” or “Savings” from the saved name and substituted the stored type | An account named `Test Savings` with stored type `checking` displayed `Test Checking`, concealing the mismatch | Keep the exact name and append the actual type only when needed: `Test Savings · Checking`. Selectors continue using account IDs. Correctly typed test accounts display `Test Checking` and `Test Savings`. |
| Historical calculations reversed all edits saved after the selected cutoff | A $20 November deposit entered in December left November at $100 instead of $120 | Calculate from effective transaction dates and current corrections/deletions. Reconstruct older opening-balance snapshots only when the current opening date is later than the requested date. |
| Edits mutated the saved model before persistence; the shared save function swallowed storage errors and the form closed first | Forced localStorage failure closed the purchase form as if it succeeded | Edit a separate model, require successful scoped storage persistence before reporting success, roll back failed changes in place, and retain the form for retry. This also protects undo and restoration commits. |
| Duplicate-income checks only compared occurrences of the same recurring rule | Recording the same standalone deposit again succeeded; direct confirmation could bypass matching a bank deposit | Check cleared scheduled and standalone deposits by account ID, amount and posting date. Existing “Additional separate bank deposit” explicitly permits distinct equal deposits. Linking an existing bank credit to scheduled income remains a single credit. No existing records are automatically deleted. |
| Deferred sync snapshots were applied despite a dirty/conflicted local model | Mocked real sync source applied a remote snapshot after a rejected write; application count rose from 1 to 2 | Deferred updates require a clean, non-conflicted local state. Revision conflicts retain local edits. |
| A new purchase dated before its opening balance could be stored but excluded from cleared calculations | Source inspection showed the form accepted dates the engine deliberately treats as already inside the opening balance | Reject new purchases before the opening date with an explicit correction message. Historical income retains its existing included-in-opening workflow. |

The account-label defect does not prove how a particular saved account acquired
its type. A name alone is insufficient to change its financial classification.
Existing types and IDs are preserved; use Edit account to correct a real mismatch.

## Review scope

Reviewed the active `cash-flow-core.js` event generation, opening-balance tags,
forecast and transfer rules; `finance-tools.js` recurrence revisions, bill linkage,
undo and migration; and all of `cash-flow.js` account, income, bill, purchase,
transfer, savings, reconciliation, register, history and persistence paths.
Reviewed `sync-core.js`, `firebase-sync.js`, the root HTML storage/scope/backup
bridge, and the finance consumers in widget connections, personalization,
sharing, layout/printing and amortization. Traced the older inline finance
implementation and adapters to establish which renderer and data model are active.
`finance-workbook.js` is only a comment; the real workbook renderer is in
`cash-flow.js`. Older bundled snapshots are retained as supplied, not presented as
independently repaired applications.

The existing core already passed the tested same-day transfer, pending/cleared,
opening-balance and recurrence cases. It was not replaced. Deleted-account
filtering and UUID creation also passed. Reported one-sided transfers and recurrence
failures were not reproduced in these supported scenarios; no speculative data
migration or schedule rewrite was added.

## Files changed

- `cash-flow.js`: exact account labels, isolated edits, checked persistence and rollback,
  duplicate-deposit validation, pre-opening purchase validation, historical calculation integration.
- `finance-tools.js`: reference-preserving rollback and effective-date historical opening snapshots.
- `firebase-sync.js`: deferred-update conflict guard.
- `index.html`: cache-version updates for the three changed runtime scripts only.
- `package.json`: two test commands; existing application dependencies unchanged.
- `tests/finance-core.test.mjs`, `tests/finance-browser.test.mjs`, `tests/finance-sync.test.mjs`,
  `tests/README.md`: executable isolated tests and instructions.
- `audit-results/`: actual test outputs, including expected failures against original code.
- `FINANCE-AUDIT.md`: this report.

## Independently calculated balances

All automated expected values are literal integer cents, not values derived from
application forecasts. Each action below is asserted when executed. Checking and
savings begin at $100 and $50 respectively.

Core sequence (actual matched expected at every step):

| Action | Expected checking | Expected savings | Actual |
|---|---:|---:|---|
| Starting balances | $100 | $50 | $100 / $50 |
| Schedule $20 expected income | $100 | $50 | $100 / $50 |
| Receive that income | $120 | $50 | $120 / $50 |
| Add $30 unpaid bill | $120 | $50 | $120 / $50 |
| Mark bill pending | $120 | $50 | $120 / $50 |
| Clear bill | $90 | $50 | $90 / $50 |
| Record $10 purchase | $80 | $50 | $80 / $50 |
| Transfer $25 checking → savings | $55 | $75 | $55 / $75 |
| Edit transfer to $20 | $60 | $70 | $60 / $70 |
| Delete transfer | $80 | $50 | $80 / $50 |
| Restore transfer via undo | $60 | $70 | $60 / $70 |
| Edit purchase to $5 | $65 | $70 | $65 / $70 |
| Undo purchase edit | $60 | $70 | $60 / $70 |
| Reconcile checking with +$3 | $63 | $70 | $63 / $70 |
| Advance through next month with only expected/unpaid repeats | $63 | $70 | $63 / $70 |
| Serialize/reload model | $63 | $70 | $63 / $70 |

Browser sequence, using actual forms and stored state:

| Action | Checking cleared / available | Savings cleared | Actual |
|---|---:|---:|---|
| Opening | $100 / $100 | $50 | Matched |
| $10 purchase | $90 / $90 | $50 | Matched |
| $25 completed transfer | $65 / $65 | $75 | Matched |
| $20 expected income | $65 / $65 | $75 | Cleared asserted unchanged |
| Receive $20 | $85 / $85 | $75 | Cleared asserted $85 |
| $30 unpaid bill | $85 / $55 | $75 | Matched |
| Bill pending | $85 / $55 | $75 | Matched; no second reservation |
| Bill cleared | $55 / $55 | $75 | Matched; no second deduction |
| Delete transfer | $80 / $80 | $50 | Both cleared balances matched |
| Undo deletion | $55 / $55 | $75 | Both cleared balances matched |
| Reconcile checking to $60 | $60 / $60 | $75 | Checking asserted $60 |
| Reload browser page | $60 / $60 | $75 | Full stored model matched; checking $60 |

Additional executed checks include:

- Pending $25 transfer: checking cleared $100, available $75; savings cleared/available $50.
  Completing it gives $75 in each account and preserves the $150 total.
- $10 overdue bill plus $20 current bill: checking cleared $100, available $70,
  even with $999 expected income. A $15 savings fund leaves savings cleared $50,
  available $35.
- Delete $10 purchase and $25 transfer, then restore both through Recently removed:
  $65/$75 → $75/$75 → $100/$50 → $65/$75.
- November purchase entered in December, edited, deleted and restored: both November
  and December checking balances $90 → $85 → $100 → $85.
- Two equal $20 credits: first reaches $120; duplicate rejected at $120; explicitly
  separate deposit reaches $140. Attempted additional scheduled confirmation is rejected.
- Link a recorded $20 bank credit to expected salary: checking stays $120; undoing
  that linkage still leaves $120.
- Real account creation gives distinct IDs and correct names/types/starting balances.
  Deleted savings is excluded from the active purchase selector.
- Failed storage write leaves saved records unchanged and the form open; retry of
  an account-name edit succeeds without stale references or added transactions.
- Recurrence: month-end clamping, leap February, weekly/biweekly month crossings,
  shifted weekday patterns, repeated edits, skipped/deleted occurrences, preserving
  recorded income, and “this and future” bill changes without duplicating a paid month.
- Historical opening-balance replacement and deleted transaction handling.
- Sync encode/decode retains IDs, integer amounts and deletion markers; stale revisions
  reject; deferred conflicts preserve local edits (mocked SDK, real sync source).

Final execution: **27 tests passed, 0 failed** (12 core, 2 sync, 13 browser).
JavaScript syntax checks for all changed scripts and `git diff --check` also passed.
An archive comparison confirmed that only the five listed existing files changed.

See `audit-results/core-and-sync.txt` and `audit-results/browser.txt` for executed
results and test totals. `baseline-sync.txt` and `baseline-browser.txt` record
failures against original source, not failed final acceptance tests.

## Remaining limits and issues

- No production financial backup was supplied. Existing ambiguous duplicates,
  wrong account types, broken legacy transfer tags, or damaged opening balances
  cannot be safely inferred or automatically repaired from source alone. These
  repairs prevent tested defects; they do not certify existing real balances.
- No live Firebase login, network outage across real devices, deployed cache,
  mobile Safari or Plash integration was tested. Browser tests used isolated
  Chromium; cloud conflict behavior used a mocked Firebase SDK.
- Historical dates before any retained opening snapshot remain unconfigured.
  Deleting a needed audit snapshot can prevent reconstructing an older opening.
  Effective-date history reflects corrections/deletions rather than “what the UI
  happened to know on that day.”
- Same-account, same-day, same-amount legitimate income requires the existing explicit
  separate-deposit option. This is a duplicate safeguard, not proof of bank identity.
- Earlier financial implementations and the separate framework route remain unchanged.
  Root static workbook testing does not constitute a successful framework build.
- The test suite covers the named scenarios and regression boundaries, not every
  possible imported/corrupt record or calendar combination. No unexecuted check is
  reported as passing.
