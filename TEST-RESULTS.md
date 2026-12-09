# FeatherTrim 0.7.0 — Test results

Status: technical beta; API 10 unchanged. Source baseline: 0.6.0 ZIP. Local tools: PHP 8.4.24, Node 22.16.0, Chromium 144.0.7559.96; Python standard library. No claim of CI success for 0.7.0.

## Changes and evidence

- The responsive recovery no longer removes `srcset` or `picture source` attributes. Same-value `src` mutation is described by HTML Living Standard; success is browser-dependent and the native test must pass. Maximum eight distinct attempts per element, no repeating the same URL. Ordinary non-responsive image reload retains the original attribute. CSS failure recovery not guaranteed.
- Temporary session exceptions now require an active matching page/source, correct mode and valid scope for compression fallback. Tested in mock with accepted request and negative private/local/proxy cases. Save failure rolls DNR back to the previous settings (mock with storage error). No new host permissions or DNR policy expansion.
- Stream JSON under a byte limit; oversize test passes. Unknown unchanged reasons counted consistently; restricted network error identifiers. Anonymous export helper emits numeric allowlisted counters; no hostnames, URLs, token, raw errors or settings lists. Actual download interaction not yet tested in browser.
- Native image radio group with four choices; coverage moved to Settings. Static UI checks passed; no actual visual rendering claim.
- `Retry-After` on 429 verified by HTTP integration test. Stateless server architecture unchanged, no image files; API 10 compatible with 0.6.0.
- Local HAR comparison tested for positive/negative/unknown transfers and omission of sensitive content. No real-world HAR data available; no measured improvements claimed.

## Executed

| Test | Result |
|---|---|
| `bash scripts/test.sh` | PASS (JS, PHP syntax, policy and mock diagnostics, static UI, benchmark, security and rate tests); GD/DOM optional skipped |
| URL grammar | 3,195 Extended; 88 Public CDN cases; simulated DNR / JS / PHP parity |
| Rollback and exception guards | PASS, mocked WebExtensions |
| 12 concurrent PHP processes, limit 3 | PASS: 3 allowed and 9 rejected, one numeric state file |
| `python3 tests/http.test.py` | PASS: actual local PHP HTTP endpoint, upstream transport fixture; auth, policies, response headers, repeat budget, 429 Retry-After and fail-closed state; not actual external cURL |
| `node --check tests/browser.test.mjs` | PASS syntax only |
| `node tests/browser.test.mjs` | FAIL/blocked: extension page unavailable, timeout before native DNR assertions; profile cleanup successful |
| `python3 scripts/package.py`, `python3 tests/package.test.py`, SHA256 and ZIP integrity | PASS (see package checks) |

## Research used

- HTML Living Standard, image relevant mutations: https://html.spec.whatwg.org/multipage/images.html and https://html.spec.whatwg.org/multipage/embedded-content.html
- Chrome DNR priorities, allow rules, HTTP cache and service worker limitations: https://developer.chrome.com/docs/extensions/reference/api/declarativeNetRequest
- MDN DNR (Firefox differences): https://developer.mozilla.org/en-US/docs/Mozilla/Add-ons/WebExtensions/API/declarativeNetRequest
- MDN currentSrc: https://developer.mozilla.org/en-US/docs/Web/API/HTMLImageElement/currentSrc
- OWASP SSRF prevention (DNS pinning, redirect validation): https://cheatsheetseries.owasp.org/cheatsheets/Server_Side_Request_Forgery_Prevention_Cheat_Sheet.html
- imgproxy source restrictions and pixel limits: https://docs.imgproxy.net/latest/configuration/options
- Chrome DevTools Network HAR export and transferred bytes: https://developer.chrome.com/docs/devtools/network/reference
- CDP Network protocol: https://chromedevtools.github.io/devtools-protocol/tot/Network/
- RFC 9111: https://www.rfc-editor.org/rfc/rfc9111.html ; RFC 9110: https://www.rfc-editor.org/rfc/rfc9110.html

## Open gates

Full GD/DOM/cURL unavailable locally; CI full PHP and Chromium test remain mandatory. New responsive native fixture must confirm successful original loading with source attributes preserved. Also open: native Firefox, actual cURL on hosting, live-site cold/warm/network throttling benchmark, CPU/memory, complete security audit, accessible visual UI and restart/lifecycle checks. See docs/RELEASE_GATE.md. No stable release or store clearance claimed. No server image cache or adaptive image classification added.
