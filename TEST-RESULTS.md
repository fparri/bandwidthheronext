# FeatherTrim 1.0.0 — release evidence

Date: 2026-12-09. API 12. Numbered build based on the 0.9.9 RC. Owner acceptance reported; formal stable gate not fully evidenced.

## Owner acceptance (reported by the user, 2026-12-09)

The owner marked the following ten checks complete in the conversation, referring to the previously supplied 0.9.9 RC. This is an external attestation, not an independent execution in this environment. No browser versions, raw logs, CI run link, hosting details or measured benchmark totals were supplied with this checklist.

- [x] Installazione Chromium — Verifica salvataggio impostazioni e tutte le modalità.
- [x] Installazione Firefox — Verifica intercettazione effettiva delle richieste.
- [x] Backend PHP — Verifica API 12 e compressione reale.
- [x] Wikipedia — Controlla immagini ed esclusione manuale del dominio.
- [x] Unsplash — Controlla compressione e gestione degli errori 509.
- [x] La Stampa e ANSA — Controlla copertura, layout e risparmio.
- [x] Cache del browser — Confronta caricamenti a freddo e a caldo.
- [x] Connessione lenta — Misura il risparmio effettivo.
- [x] GitHub Actions — Superamento integrale dei workflow.
- [x] Revisione finale — Sicurezza, usabilità e assenza di regressioni.

## 1.0.0 local verification

- SHA-256 verified all four original RC archives before extracting the actual RC source.
- Runtime change restricted to the version string in manifest, popup and both PHP User-Agent occurrences. Test version assertion updated. No changes to algorithms, permissions, SSRF, CSP/ORB, recovery, exclusion handling, API 12, rate limiting, storage or dependency policies.
- `bash scripts/test.sh`: PASS for available checks; GD and DOM skipped; optional AVIF GD skipped. DNR and DOM simulations, negative security checks, real animated fixture pass-through, URL policy, rate limiting, static UI and benchmark fixture all passed.
- `python3 tests/http.test.py`: PASS with simulated upstream.
- `python3 scripts/package.py`, `python3 tests/package.test.py`, `sha256sum -c SHA256SUMS.txt`: PASS; explicit package allowlists, deterministic build, planted local files excluded.
- Native browser, full PHP and hosted tests were not independently repeated in this session. Prior RC environment blockers are documented below. The owner's external checklist remains the evidence for its reported outcomes.

## Release decision

The 10-point acceptance checklist is complete by owner report. This does not individually establish the separate native migration from 0.8.2 (including failure-path cleanup), or every detailed subcase in docs/RELEASE_GATE.md. No detailed gate is waived. The numbered 1.0.0 build is supplied for owner use; formal stable classification remains pending that evidence. No claim of independent CI success on the newly numbered build, certification, signing or external publication. Future distributed revisions must use a higher version number. Existing API 12 backend need not be updated. A clean reinstall is preferable if moving from 0.8.2 and native migration cannot be verified.

---

## Historical report: 0.9.9 RC (before owner acceptance)

# FeatherTrim 0.9.9 — 1.0 RC1 test results

Date: 2026-12-09. API 12. Release candidate, not stable. Manifest/package version 0.9.9 intentionally precedes 1.0.0.

## Provenance and scope

- Extracted the actual 0.8.3 source ZIP. All four 0.8.3 ZIPs match the supplied SHA256SUMS file; source ZIP integrity passed. This is a local integrity check, not an independent signature.
- Reviewed the master prompt, release gate, manifest, rule creation/application and recovery tests, PHP URL and transport policy, rate limiting, HTTP tests, UI contract, CI and package inventory. This is not a complete penetration test or a code security certification.
- No changes to permissions, exclusion policy, CSP/ORB, TLS, SSRF, URL acceptance, image compression, rate limits, HTML Lite, persistent image storage, profiles or defaults. PHP runtime change: product User-Agent version only. The capacity pause after actual proxy capacity errors remains unchanged; no automatic site-compatibility exclusion.
- New guard refuses generated rules containing response-header modifications before native DNR validation/application; mock injects a forbidden rule and verifies prior rules and settings remain unchanged. Legacy response-rule migration remains from 0.8.3.
- Explicit browser package inventory; existing PHP inventory retained. Negative packaging test adds four dummy non-distribution files in a temporary project and verifies all three generated ZIPs remain byte-identical. No private config is shipped.
- Three real, synthetic two-frame GIF/APNG/WebP fixtures (created with Pillow in development, no runtime dependency). Nine exact original-byte comparisons: animation, pixel-limit and no-transform for each. Added an opt-in CLI real HTTPS upstream test; it does not change production code or bypass SSRF checks.

## Executed on 0.9.9

| Check | Result | Evidence / limitation |
|---|---|---|
| `bash scripts/test.sh` | PASS | Node 22.16.0, PHP 8.4.24. Syntax, 3,195 Extended URL cases, 768 path-escape combinations, 97 Public CDN cases; policy parity simulated, worker and DOM mocks, static UI, HAR fixture, PHP security/cache/rate checks. GD/DOM skipped; AVIF GD optional skipped. |
| Forbidden generated response rules | PASS (mock) | Injected CSP-removal rule rejected, previous rules/settings preserved. |
| GIF/APNG/WebP pass-through | PASS | All nine byte-identical outcomes on synthetic encoded files, without GD. No compression quality or EXIF/alpha claim. |
| `python3 tests/http.test.py` | PASS (fixture) | Auth, URL guards, freshness, repeated rate accounting, no image files, rate limiter, fail-closed corrupted rate state. Real PHP endpoint, simulated origin transport. |
| `bash scripts/test.sh --full` | BLOCKED, exit 255 | GD missing; DOM and cURL absent too. The full gate is not weakened. |
| `php tests/live-upstream.test.php ...` | BLOCKED, exit 3 | PHP extension preflight correctly fails before outbound fetch. External DNS lookup also unavailable. No real transport tested. |
| `node tests/browser.test.mjs` | BLOCKED, exit 1 | Chromium 144.0.7559.96; extension page unavailable before functional assertions. Managed ExtensionInstallBlocklist is `*`; no attempt to change the policy. Temporary profile cleanup OK. |
| Firefox native | NOT RUN | Firefox unavailable locally. |
| GitHub Actions / hosted API / live sites / real 0.8.2 upgrade | NOT RUN | No suitable connected runner or configured test hosting; do not infer pass from workflow files or mocks. |
| Packaging | PASS | Versioned ZIPs, allowlists, deterministic repeated build with planted files, manifests, license and SHA256; see accompanying checksums. |

Generic mock background error warnings are expected from deliberate negative cases; exit status was 0. No new live data savings measurement; do not interpret synthetic tests as web traffic benchmarks.

## Prior evidence, not candidate benchmarks

On 0.8.0, the user observed missing images on the Italian Wikipedia Ferrovie dello Stato Italiane article in Extended/Public, with 35 cancellations out of 54 tracked redirects; Originals/Standard displayed all. Unsplash displayed all images in all modes with 18 successful Public CDN compressions, six proxy HTTP 509 errors and six direct/fallback responses; reported measured image payload 573435 → 110718 B, not total page traffic. The exact cause of Wikipedia cancellation and hosting 509 remains unproven. Original image recovery and temporary per-tab capacity pause introduced by 0.8.1 are not validated live. 0.8.2 CSP approach is withdrawn; 0.8.3 migration mock is retained. The earlier full 0.8.3 report remains in its source archive.

## Research and decisions

- Chrome DNR API: https://developer.chrome.com/docs/extensions/reference/api/declarativeNetRequest/ — dynamic rules persist across updates and sessions; preserve separate legacy removal. Generated rules containing response modifications are now rejected. No new permissions or response alteration.
- Chrome extension testing: https://developer.chrome.com/docs/extensions/how-to/test/end-to-end-testing and https://developer.chrome.com/blog/extension-news-june-2025 — use supported headless/testing binaries, no circumvention of managed policy. Existing CI uses Chrome for Testing.
- Mozilla temporary installation and signing: https://extensionworkshop.com/documentation/develop/temporary-installation-in-firefox/ and https://extensionworkshop.com/documentation/publish/signing-and-distribution-overview/ — temporary and signed permanent installation differ; no signing or store publishing done.
- OWASP SSRF Prevention: https://cheatsheetseries.owasp.org/cheatsheets/Server_Side_Request_Forgery_Prevention_Cheat_Sheet.html — retain destination validation, DNS pinning and per-hop redirect checks. Native transport still unverified.

## Release decision

1.0.0 STABLE: **BLOCKED**. The RC can be installed for testing. The complete CI, native Chromium/Firefox, real PHP/GD/DOM/cURL and hosting, real migration, browser cache, EXIF/alpha and quality, live-site compatibility/exclusions and real measured savings on multiple pages including slow connection are mandatory. See `docs/RELEASE_GATE.md`. No gate waived. No claim of certified security, full coverage or production stability.
