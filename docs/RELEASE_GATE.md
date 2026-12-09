# FeatherTrim 1.0 release gate

Status: open. 0.8.1 (API 12) is a beta in feature freeze. Record exact candidate, browser/version, PHP/version and anonymized results. Wikipedia 0.8.0 on the Ferrovie dello Stato Italiane article had missing images in Extended/Public, with 35 cancelled redirects out of 54; Originals/Standard displayed all. Unsplash displayed all images in all four modes, with useful compression in Public CDNs (18 successes, six 509s and six fallbacks). These are not controlled benchmarks. 0.8.1 adds targeted recovery and a per-tab capacity pause; neither is validated on live pages yet. The missing-image regression blocks the release candidate.

## Automated and security checks

- [ ] Complete GitHub Actions on the exact candidate (including native Chromium aborted responsive gallery, 509 burst and pause reset, requestId correlation, PHP GD/DOM and packaging).
- [ ] On the exact Wikipedia article, compare Originals, Standard, Extended and authorized Public CDNs with the same viewport and cold cache. Scroll through the logo gallery and the previously missing photographs. All expected images must remain visible; inspect any recovery attempts rather than treating cancellations as automatically harmless. Repeat Unsplash Public CDNs and verify fallback visibility, including 509 pauses if observed.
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
