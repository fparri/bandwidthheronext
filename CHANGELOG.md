# Changelog

## 1.0.0 — owner acceptance build (formal stable gate pending)

- Promote 0.9.9 (1.0 RC1) to numbered 1.0.0 packages after the owner reported all ten acceptance checks complete on 2026-12-09.
- No functional changes: only manifest/popup version, PHP User-Agent version, test version assertion and release documentation. API 12, permissions, security guards, manual exclusions and all defaults unchanged.
- Record the owner-reported checks separately from local results; exact native migration from 0.8.2 and individually unrecorded detailed gate evidence remain outstanding. No claim of independent CI rerun, formal stability, signing or store publication.

## 0.9.9 — 1.0 Release Candidate 1 (not stable)

- Based on verified 0.8.3 source; retain all manual exclusions, CSP/ORB, permissions, URL policies, recovery, capacity pause, image compression and API 12.
- Reject any generated response-header modifications before applying new dynamic rules, even if a future rule-generator regression attempts to introduce them. Mock negative test verifies previous safe rules and settings remain unchanged.
- Restrict Chromium and Firefox packages to an explicit file allowlist; regression tests plant local secret/backup files and verify they do not change the ZIPs. Retain the PHP allowlist.
- Test real synthetic two-frame GIF, APNG and WebP files for byte-identical animation, no-transform and pixel-limit preservation, including without GD. Add opt-in native PHP HTTPS upstream test.
- Native browser and complete PHP gates remain blocked in the current environment; no stable release or external publication claim. Package version 0.9.9 remains below the eventual 1.0.0 version.

## 0.8.3 — Security & Reliability (beta)

- Rebase directly on 0.8.1; withdraw the 0.8.2 CSP-related approach. No modification of response security headers or automatic compatibility exclusions. Existing manual exclusions and bounded original-image recovery remain.
- Remove legacy own dynamic/session response-header modification rules before initial settings read and DNR validation, including when replacement rule validation fails. Keep existing preferences and valid request-header rules.
- Add mock migration and generated-rule/exclusion regression tests and a native CSP/manual exclusion fixture (native execution blocked in the local environment).
- Keep API 12, permissions, compression, URL policies, backend security, rate limits, privacy, existing capacity pause and image-cache policy unchanged. Backend User-Agent version only.
- Local non-full suite and HTTP fixture pass; full PHP/native browser/live-site gates remain open. No stable release claim.

## 0.8.1 — Image Reliability & Proxy Resilience (beta)

- Add document/frame-targeted terminal-request recovery for eligible original candidates, including cancellations without a DOM error event. Completed broken images are also checked at document milestones. A visible stalled candidate with a matching terminal event can retry after three seconds; offscreen incomplete candidates are not forced. Keep responsive attributes and bounded per-element retries.
- After three paired 429/503/509 proxy responses within 30 seconds in one tab, temporarily bypass image compression in that tab until navigation or settings change. Preserve proxy header/auth rules and optional media/font blocking; no global pause or new permission. Do not change server request limits.
- Add numeric `networkFallback` and `proxyPauses` counters, popup status for a paused tab, and privacy disclosure of volatile request matching. Original URL matching state is bounded and not exported; clear on terminal/navigation/reset as applicable.
- Keep Standard, Extended and Public CDNs; no URL grammar changes, site-specific exceptions, server image cache, adaptive classification, or compression algorithm changes. API 12 remains compatible with 0.8.0. PHP User-Agent version only.
- Add deterministic DOM and worker regression tests plus native Chromium fixtures for aborted responsive gallery and 509 recovery/pause. Native browser execution and visual verification on Wikipedia remain open. No release gate is waived.

## 0.8.0 — Final Consolidation (beta)

- API 12: update extension and backend together. Keep the existing private configuration and token.
- Path policy: allow encoded apostrophe, comma and exclamation mark plus raw apostrophe; keep delimiter/alias/double-encoding and sensitive-path restrictions. Exhaustive 256-byte path escape matrix across three coverage modes. No new CDN exceptions or query relaxation.
- Correlate observed redirect attempts with terminal webRequest events using bounded, volatile request IDs. Separate starts, observed/unobserved outcomes, other destinations, explicit cancellations and unpaired proxy outcomes; unknown outcomes are not classified as failures. Preserve successful reason separately from HTTP errors, including 509 before ORB.
- Export anonymous aggregate exclusion reason counters. Stats read/write failures retain pending increments; reset commits before discarding pending counters.
- Bound origin response headers to 64 KiB per hop, retain only necessary metadata, reject duplicate Location/Content-Type, prevent trailers from overriding cache policy, and avoid retaining Set-Cookie values.
- Add mock lifecycle, exclusion export, header collector and native regression checks; no changes to compression profiles, permissions, server image storage, primary popup layout, rate limits or other features. Firefox/native Chromium, real hosting and quantitative benchmark gates remain open.

## 0.7.2 — URL Compatibility (beta)

- Permit encoded parentheses in public image paths, preserving the raw URL.
- Permit up to two terminal encoded equals in nonempty Public CDN values, only on explicitly authorized hosts. Keep sensitive-key, delimiter and double-encoding exclusions.
- Add four exact Wikimedia and Unsplash user URLs, negative fixtures and native browser regression cases.
- API 11: update both components; no changes to compression, storage, permissions, popup layout or rate limit.

## 0.7.1 — Compact Popup (beta)

- Fix the Block-mode popup regression reported by GitHub Actions: primary actions exceeded the existing 580 px budget. Align Profile with its selector; place the restore button beside Click to load; reduce redundant spacing while retaining labels and usable targets.
- Extend native layout checks to all four image modes, both initial viewport widths, and report actual dimensions on failure. Keep the 580 px budget and every functional assertion.
- API 10, interception, compression, authentication, rate limiting, storage and settings unchanged (backend User-Agent version only).

## 0.7.0 — Reliability & measurement (beta)

- Preserve responsive image candidates on recovery; bounded per-element URL attempts, no destructive removal of srcset.
- Validate temporary exceptions against current site/source policy and active mode; roll back installed rules when saving settings fails.
- Count unchanged responses with unknown reasons consistently and restrict network-error strings; enforce response JSON byte limits while streaming. Add Retry-After for rate-limit responses.
- Four native visual image controls; coverage moved to Settings; anonymous numeric diagnostics export.
- Local HAR comparison utility, live-site and 1.0 release gate, native Chromium responsive regression. API 10 unchanged.
- No server-side image cache, adaptive image classification, extra runtime libraries or expanded URL policy.


## 0.6.0 — Stateless Image Proxy (beta)
- Remove all persistent server-side image caching, cache files, cache quota/TTL/GC, cache inspection and purge API, cache dashboard and cache-hit headers. No runtime fallback or migration for the removed cache.
- API 10: retain the fixed-minute authenticated operation limit in one dedicated private numeric state file using PHP file locking. Report rate-limiter readiness instead of image storage.
- Use browser-only HTTP cache headers with explicit origin freshness, age and fetch/processing time, capped at one hour; honor no-transform. Unknown freshness, redirects and sensitive cache directives default to no-store.
- Keep English UI compact, current profiles, interception rules, SSRF checks, fallback, browser-cache diagnostics, settings, IDs, statistics, HTML Lite and versioned artifacts. No adaptive classification.
- Update user README, server upgrade instructions, Master Prompt and tests. Clear old image files before upgrading; remove the obsolete cache.php manually. No new runtime dependencies.

## 0.5.2 — Browser smoke cleanup (beta)
- Fix intermittent ENOTEMPTY when removing the temporary Chromium profile after the browser exits, using bounded native filesystem retries.
- Preserve the original test error if cleanup also fails; keep all CI assertions and mandatory gates.
- API 9, cache v3, runtime behavior and versioned build artifact naming unchanged.

## 0.5.1 — Versioned build artifacts (beta)
- The GitHub Actions artifact and the Chromium, Firefox and PHP ZIP filenames now use the release version read from the extension manifest automatically.
- Clean stale generated archives, verify package names and hashes, preserve deterministic builds and all existing CI gates.
- API 9, cache v3, settings, browser IDs and compression behavior unchanged. No adaptive compression by image category.

## 0.5.0 — Clean identity & cache dashboard (beta)
- Exclusive FeatherTrim identifiers, API 9 headers, explicit scope, new Gecko ID; removed old protocol and settings aliases. Fresh installation may require manual settings import.
- User-focused English README and private cache setup guide. Authenticated on-demand cache path, bytes, file count and expiry diagnostics.
- Compact English popup, native SVG icons, progressive disclosure and cache capacity indicator. Compression and interception policy unchanged.
- Legal attribution retained only in NOTICE and license files. No runtime libraries.

## 0.4.1 — FeatherTrim / Naming (beta)
- Adopted FeatherTrim at the user’s request following preliminary name screening; formal trademark clearance remains open.
- English UI, feather icon, green palette, GPL-3.0-or-later and upstream MIT attribution retained.
- Manifest, display strings, User-Agent, exported settings filename and CI artifacts updated; API 8, cache v3, permissions, Gecko ID and storage unchanged. No compression changes.

## 0.4.0 — Browse lighter (beta)
- New name and original feather icon, English UI and backend messages, refreshed green theme.
- GPL-3.0-or-later distribution, upstream MIT notice and attribution preserved in all archives.
- API 8, cache v3, Gecko ID, storage, permissions and interception policy unchanged.
- CI artifact and archive filenames updated; no runtime dependencies.

## 0.3.1 — Coverage Streamlining (beta)
- Rimossa Avanzata da popup, impostazioni, DNR e backend; API 8 rifiuta lo scope eliminato.
- Migrazione a Estesa senza estensione implicita del consenso; lista CDN migrata. Configurazioni CDN pubbliche già autorizzate preservate.
- Regole delle tre modalità attuali invariate; regressioni, test migrazione e Master Prompt aggiornati. Cache v3 e identità invariate.

## 0.3.0 — Public CDN Opt-in (beta)
- Modalità CDN pubbliche esplicita: query strutturate e valori opachi su host autorizzati, guardie sensibili e delimitatori non ambigui, URL invariato. Nessuna modifica automatica del consenso. Estesa e precedente Avanzata conservate; quest’ultima nascosta se non in uso, trie precedente generato solo se necessario.
- 123 regole nella nuova modalità con un host autorizzato rispetto alle 167 della vecchia Avanzata (118 Estesa).
- API 7, scope `public`, passaggio a Estesa sui redirect a host differente, header `error-reason header`, diagnosi origine HTTP distinta dal problema di rete/ORB. User-Agent aggiornato e contatto pubblico facoltativo. Cache v3 invariata.
- 88 nuovi casi di parità e regressione, test HTTP e fixture CDP per opt-in, esclusioni e fallback su JSON HTTP 502; collaudo nativo e GD/cURL/DOM reale ancora aperti. Master consolidato.

## 0.2.2 — Public Media Provenance (beta)
- Due URL Wikipedia/Riccione forniti dall’utente: query UTM di provenienza pubblica ammessa su thumb/upload.wikimedia.org in Estesa/Avanzata; policy esatta parser/thumbnail, nessuna query arbitraria.
- Due regole RE2 compatte, controlli di sicurezza con priorità superiore, URL preservato; API 6, cache v3, identità e UI conservate.
- Regressioni JS/DNR/PHP, cache HTTP e fixture Chromium; risparmio reale non ancora verificato.

## 0.2.1 — Public Format Flags (beta)
- Corregge il rifiuto di `?webp`, riprodotto su tre URL editoriali GEDI forniti dall’utente. Politica generale: sei flag di formato senza valore, anche con parametri già ammessi, nessuna deroga per dominio.
- API 5 per distinguere il nuovo contratto di ammissibilità; cache v3, impostazioni, identità e UI invariati salvo versione/diagnostica API.
- Guardie JS/DNR/PHP coerenti: flag ignoti, assegnazioni ai flag, token, firme e parametri proxy nella coda sorgente restano esclusi.
- Fixture reali URL, test negativi, HTTP con cache seminata e fixture browser ampliati. Il risparmio reale e la causa degli errori ORB restano da verificare.

## 0.2.0 — Universal Image Engine (beta)
- API 4: percorsi CDN con percent-encoding selettivo, query vuote in Estesa/Avanzata, dizionario pubblico ampliato. URL raw preservati, guardie di sicurezza mantenute e aggiornate; cache v3 invariata.
- Classificazione delle esclusioni centralizzata in JavaScript e validazione PHP indipendente, con regole DNR verificate offline con RE2.
- Diagnostica temporanea per dominio e motivo nella scheda corrente, senza cronologia persistente.
- Fixture CDN, test HTTP, parità delle politiche e fixture nativa ampliati; nessuna dipendenza runtime. Ricerca esterna e gate documentati. Collaudo sito reale e Chrome/Firefox ancora aperti.


## 0.1.7 — Browser CI fix

- Corretto il test CDP che selezionava genericamente `background.js` e invocava `apply` fuori dal suo contesto. Identificazione deterministica dell’estensione Linux, verifica di nome, ID e versione, messaggi `get`/`save`/`reset` reali e controllo delle regole installate.
- Aggiunta regressione mock del salvataggio e del rifiuto regex; gate nativo e fixture HTTPS, privacy, statistiche, blocco e layout invariati.
- Solo test, documentazione e versione UI; backend PHP API 3 e motore di intercettazione invariati. Il gate Chrome resta da verificare su GitHub.

## 0.1.6 — Image coverage engine

- Sostituzione delle famiglie regex manuali con grammatica DNR generalizzata e guardie compatte generate da dizionario; tutte le combinazioni dei parametri pubblici noti, incl. ID/versioni in Estesa. Avanzata aggiunge parametri sui soli domini autorizzati.
- HTTP pubblico in Estesa/Avanzata, GIF statiche con riconoscimento strutturale, MIME effettivo, redirect relativi, migliore gestione EXIF e cache. Animazioni conservate; SSRF, DNS pinning, token e CSP invariati.
- API 3 e cache v3, limite upstream applicato ai miss, motivazione risultato PHP e limiti in diagnostica.
- Statistiche aggregate, diagnostica originali/escluse, errori 429/413/CSP e rete. Popup compatto preservato.
- 2.139 URL in due modalità, test parità DNR/JS/PHP, smoke HTTPS locale obbligatorio su GitHub. Non ancora validato end-to-end localmente.


## 0.1.5 — DNR Memory Fix

- Divise le regex di reindirizzamento e di esclusione per rispettare il budget RE2 di 2 KiB. Anche Standard poteva essere colpita dalla guardia unica.
- Copertura Estesa/Avanzata mantenuta per le famiglie principali di parametri; alcune combinazioni miste meno comuni rimangono originali. Nessun allentamento delle guardie per query sconosciute o dati sensibili. PHP invariato (API 2).
- Errore di attivazione con ID della regola non accettata. Test reale DNR in Chrome for Testing obbligatorio in GitHub Actions prima del packaging; collaudo UI completo sempre disponibile manualmente.
- UI, configurazione, token e statistiche invariati rispetto alla 0.1.4; nessuna dipendenza runtime nuova.

## 0.1.4 — Popup Layout Fix

- Dimensionamento esplicito del documento popup, senza vincoli circolari basati su viewport.
- Pannello compatto con scorrimento verticale interno, gerarchia e controlli più leggibili.
- Spiegazioni dei contatori spostate nella diagnostica; nessuna funzionalità rimossa.
- Test di regressione del layout. Backend 0.1.3 (API 2) e regole di rete invariati.

## 0.1.3 — Extended Image Coverage (beta tecnica)

- Tre livelli di intercettazione: Standard, Estesa, Avanzata con lista CDN sorgenti.
- Richieste `image` con URL dinamici e query pubbliche tipizzate, conservazione delle esclusioni, niente bypass delle CSP.
- Parsing raw della coda `src`: i parametri sorgente non sovrascrivono quelli del compressore; validazione indipendente in PHP e sui redirect.
- AVIF statiche conservativamente riconosciute, elaborate soltanto se GD le decodifica e il risultato WebP è più piccolo. Contenitori ambigui e animazioni note conservati.
- Filtro CSS locale opzionale per immagini HTML nella modalità bianco e nero; non altera i contatori.
- Fallback DOM coerente con la politica di copertura; richiesta ripristino a tutti i frame raggiungibili.
- Popup compatto, controllo di copertura, diagnostica espandibile, ricarica esplicita, impostazioni raggruppate; helper UI nativi condivisi. CSS ripulito e sorgenti UI formattati.
- API 2, chiavi cache v2; backend compatibile con richiesta Standard precedente. Token e formato statistiche invariati.
- Test di parità JS/PHP/DNR, isolamento parametri raw, cache fixture HTTP dinamica, contenitori AVIF e contratto UI. Workflow manuale aggiuntivo per Chrome for Testing.

La release richiede ancora il collaudo completo GD/DOM/cURL su GitHub e su un hosting reale, oltre ai browser Chromium e Firefox. Non è stata pubblicata sugli store.
