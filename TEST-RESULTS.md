# FeatherTrim 0.4.1 — Naming, tests and limitations

## Decisions and sources
- User selected FeatherTrim after preliminary name screening. Official trademark registry and similar-mark clearance remain incomplete; no claim of legal availability. The previous WebFeather 0.4.0 identity is historical.
- Preserve the original feather SVG/PNG assets, palette, English UI, GPL-3.0-or-later distribution, upstream MIT notice and attribution. No new runtime or build dependencies.
- MDN browser-specific settings: https://developer.mozilla.org/en-US/docs/Mozilla/Add-ons/WebExtensions/manifest.json/browser_specific_settings ; Chrome update lifecycle: https://developer.chrome.com/docs/extensions/develop/concepts/extensions-update-lifecycle . Keep the Gecko ID and existing Chromium unpacked directory. API 8, cache v3, storage keys, permissions, DNR and compression logic unchanged. X-Hero-* headers remain for compatibility. User-Agent now FeatherTrim/0.4.1; upstream acceptance not tested.

## Executed locally
- `bash scripts/test.sh`: PASS syntax, JS core, 3195 Extended URL cases and 88 Public CDN cases, simulated DNR/JS/PHP parity, mock messaging/statistics/fallback errors, UI IDs, English language tags and branding, PNG dimensions, license presence, PHP security/cache, GIF/AVIF structural and redirect tests. Expected mock failure messages do not indicate test failure.
- `python3 tests/http.test.py`: PASS API 8, authentication, method, removed scope, cache and rate limits, fixture image headers. No real upstream fetching or GD compression.
- PHP 8.4.24 / Node 22.16.0. GD, DOM and cURL unavailable locally; GD/DOM/AVIF GD skipped. No full PHP test claim.
- Compared source against 0.4.0 ZIP: application changes restricted to display branding, version, settings export filename, CSS comment, PHP User-Agent and log prefix. Core interception, statistics, cache, icons and both license files identical. Packaging and artifact names updated.
- `python3 scripts/package.py`: PASS. Three installable archives generated; archive integrity and SHA-256 verified. Source archive excludes dist and private config.

## Open gates
Native Chromium/Firefox update and UI, full GD/DOM/cURL, real hosting, measured coverage and savings on public sites. No native browser or GitHub Actions run in this cycle. Native test gate retained unchanged. Previous 0.4.0 browser rendering attempt failed on graphics initialization. No new performance or coverage improvement claimed. Beta, not signed or store-published. Backend update optional for the new User-Agent; API 8 remains compatible with 0.4.0 and 0.3.1. Preserve existing extension directory and config.php.
