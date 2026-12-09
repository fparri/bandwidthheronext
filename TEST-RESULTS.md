# FeatherTrim 0.6.0 — Test results

Release: Stateless Image Proxy (beta), API 10. Baseline: supplied 0.5.2 source ZIP, integrity checked. Local test environment: PHP 8.4.24 CLI, Node.js 22.16.0, Chromium 144.0.7559.96, Python standard library. No runtime third-party dependencies added.

## Release scope

Remove persistent image cache from the PHP application and the corresponding UI/API. Retain the native browser HTTP cache, request budgeting, all three coverage modes, image processing profiles, authentication and URL guards, fallback, diagnostics, HTML Lite, settings and browser IDs. No adaptive classification. The PHP rate limiter is now independent; the only persistent application state is one private `.rate` file with minute and count. EXIF can still use a short-lived PHP temporary file. The old image archive is not automatically deleted. The HTTP cache policy is intentionally conservative and respects explicit origin freshness and no-transform. This can cause more upstream operations and less cache reuse than 0.5.2.

## Research and decision basis

- RFC 9111, §§4.2, 5.2: freshness, current age, private/no-store/no-cache, no-transform and Vary. https://www.rfc-editor.org/rfc/rfc9111.html
- PHP manual: advisory `flock()` on the same file descriptor; deployment depends on working filesystem locking. https://www.php.net/manual/en/function.flock.php
- imgproxy documents internal source/result caching and external cache architectures, useful at larger scale. https://docs.imgproxy.net/latest/cache/internal and https://docs.imgproxy.net/latest/cache/external
- weserv documents multi-layer proxy/CDN caching for a multi-user image service (indexed documentation; direct page access unavailable in this session): https://github.com/weserv/images/wiki/Caching-of-images-%28server-side-caching%29
- These systems illustrate the CPU/origin-bandwidth trade-off, not a measured benefit for this personal shared-hosting installation. User explicitly prefers no server image archive. No conclusion that the prior cache writes failed: two MISS responses and zero occupancy can also follow origin cache policy.

## Executed local tests

| Test | Result |
|---|---|
| `unzip -t` supplied 0.5.2 source | PASS |
| `bash scripts/test.sh` JavaScript/PHP syntax, core, diagnostics mock, UI contracts, URL security | PASS |
| General query grammar 3,195 URLs, DNR simulation/JS/PHP parity | PASS |
| Public CDN 88 cases, opt-in and sensitive query guards | PASS |
| Direct PHP URL, IP, raw tail, GIF/AVIF container, redirect validation tests | PASS |
| Rate budget, fixed minute reset, corrupt state fails closed; check does not consume quota | PASS |
| Concurrent PHP processes, 3 accepted / 9 rejected in one window; only `.rate` persisted | PASS |
| Browser freshness unit tests: max-age, Age, Date/Expires, duplicates/invalid values, quoted extensions, private/no-store/no-cache, cookies, Vary, response delay | PASS |
| `no-transform` preserves supported raster and HTTP directive | PASS |
| `python3 tests/http.test.py`: authenticated API 10, old purge rejected, invalid URL rejection, repeated requests consume budget, no `.bin`/GC files, private freshness headers, 429/503 | PASS — upstream transport fixture in temporary copy; actual PHP endpoint and image processing executed (pixel-limit/no-transform paths), no live cURL download |
| HTTP fixture for actual user-supplied GEDI and Wikimedia URL structures | PASS — policy and HTTP response contract; not fetched real photographs |
| Mock background diagnostics without HIT/MISS, old purge message rejected, browser-cache counts retained | PASS |
| Static UI English, labels/IDs, popup sizing, no server cache dashboard, icons and attribution | PASS |
| Native Chromium smoke (unmodified mandatory tests) | BLOCKED/FAIL locally: extension page unavailable; temporary profile cleanup succeeded. No native test skipped in CI. |
| PHP GD image encoding, PHP 8.4 DOM HTMLDocument | NOT RUN — local modules absent; optional AVIF GD also absent |
| Real cURL network fetching | NOT RUN — cURL module absent locally |
| Firefox native smoke, actual hosting upgrade, real cold/warm browser cache, CPU/429 measurements | NOT RUN |

## CI and release gate

The user's 0.5.1 GitHub log shows native functional DNR/HTTPS/fallback and popup tests passed before a temporary-directory cleanup error; that is evidence for the earlier build, not a successful 0.6.0 workflow. GitHub Actions remains mandatory: browser-smoke first, PHP 8.4 GD/cURL/DOM/exif full test suite, local HTTP fixture, packaging checks. The workflow has not been run on GitHub in this session. Version 0.6.0 is a technical beta, not a stable release.

The local native-browser attempt returned exit code 1: `Extension page unavailable ... timeout: browser/extension not reachable (check executable and policy)`. Cleanup succeeded. No browser policy bypass or disabled gate was added.

## Hosting migration and open measurements

Clear the old archive once from the previous extension/backend; then remove obsolete `cache.php` and cache configuration keys and install API 10. The new server does not read or write the old cache. Do not remove the new rate-limit directory while requests are active. Update the existing extension folder and verify API 10, Ready, and direct image test. Repeated direct tests fetch again by design. Measure host CPU, origin traffic and 429 responses in ordinary use; browser HTTP reuse remains to be verified natively on the actual installation. Do not increase the rate budget indiscriminately.

## Packaging

`python3 scripts/package.py`, `python3 tests/package.test.py`, `sha256sum -c` and `unzip -t` for all three target archives passed. A second package build produced identical target SHA-256 hashes. The PHP archive has an explicit allowlist: index.php, lib.php, rate.php, config.example.php, .htaccess, license/attribution and INSTALL.md only. No private config, image cache, rate state, old cache implementation or old server-cache API is packaged. GitHub artifact naming still derives 0.6.0 automatically from the manifest.
