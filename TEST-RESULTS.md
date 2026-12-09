# FeatherTrim 0.5.2 — Browser smoke cleanup

- User-provided 0.5.1 GitHub Actions log: all native Chromium functional checks reported OK, then temporary profile deletion failed with ENOTEMPTY. Subsequent packaging/full PHP job is not proven to have run.
- Source inspection: recursive fs.rm previously had no retries after waiting for the main Chromium process. Concurrent writes by helper processes are a plausible explanation, not a proven process-level diagnosis.
- Research: https://nodejs.org/download/release/v22.3.0/docs/api/fs.html documents retries for ENOTEMPTY and other transient errors with linear backoff. Use native bounded retries (8, 200 ms increment, 7.2 seconds nominal total backoff). Preserve original functional error if cleanup also fails. No assertions or gates removed.
- Local Node 22.16.0 / PHP 8.4.24: browser test syntax, scripts/test.sh, tests/http.test.py, packaging, package validation, SHA-256 and ZIP integrity: PASS. GD/DOM/AVIF GD unavailable locally; full PHP gate still required.
- Local Chromium smoke: extension page unavailable before native rule installation; cleanup printed Temporary Chromium profile cleanup: OK, and the original functional failure remained visible and nonzero. Exact concurrent-write error not reproduced locally. Revised GitHub workflow not run here.
- API 9, cache v3, settings, browser IDs, runtime logic and versioned artifact naming unchanged except version labels and User-Agent. No server update needed for an API 9 installation.

## Prior release evidence

### FeatherTrim 0.5.1 — Versioned build artifacts

## Scope and evidence
- Packaging only, apart from version labels and User-Agent. API 9, cache v3, browser IDs, runtime policy and compression unchanged. No adaptive classification by image type, as requested.
- GitHub Actions artifact naming: https://github.com/actions/upload-artifact and https://docs.github.com/en/actions/reference/workflows-and-actions/workflow-commands?tool=bash . Artifact name receives the manifest version via GITHUB_OUTPUT. ZIP names use the same manifest version. No new dependencies or actions; existing gates retained.
- `bash scripts/test.sh`: PASS (syntax, policy, diagnostics, UI, PHP security/cache). GD/DOM/AVIF GD unavailable and skipped locally. `python3 tests/http.test.py`: PASS (authenticated API 9 and cache fixtures; not real upstream compression).
- `python3 scripts/package.py` and `python3 tests/package.test.py`: PASS for 0.5.1 and for a temporary test copy with manifest version 0.6.7. Rebuild removed stale generated names (including unversioned ones); SHA256SUMS identical on repeated packaging with unchanged inputs. Checksums, expected names, ZIP integrity, license inclusion, manifest versions and exclusion of private config verified.
- GitHub workflow not run here. Native browser and full PHP gates remain required; no new native results.

## Previous release evidence (0.5.0, unchanged functional baseline)


## Research and decisions — 2026-12-09
- PHP manual, https://www.php.net/manual/en/function.sys-get-temp-dir.php and https://www.php.net/manual/en/filesystem.configuration.php : a system temp directory is not necessarily visible in a hosting file manager; preserve private directory validation, document an explicit absolute path, and report resolved storage only after authentication. `open_basedir` restrictions can prevent access: do not weaken them.
- W3C WAI APG, https://www.w3.org/WAI/ARIA/apg/practices/names-and-descriptions/ : visible labels generally help comprehension; use native controls, decorative SVG icons with hidden accessibility semantics, accessible name on icon-only Reset, and native details/progress rather than custom widgets. No claim of WCAG certification.
- Mozilla MDN, https://developer.mozilla.org/en-US/docs/Mozilla/Add-ons/WebExtensions/manifest.json/browser_specific_settings : Gecko ID identifies the extension and must be unique for signing. User requested clean technical identity; use new ID with manual export/import instructions, no migration code. No store availability or signature claim.
- Chrome storage documentation, https://developer.chrome.com/docs/extensions/reference/api/storage : storage is extension-specific; export settings without token or counters before reinstalling. Existing saved settings may remain when the installation identity is unchanged, but no compatibility aliases are provided.
- GPL-3.0-or-later retained; existing MIT copyright/permission notice and upstream attribution retained in LICENSE-MIT and NOTICE only. This is not a legal clearance opinion.
- Pareto choice: cache observability, clean identity, user documentation and compact UI first. Do not change image policy or compression algorithms without measured benefit. API 9 requires matching packages and explicit scope. Cache v3 format retained; a configured private directory is not automatically relocated.

## Executed locally
- `bash scripts/test.sh`: PASS on PHP 8.4.24 and Node 22.16.0. JS syntax, PHP syntax, core, 3,195 Extended URL cases and 88 Public CDN cases; simulated DNR / JS / PHP parity; background mock diagnostics and rejection/rollback; URL, IP, cache, GIF/AVIF structural and redirect tests; static UI contract, language, accessible icon names, cache panel, 376px intrinsic width, no obsolete name in application/test/build files. Expected simulated errors in log are negative-test cases.
- `python3 tests/http.test.py`: PASS API 9, unauthorized requests, required scope, malformed/unsafe URLs, private authenticated path/file count/byte usage, expiry counts, purge, seeded image HTTP responses with new headers, cache-hit rate isolation. No real upstream fetching or GD compression. Purge message rejects a mismatched saved endpoint/token.
- PHP GD, DOM and cURL not installed in local runtime. GD/DOM and optional AVIF GD tests skipped. Full gate remains required.
- `node tests/browser.test.mjs`: attempted with Chromium 144.0.7559.96; failed before native rule installation (extension page unavailable / browser or extension unreachable). No claim of native DNR success.
- Attempted standalone UI rendering with mocked WebExtensions in local Chromium: navigation blocked by administrator policy (`net::ERR_BLOCKED_BY_ADMINISTRATOR`). No visual screenshot or browser rendering validation. UI static tests are not a visual audit.
- Package generation, archive integrity, SHA-256 and license inclusion checked. No source ZIP includes config.php, cache or generated dist. No old runtime identifier in executable files, packaging or workflows. Native gates remain intact in GitHub Actions; CI not run here.

## Open gates
Native Chromium and Firefox, full GD/DOM/cURL, real hosting, visual/keyboard/zoom and dark/light UI review, measured cold/warm coverage and savings, image quality including small text and diagrams, and trademark clearance. Beta; no publication or signing. API 9 extension and server must be updated together. No automatic migration across installation identities or cache directories.
