# FeatherTrim 0.7.1 — Test results

Status: technical beta; API 10 unchanged. Source baseline: 0.7.0 ZIP. Patch scope: compact popup CSS, native layout regression checks, version and documentation. No runtime library added.

## Evidence from user-provided 0.7.0 GitHub Actions log

Native DNR Standard/Extended/Public, HTTPS redirects and headers, mixed queries, CSS/iframe and private bypass, Public CDN opt-in, sensitive bypass, JSON-error fallback, responsive attribute preservation, click restore and popup initialization all reported OK. Temporary profile cleanup OK. Workflow failed at `assert(layout.actions<=580)` in browser.test.mjs. Packaging/full PHP job was not reached. This is evidence for 0.7.0 only, not a successful 0.7.1 CI run.

## Reproduction and correction

Rendered the actual popup HTML/CSS and JavaScript in Chromium with mock WebExtensions messaging (Playwright used only as a local development tool; local HTML and extension URL navigation blocked by environment policy, so HTML/CSS and scripts were loaded into an ordinary blank document; relative icon not loaded). Settings: enabled, Balanced, preserve/click true, mock tab and valid proxy settings, zero image bytes, 2 blocked redirects; collapsed details. Measured `getBoundingClientRect().bottom` for `.actions` after initialization at 190 and 376 px viewport widths, height 600 px. Both widths produced the same measurements.

| Mode | 0.7.0 bottom (px) | 0.7.1 bottom (px) |
|---|---:|---:|
| Originals | 525.0 | 467.6 |
| Compress | 525.0 | 467.6 |
| Gray | 551.0 | 494.6 |
| Block | 617.0 | 535.6 |

All eight new local render combinations fit the unchanged 580 px budget; root/body 376 px, no horizontal overflow in main. Profile stays visible in every mode; block restore and click toggle share a row; mode targets at least 44 px high by CSS, no removed controls or reduced base font size. Expanded details may scroll. This is not a native installed-extension popup test. Native CI test now exercises all four modes at both widths with per-mode diagnostics and target bounds; the original assertions and 580 px limit remain. No change to DNR, compression or server logic (User-Agent version only).

## Executed locally

- `bash scripts/test.sh`: PASS; JS/PHP syntax, 3,195 Extended URL and 88 Public CDN parity fixtures, mock diagnostics and rollback, static UI, benchmark, security and concurrent rate tests. GD/DOM unavailable, optional image/HTML tests skipped.
- `python3 tests/http.test.py`: PASS with simulated upstream; not external cURL.
- `node --check tests/browser.test.mjs`: PASS.
- Chromium HTML/CSS render with mocked extension APIs: PASS, eight combinations as above.
- `python3 scripts/package.py`, `python3 tests/package.test.py`, SHA-256 and ZIP integrity: see generated packages.

## Research (2026-12-09)

- Chrome action popup maximum dimensions 800 × 600: https://developer.chrome.com/docs/extensions/reference/api/action ; keep existing compactness threshold rather than raising it.
- W3C WCAG 2.2 target size minimum: https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum ; retain controls, native radio semantics, labels and focus. No claim of WCAG certification.

## Open gates

Full 0.7.1 GitHub Actions, GD/DOM/cURL, Firefox native, live-site benchmark and complete security audit remain open. Local rendering is not a substitute for native CI. See docs/RELEASE_GATE.md. No server image cache or adaptive image classification introduced.
