# X Feed Guard

`X Feed Guard` is a Chrome/Edge Manifest V3 extension that detects and hides suspicious porn/spam promotion accounts on X (Twitter) using local rules.

## Current MVP

- Scans `x.com` and `twitter.com` timelines, user cells, and recommendation cards
- Scores content using local username, keyword, and domain rules
- Hides suspicious cards automatically
- Can attempt X native block flows with a best-effort DOM automation mode
- Lets you tune exact handle blacklist and rule sets in an options page
- Uses only local browser storage, with no backend dependency

## Project Structure

- `manifest.json`: extension manifest
- `src/background.js`: initializes local storage defaults
- `src/content.js`: scans feed nodes and hides suspicious cards
- `src/content.js`: scans feed nodes, queues suspicious handles, and can trigger native block flows
- `src/popup.html` and `src/popup.js`: quick on/off controls
- `src/options.html` and `src/options.js`: rule management UI
- `src/styles.css`: shared popup and options page styles

## Load in Chrome

1. Open `chrome://extensions`
2. Turn on `Developer mode`
3. Click `Load unpacked`
4. Select this repository directory

## Smoke Test with Obscura

If you have the Obscura binary locally, you can run:

```bash
./scripts/test-with-obscura.sh
```

The default script path expects:

```bash
/Users/ultraman/workspace/tools/obscura-v0.1.5/obscura
```

Or override it:

```bash
OBSCURA_BIN=/path/to/obscura ./scripts/test-with-obscura.sh
```

This runs a local fixture page at `tests/fixtures/x-suspicious-feed.html` and checks whether the content script executes.

## Validate with Playwright

This repo also includes a Chromium-based validation path for the content script and best-effort block flow:

```bash
npm install
npx playwright install chromium
npm run test:playwright
```

Files involved:

- `tests/fixtures/playwright-suspicious-feed.html`
- `tests/playwright/x-feed-guard.spec.js`

What it currently validates:

- suspicious feed cards are hidden in a real Chromium browser engine
- the best-effort block flow can click through a simulated X menu + confirm flow
- blocked handles are persisted into local extension-like storage

## Tuning

Open the extension popup, then click `Open rule editor` to update:

- Exact handles to always hide
- Username fragments that increase suspicion
- Content keywords
- Promotion domains
- The minimum score threshold
- Whether best-effort auto block is enabled

## Notes

- Best-effort auto block depends on X's current DOM and menu labels. If X changes those selectors, the native block flow may need adjustment.
- X changes its DOM often. Expect selector adjustments over time.
- Obscura is useful for coarse smoke tests, but on the current fixture its DOM subtree selector behavior differs from Chrome, so do not treat it as the source of truth for selector-accurate extension validation.
- The Playwright path validates behavior against a real Chromium engine, but it still uses local fixtures rather than the live X site. Live-site selector drift can still require follow-up adjustments.
