# X Feed Guard

`X Feed Guard` is a Chrome/Edge Manifest V3 extension that detects and hides suspicious porn/spam promotion accounts on X (Twitter) using local rules.

## Current MVP

- Scans `x.com` and `twitter.com` timelines, user cells, and recommendation cards
- Scores content using local username, keyword, and domain rules
- Hides suspicious cards automatically
- Lets you tune exact handle blacklist and rule sets in an options page
- Uses only local browser storage, with no backend dependency

## Project Structure

- `manifest.json`: extension manifest
- `src/background.js`: initializes local storage defaults
- `src/content.js`: scans feed nodes and hides suspicious cards
- `src/popup.html` and `src/popup.js`: quick on/off controls
- `src/options.html` and `src/options.js`: rule management UI
- `src/styles.css`: shared popup and options page styles

## Load in Chrome

1. Open `chrome://extensions`
2. Turn on `Developer mode`
3. Click `Load unpacked`
4. Select this repository directory

## Tuning

Open the extension popup, then click `Open rule editor` to update:

- Exact handles to always hide
- Username fragments that increase suspicion
- Content keywords
- Promotion domains
- The minimum score threshold

## Notes

- The MVP hides suspicious cards. It does not yet click X's native `Block` or `Mute` actions automatically.
- X changes its DOM often. Expect selector adjustments over time.
