# Bandwidth Hero Next 0.2.0 — Test, ricerca e limiti

Data: 7 dicembre 2026. Node 22.16.0, PHP CLI 8.4.24. Baseline: sorgente 0.1.7 effettivo. Release beta; nessun esito GitHub o collaudo su hosting utente attestato per la 0.2.0.

| Verifica | Esito |
|---|---|
| `bash scripts/test.sh` | PASS (GD/DOM/AVIF saltati) |
| Sintassi JS/PHP, UI statica e larghezza popup | PASS |
| Fixture URL e isolamento parametri proxy, codifica percorsi, query vuote e protezioni | PASS |
| 2.673 URL generate × Estesa/Avanzata: DNR simulato, JS e PHP indipendente | PASS |
| RE2 locale, Latin1, case-insensitive, budget 2.048 byte | PASS: Standard 17, Estesa 112, Avanzata 158 regex (configurazione di prova con CDN autorizzata); massimo 88 istruzioni programma. Verifica sperimentale via libreria di sistema, non dipendenza del progetto né sostituto API Chrome. |
| Statistiche, errori, motivi per dominio, reset e salvataggio/rifiuto regole | PASS con WebExtensions simulate |
| IP/URL, cache, limiti, struttura GIF/AVIF e redirect relativi | PASS |
| `python3 tests/http.test.py` | PASS: auth, metodi, API 4, purge, fixture cache, percorsi encoded preservati, rifiuti e rate limit |
| `node --check tests/browser.test.mjs` | PASS |
| `node tests/browser.test.mjs` | NON COMPLETATO: policy locale ExtensionInstallBlocklist: *; pagina estensione non disponibile, exit 1 |
| GD/DOM/cURL reale, AVIF opzionale | NON ESEGUITI: moduli locali mancanti |
| Chromium/Firefox reali, hosting utente, La Stampa/ANSA | NON VALIDATI |

Il test browser obbligatorio conserva fixture HTTPS e proxy simulato in loopback; include nuove URL dinamiche, percorsi CDN codificati e rifiuti. Non è un test del PHP GD reale. La deroga certificato vale solo per il browser di prova. Le fixture La Stampa riproducono il pattern CDN pubblico indicizzato, non l'URL integrale verificato di una fotografia reale; gli altri esempi sono rappresentativi delle sintassi documentate. La parità su un insieme finito non implica copertura o sicurezza universali. La diagnosi per dominio è volatile e limitata, non conta tutte le immagini della pagina.

## Ricerca esterna e scelte

Consultazione 7 dicembre 2026; fonti primarie e confronto con alternative. Nessun codice esterno importato.

- RFC 3986, §7.3: https://www.rfc-editor.org/rfc/rfc3986 ; WHATWG URL: https://url.spec.whatwg.org/ . Separare componenti e decodifica per i controlli; mantenere il percorso originale nella richiesta. Non equiparare ogni percent-escape a un rischio. La destinazione esterna resta validata indipendentemente da eventuali URI incorporati.
- Thumbor: https://thumbor.readthedocs.io/en/latest/usage.html ; Cloudinary fetch: https://cloudinary.com/documentation/fetch_remote_images ; Imgix fit/format: https://docs.imgix.com/apis/rendering/size/fit e https://docs.imgix.com/apis/rendering/format/fm . Gli URI incorporati e le trasformazioni nel percorso sono sintassi reali; valori di query documentati ispirano estensione del dizionario. Consultati anche risultati ufficiali Akamai su imwidth/imdensity e Cloudflare Image Transformations. Il dizionario non è un validatore di ogni servizio.
- Chrome DNR: https://developer.chrome.com/docs/extensions/reference/api/declarativeNetRequest ; codice Chromium: https://chromium.googlesource.com/chromium/src/+/main/extensions/browser/api/declarative_net_request/ . RE2 compilato, non lunghezza testuale; verifica locale approssimata con Latin1 e limite 2 KiB. Gate nativo conservato.
- MDN webRequest: https://developer.mozilla.org/en-US/docs/Mozilla/Add-ons/WebExtensions/API/webRequest ; Chrome webRequest: https://developer.chrome.com/docs/extensions/reference/api/webRequest . Firefox consente strategie bloccanti diverse; mantenuto motore DNR comune per ora, senza aggiungere un secondo motore non collaudato. Non usare API enterprise come requisito.
- Bandwidth Hero originale: https://github.com/ayastreb/bandwidth-hero . L'architettura originale modifica CSP; confronto anche con risultati pubblici del progetto Bandwidth Guardian MV3 (riscrittura content script e rimozione CSP dichiarate). Non importati né riprodotti questi meccanismi: rischio di download già avvenuto e indebolimento delle protezioni. Non dimostrata superiorità prestazionale dell'architettura corrente.
- OWASP SSRF: https://cheatsheetseries.owasp.org/cheatsheets/Server_Side_Request_Forgery_Prevention_Cheat_Sheet.html (risultati indicizzati, pagina diretta non disponibile nella consultazione). Mantenuti IP/DNS pinning, redirect rivalidati, TLS e autenticazione. Guardie path/ID sono euristiche, non garanzia di URL pubblica; CDN esterne possono avere comportamenti propri. Query ignote e codificate restano escluse.

Il riscontro specifico La Stampa viene da una scansione pubblica indicizzata di URL del CDN gelestatic, non da una sessione di navigazione con l'estensione. L'accesso diretto alla fonte non è riuscito. Non sono stati verificati byte, CSP o risposta della fotografia effettiva.

## Gate aperti

GitHub Actions interamente verde (incluso smoke nativo), prova PHP 8.4/8.5 su hosting reale, Firefox, misura cold/warm e confronto Originali/Comprimi su più pagine pubbliche. Usare diagnostica per dominio e DevTools Rete; distinguere immagini escluse, dirette, compresse, invariate, CSP, cache, errori e limiti. Nessuna percentuale di miglioramento attribuita a La Stampa o ANSA prima della misurazione. Non rimuovere CSP o aprire query arbitrarie per aumentare il numero di richieste. Consultare MASTER_PROMPT per gate 1.0 e vincoli permanenti.
