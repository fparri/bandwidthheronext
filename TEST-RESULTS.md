# Bandwidth Hero Next 0.2.1 — Test, ricerca e limiti

Data: 7 dicembre 2026. Node 22.16.0, PHP CLI 8.4.24. Baseline: sorgente 0.2.0. Beta tecnica; nessun esito GitHub o collaudo hosting utente attestato per la 0.2.1.

## Evidenza reale e correzione

La diagnostica utente su La Stampa (0.2.0) riporta 184 esclusioni, 103 tentativi di redirect, 47 cache proxy browser, 11 errori proxy, zero 429/413/CSP osservate. Sul dominio www.gedistatic.it, 10 eventi sintassi query e 1 compressa. I contatori non sono additivi. Tutti e tre gli indirizzi editoriali pubblici forniti dall'utente terminano con `?webp`. Il secondo è stato trascritto senza gli escape Markdown del protocollo/host. I tre URL sono conservati in `tests/image-policy.json` e usati anche nel test HTTP locale con cache seminata. La 0.2.0 esclude `?webp` con `query-syntax` e PHP 400; la nuova grammatica ammette flag di formato espliciti in Estesa/Avanzata, senza deroghe per host. Non implica che il server remoto risponda né che sia possibile ridurre una foto già ottimizzata.

## Risultati locali

| Verifica | Esito |
|---|---|
| `bash scripts/test.sh` | PASS, GD/DOM/AVIF saltati |
| Sintassi JS/PHP, UI statica e larghezza popup | PASS |
| Tre URL GEDI reali, modalità Standard/Estesa/Avanzata: DNR simulato, JS e PHP | PASS: Standard esclusa; Estesa/Avanzata ammesse |
| 3.195 URL generate × Estesa/Avanzata: DNR simulato, JS e PHP indipendente | PASS |
| Flag semplici, misti, casing e rifiuto token/firme/assegnazioni/flag ignoti | PASS |
| RE2 locale Latin1, case-insensitive, budget 2.048 byte | PASS: Standard 17, Estesa 116, Avanzata 165 regex (una CDN autorizzata); massimo 88 istruzioni. Verifica sperimentale via libreria di sistema, non dipendenza applicativa né sostituto API Chrome. |
| Statistiche, errori, motivi per dominio, reset e salvataggio/rifiuto regole | PASS con WebExtensions simulate |
| IP/URL, cache, limiti, struttura GIF/AVIF e redirect relativi | PASS |
| `python3 tests/http.test.py` | PASS: API 5, cache seminata per tre URL GEDI e coda raw, autenticazione, metodi, protezioni, header, rate limit |
| `node --check tests/browser.test.mjs` | PASS |
| `node tests/browser.test.mjs` | NON COMPLETATO: pagina estensione non raggiungibile, exit 1; policy locale ExtensionInstallBlocklist: * |
| GD/DOM/cURL reale, AVIF opzionale | NON ESEGUITI: moduli locali mancanti |
| Chromium/Firefox reali, hosting utente, byte risparmiati La Stampa/ANSA | NON VALIDATI |

Il test browser obbligatorio conserva fixture HTTPS e proxy simulato in loopback, aggiunge immagini `?webp`, combinazioni e rifiuti. Non è un test del PHP GD reale. La deroga certificato vale solo per il browser di prova. Nessun download effettivo delle tre fotografie né test del CDN remoto. La parità su un insieme finito non implica copertura o sicurezza universali.

## Ricerca esterna e scelte

Consultazione 7 dicembre 2026. Nessun codice esterno importato.

- RFC 3986 §3.4: https://www.rfc-editor.org/rfc/rfc3986#section-3.4 . La query non deve essere una sequenza di coppie chiave/valore. Il significato di un flag è deciso dall'origine.
- WHATWG URL Standard §5.1: https://url.spec.whatwg.org/#concept-urlencoded-parser . Il parsing form-urlencoded contempla anche sequenze prive di `=`. Non usare il parser per riserializzare l'URL sorgente: potrebbe mutarne la sintassi.
- Chrome DNR: https://developer.chrome.com/docs/extensions/reference/api/declarativeNetRequest/ . `isRegexSupported` e `testMatchOutcome` sono i controlli nativi pertinenti; il gate nativo resta obbligatorio, il test locale RE2 non lo sostituisce.

Decisioni: ammettere i sei nomi di formato raster già noti come flag senza valore (`webp`, `avif`, `jpg`, `jpeg`, `png`, `gif`), preservando le combinazioni consentite. Solo `webp` è attestato dai tre URL GEDI: gli altri sono una scelta progettuale generalizzabile, non funzionalità documentate di quel CDN. Non consentire query arbitrarie o normalizzare aggiungendo `=`. Nessuna eccezione GEDI, nessun cambio dei limiti del server o delle protezioni CSP/ORB. API 5 segnala la nuova policy, cache v3 invariata. Restano le limitazioni e gli obiettivi P0 del Master Prompt.

## Gate aperti

GitHub Actions interamente verde (incluso smoke nativo), prova PHP 8.4/8.5 su hosting reale, Firefox, misura cold/warm e confronto Originali/Comprimi. Ripetere La Stampa con API 5, verificare gli URL GEDI e motivi per dominio, senza confondere ammissibilità, risposta e compressione con risparmio di rete. L'errore `ERR_BLOCKED_BY_ORB` resta da isolare: risposta JSON di errore è una possibile causa, non ancora confermata; non disabilitare ORB. Altri parametri non supportati (es. gstatic) restano da esaminare su evidenza reale. Consultare MASTER_PROMPT per gate 1.0 e vincoli permanenti.
