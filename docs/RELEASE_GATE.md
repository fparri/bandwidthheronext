# FeatherTrim 1.0 release gate

Status: open. The 0.8.0 (API 12) is a beta in feature freeze. Record exact candidate version, browser/version, PHP/version and anonymized results. Earlier CI success for parts of 0.7.0 is not a pass for this release. User 0.7.2 Unsplash observations include 16 compressed images in the accompanying 79.3% payload report (site association inferred from matching counts), one proxy HTTP 509 and one fallback. Wikipedia still had 21 redirects with no terminal outcome observed and path exclusions. These are not controlled benchmarks.

## Automated and security checks

- [ ] Complete GitHub Actions on the exact candidate (including native Chromium and responsive recovery, requestId correlation, PHP GD/DOM and packaging).
- [ ] Native Firefox 140+ temporary add-on: install the Firefox package, save each coverage, verify actual redirects, header stripping, opt-in and bypass, restore, browser restart, HTML Lite and layout.
- [ ] Full PHP GD/DOM plus actual cURL over HTTPS to public permitted images on representative shared hosting. No upstream stubbing for this gate.
- [ ] Review SSRF, DNS pinning, redirect validation, token boundary, error logs, permissions, rate limiter, HTML Lite and memory limits; resolve critical findings.
- [ ] Verify image orientation, alpha, animated originals, size/pixel limits, errors and no-transform.
- [ ] Verify browser cold/warm HTTP cache, 403/429/500/502/timeout behavior, no persistent image files, and server CPU/memory/rate limits.
- [ ] Verify responsive candidate preservation, click restore and recovery on real pages; CSS and iframe failure cases remain a separate check.
- [ ] Verify measured vs unknown bytes, reset, browser/service-worker restart, concurrent usage, requestId correlation, unpaired/cancelled/unobserved outcomes and diagnostic export redaction. Inspect 509 on shared hosting; no automatic limit change.
- [ ] Review English UI, keyboard/focus, dark/light, zoom, layout, installation and update.
- [ ] Validate ZIP names, checksums, license, privacy disclosures, API contract and absence of secrets. Resolve all critical issues.

## Native Firefox quick check (manual gate until a native runner is available)

Extract the Firefox ZIP. Open `about:debugging#/runtime/this-firefox`, choose Load Temporary Add-on and select `manifest.json`. Firefox 140 or newer is required; temporary installations disappear at restart. Configure API 12 and a dedicated public test page. Exercise all three coverage modes, a known excluded sensitive query and the documented Unsplash/Wikimedia regression URLs, and inspect Network for actual proxy responses and original fallback. Check Block/click restore, Gray, HTML Lite, resource blocking, keyboard navigation and dark/light layout. Reset diagnostics, reload with cache disabled, export numeric results; repeat warm and check unobserved vs cancelled counts. Do not share token or raw HAR. For the restart test, temporarily reinstall the same package and verify retained settings if Firefox retains them; do not treat temporary removal as a product failure. Permanent installation requires signing. See https://extensionworkshop.com/documentation/develop/temporary-installation-in-firefox/ .

## Reproducible live-site benchmark

Use a dedicated browser profile without confidential sites or other extensions. Suggested public pages: ANSA, La Stampa, Italian Wikipedia, Corriere della Sera, BBC, Reddit, a public WordPress site, Unsplash. Use the same exact page and viewport. Record only site label, date, browser, profile, coverage, cache condition, elapsed time, numeric metrics, and observed visual failures. Public CDN mode only for explicitly authorized public image hosts. Disable local grayscale and other resource blocking when measuring image compression alone.

1. Open DevTools Network, enable Disable cache for cold runs, clear the log, pause FeatherTrim, reload and perform the same fixed scroll sequence. Export sanitized HAR locally as baseline. Repeat at least three times.
2. Turn FeatherTrim on in Compress / Balanced / Extended; reset counters, clear log, reload, repeat identical interaction; export candidate HAR locally. Repeat in Saver and authorized Public CDNs only where needed.
3. Run `python3 scripts/benchmark.py baseline.har candidate.har > comparison.json`. Compare median of paired runs; do not treat different ad inventories or lazy-load sequences as equal. Repeat with cache enabled (warm) and a fixed slow connection preset. Record proxy errors/fallbacks from anonymous export and hosting resource usage. Do not mix cold and warm runs.
4. Check visible images/layout and failures, not just totals. Compare independent HAR image and total transfer bytes with FeatherTrim payload counters; they measure different quantities. If transfer sizes are absent, percentages are deliberately withheld; use compatible Chromium exports or the Network panel. Never upload raw HAR, even sanitized exports can contain source URLs/custom token headers. Share only numeric comparison and anonymous diagnostic JSON.

No arbitrary target: confirm meaningful savings on representative pages without privacy or usability regression. Report per-site variance and failures. Do not declare 1.0 until evidence supports it. Store signing and definitive trademark clearance are separate distribution gates.
