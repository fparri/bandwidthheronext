# FeatherTrim 0.7.2 — Test results

Technical beta, API 11. Baseline 0.7.1. No change to compression, popup layout, rate limiting, storage or permissions. Both PHP and extension require updating to obtain the new URL policy.

## User evidence

0.7.0 live-site assessment: ANSA, La Stampa, BBC OK; Corriere, Reddit, WordPress partial; Wikipedia and Unsplash problematic. Wikipedia: 41 redirect attempts, 11 exclusions, no proxy errors. Unsplash: first 1 attempt and 25 exclusions; after Public CDN trial 4 attempts, 21 exclusions, 21 cached originals, no proxy errors; 7 displayed query-syntax events on images.unsplash.com. Counters overlap and do not measure unique images or byte savings. Exact URLs are stored in tests/user-url-regressions.json. The baseline JS validator accepted the locomotive URL, rejected Franco Franchi (path encoding), and rejected both Unsplash URLs even on authorized CDN hosts (query syntax).

## Correction and evidence

Allow %28/%29 in paths, with no decoding of outgoing URL. Public CDN values permit one or two terminal %3D escapes after a nonempty value. Raw equals, internal or excess padding, double encoding, encoded delimiters and recognizable sensitive query keys remain excluded. No automatic host authorization. Extended still does not admit the supplied Unsplash queries. Preserve ixid and the raw URL, including its original encoding. No arbitrary UTM or query-policy relaxation.

- `bash scripts/test.sh`: PASS (3,195 general grammar cases, 97 public policy cases, plus exact user URL fixtures; JS/DNR simulation/PHP parity, mock extension diagnostics, UI contracts, concurrent limiter, other regressions). GD/DOM/AVIF GD skipped because modules unavailable.
- `python3 tests/http.test.py`: PASS (real local PHP API 11 with simulated upstream; new exact URLs included). Does not verify network fetch or real image compression.
- `node --check tests/browser.test.mjs`: PASS. Added exact Wikimedia URLs and representative Unsplash query and padding security cases to native HTTPS fixture.
- Local native Chromium rules-only attempt timed out after 12 seconds before reporting any test result. Native rule compilation and all browser cases remain unverified for this release. No CI gates weakened.
- Versioned packaging, ZIP integrity and SHA-256 verification: PASS locally.

## Research

RFC 3986: preserve percent-encoded reserved characters rather than treating raw and encoded forms as interchangeable; https://www.rfc-editor.org/rfc/rfc3986.html . Unsplash API docs and guidelines recommend preserving ixid: https://unsplash.com/documentation and https://help.unsplash.com/en/articles/2511271-guideline-hotlinking-images . This project is a personal browser proxy, not an Unsplash API integration; no claim of API terms compliance. Chrome DNR compiled regex limit and native validation: https://developer.chrome.com/docs/extensions/reference/api/declarativeNetRequest .

## Open gates

Full GitHub Actions for 0.7.2, native RE2 rule validation, Firefox, actual cURL/GD/DOM, live-site benchmark and security audit. User supplied 0.7.0 CI evidence confirmed DNR and responsive recovery, not the full workflow or later releases. No server image cache or adaptive image classification introduced.
