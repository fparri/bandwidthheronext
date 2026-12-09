# FeatherTrim 0.8.0 — Test results

Final Consolidation, API 12, technical beta / feature freeze. Baseline 0.7.2. No new compression modes, features, dependencies or permissions. Both components require update.

## User observations (not controlled benchmarks)

0.7.2 Public CDNs: Unsplash reported 36 redirect attempts, 17 policy exclusions, 16 compressed events across three displayed domains, 12 browser proxy cache, one proxy HTTP 509 and one fallback. The anonymous report with 16 compressions records 376,863 original bytes and 77,900 received (298,963 bytes saved, 79.33% of measured image payload); site association is inferred from matching counts. Other anonymous report: 76 redirect attempts, 52 exclusions, 47 cached originals, no proxy completions observed. French Wikipedia: 21 attempts, 48 exclusions, zero observed HTTP result/error; three displayed encoding exclusions, 24 parameter exclusions and 20 tracking/format events. Exact residual URLs unknown. No causal claim about cache, cancellations or hosting quota. Earlier exact Wikimedia/Unsplash fixtures remain regressions.

## Changes and scoped audit

- URL policy: explicitly allow %21, %27, %2C in path and literal apostrophe, preserving original escapes. No relaxation to Public CDN query syntax or sensitive-key guards; no CDN-specific exceptions. Exhaustive percent byte matrix checks 256 values across Standard, Extended and Public (768 combinations per implementation); previous high octets and space/colon/slash/parentheses retained. This is not a claim that arbitrary percent escapes are safe or that coverage has improved on live pages.
- Diagnostics: bounded volatile requestId correlation (1024 entries), no source URL in correlation state. Independent proxy starts, matched terminal outcomes, cancellation codes, terminal events on other URLs, unpaired proxy outcomes and derived unobserved gap; cumulative new counters begin at zero in 0.8. Reset for comparisons. Unobserved includes in-flight, worker restarts, bounded eviction and invisible memory-cache events. No inferred savings. Export numeric exclusion categories only. Error handling preserves an observed 509 even without a custom error header before ORB. Pending stats survive failed storage reads/writes; reset commits before clearing.
- PHP: aggregate origin header limit of 64 KiB per hop, only relevant metadata retained, Set-Cookie marker without value, interim responses reset fields, trailers cannot override cache/redirect policy, duplicate Location/Content-Type rejected. The helper is independently tested; native cURL callback not tested here. Existing DNS/IP validation, pinning, redirect revalidation, TLS verification, authentication, rate limiting, memory/pixel/body limits and no server image store retained. Reviewed reader: remote text rendered by textContent; full DOM integration remains open.
- Review of residual risks: public CDN consent and URL guards are heuristic, not proof of public accessibility; DNR cannot guarantee the 1800-character limit before forwarding; a web page knowing the proxy endpoint may induce image requests (site allowlist and rate limit mitigate); use canonical endpoint without redirects. Browser event coverage, native rule compilation, Firefox and hosting CPU/memory/509 remain open. No security certification or live performance gains claimed. No new caching, adaptive classification, AVIF output or primary UI redesign.

## Executed locally

- `bash scripts/test.sh`: PASS on Node 22.16.0 and PHP 8.4.24. 3,195 Extended query regressions, 97 public cases plus exact URL regressions, 768 path-escape combinations in JS/DNR simulation/PHP, background mock including cancellation/other/unpaired/missing outcomes and 509/ORB, anonymous export, static UI, benchmark fixture, PHP security, header collector, HTTP cache freshness, concurrent limiter (3 allowed / 9 refused), raw URL and animation structure checks. GD, AVIF GD, DOM skipped (modules unavailable).
- `python3 tests/http.test.py`: PASS, local HTTP API 12 with simulated origin transport; authentication, policy, no image files, freshness, rate limit. Actual cURL, GD and DOM not covered by this environment.
- `node --check tests/browser.test.mjs`: PASS; native fixture adds encoded punctuation, negative encoding tests and requestId correlation assertions. Native Chromium rules-only attempt FAILED: extension page unavailable; profile cleanup succeeded. No native rule pass claimed. Firefox binary absent; manual native test gate documented. No GitHub run or live-site/hosting benchmark executed.
- Versioned ZIP generation, archive integrity, SHA-256 and repeat build checksums: PASS.

## External research used

Chrome webRequest lifecycle, request IDs and memory cache invisibility: https://developer.chrome.com/docs/extensions/reference/api/webRequest ; MDN webRequest: https://developer.mozilla.org/en-US/docs/Mozilla/Add-ons/WebExtensions/API/webRequest ; RFC 3986 URI syntax and escapes: https://www.rfc-editor.org/rfc/rfc3986.html ; Unsplash URL semantics: https://unsplash.com/documentation ; OWASP SSRF and DNS pinning: https://cheatsheetseries.owasp.org/cheatsheets/Server_Side_Request_Forgery_Prevention_Cheat_Sheet.html ; imgproxy defensive limits: https://docs.imgproxy.net/latest/configuration/options ; libcurl header callback: https://curl.se/libcurl/c/CURLOPT_HEADERFUNCTION.html ; Mozilla temporary testing: https://extensionworkshop.com/documentation/develop/temporary-installation-in-firefox/ .

## Release gate

Open: exact 0.8.0 CI, native Chromium and Firefox, full GD/DOM/cURL, real hosting load and security validation, real-page cold/warm quantitative benchmark and observed recovery. See docs/RELEASE_GATE.md. No gate weakened. No 1.0 declaration based on previous releases.
