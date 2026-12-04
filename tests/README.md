# Finance regression tests

All data is fictional. The browser runner blocks every network host except localhost,
uses a fresh browser context for each test, and fixes its clock to December 3, 2026
in America/Chicago. No production Firebase requests are permitted.

From the project directory:

```sh
npm run test:finance
python3 -m http.server 3000 --bind 127.0.0.1
```

In another terminal, install Playwright separately from the application's framework dependencies:

```sh
npm install --prefix /tmp/finance-test-tools --cache /tmp/npm-cache playwright
PLAYWRIGHT_MODULE=/tmp/finance-test-tools/node_modules/playwright/index.mjs npm run test:finance:browser
```

Chromium defaults to `/usr/bin/chromium`; set `CHROMIUM_PATH` for another executable.
Set `FINANCE_TEST_URL` to another localhost server if necessary.
The browser tests inject test-only access to internal functions by intercepting
`cash-flow.js` in their isolated context. No test hooks are shipped in production
JavaScript. Forms, DOM rendering, localStorage, reloads and deletion dialogs execute
in Chromium. Some fixture setup and internal balance checks use those hooks.
US-formatted date controls wrap native date fields, so tests set their underlying
ISO values when exercising financial dates.

The sync tests execute the real synchronization source with a mocked Firebase SDK,
including an in-flight write, a deferred remote snapshot and a revision conflict.
They do not test live authentication or real Firestore service availability.

`FINANCE_SOURCE` and `FINANCE_SYNC_SOURCE` can point to original source files to
reproduce the baseline defects. Expected balance assertions are literal integer
cents calculated independently of the application's calculation functions.
