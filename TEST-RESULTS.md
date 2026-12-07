# Bandwidth Hero Next 0.1.7 — Test eseguiti e limiti

Ambiente locale: Node.js 22.16.0, PHP CLI 8.4.24, Chromium soggetto a restrizioni di installazione estensioni, RE2 locale. Nessuna libreria aggiunta al runtime. Test locali rieseguiti sul sorgente 0.1.7; il precedente test RE2 resta un’evidenza storica della 0.1.6 (core immutato).

| Verifica | Esito |
|---|---|
| `bash scripts/test.sh` | PASS (moduli opzionali locali esclusi) |
| Sintassi JS/PHP | PASS |
| Fixture copertura, isolamento parametri proxy, protezioni URL | PASS |
| 2.139 URL generate × Estesa/Avanzata: valutazione priorità DNR simulata, JavaScript e validazione PHP indipendente | PASS |
| Compilazione locale RE2 delle 118 espressioni in Avanzata con dominio autorizzato, budget 2.048 byte | PASS storico 0.1.6, non rieseguito (non sostituisce isRegexSupported di Chromium) |
| Statistiche, batching, contatori dirette/escluse, errori 429/413, reset | PASS con API WebExtensions simulate; aggiunti salvataggio Standard/Estesa/Avanzata, rifiuto regex e blocco |
| Contratto UI e dimensionamento CSS statico | PASS |
| Sicurezza URL/IP, cache, limiti, parsing GIF statiche/animate, struttura AVIF, redirect relativi | PASS |
| HTTP PHP locale, autenticazione, metodi, intestazioni immagini con fixture cache, isolamento rate-limit cache hit | PASS |
| GD WebP/GIF/AVIF, DOM HTML5, recupero cURL reale | NON ESEGUITI: moduli PHP non disponibili localmente |
| `node --check tests/browser.test.mjs` | PASS |
| `node tests/browser.test.mjs --rules-only` | NON COMPLETATO: pagina estensione non disponibile per policy locale (ExtensionInstallBlocklist: *); exit 1, non un successo |
| Chrome for Testing con fixture HTTPS reale e proxy simulato | Gate obbligatorio mantenuto, non eseguito con successo localmente |
| Firefox reale, hosting utente e sito ANSA | NON TESTATI |

Il test reale del browser effettua richieste a due host di test mappati a loopback, verifica le richieste effettive al proxy, l'header token, l'assenza di cookie/referer, le esclusioni, le statistiche, gli sfondi CSS e gli iframe; il backend PHP è verificato separatamente. La deroga certificato vale esclusivamente per il browser di test con fixture locale. Il progetto non modifica CSP dei siti. Non viene promesso il 100% di copertura, né una percentuale di miglioramento su ANSA senza misurazioni reali.

Prima di considerare stabile la release: workflow GitHub interamente verde, poi prova sull'hosting API 3 e siti reali, confrontando i nuovi contatori e la scheda Rete. Verifica anche Firefox, se utilizzato. La versione è una beta tecnica.

Log GitHub comunicato dall’utente per 0.1.6: `ReferenceError: apply is not defined`. Il vecchio test selezionava un worker per suffisso generico e chiamava funzioni interne via CDP. La 0.1.7 identifica la pagina dell’estensione corretta e passa attraverso la normale API di messaggistica, confrontando configurazione e ID DNR reali. Non è confermato quale worker fosse stato selezionato nel log originale. Fonti: https://developer.chrome.com/docs/extensions/develop/concepts/messaging e https://chromium.googlesource.com/chromium/src/+/main/components/crx_file/id_util.cc . Nessun test nativo disattivato.
