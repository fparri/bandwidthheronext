# Bandwidth Hero Next 0.1.6 — Test eseguiti e limiti

Ambiente locale: Node.js 22.16.0, PHP CLI 8.4.24, Chromium soggetto a restrizioni di installazione estensioni, RE2 locale. Nessuna libreria aggiunta al runtime. Test eseguiti sul sorgente reale della 0.1.6.

| Verifica | Esito |
|---|---|
| `bash scripts/test.sh` | PASS (moduli opzionali locali esclusi) |
| Sintassi JS/PHP | PASS |
| Fixture copertura, isolamento parametri proxy, protezioni URL | PASS |
| 2.139 URL generate × Estesa/Avanzata: valutazione priorità DNR simulata, JavaScript e validazione PHP indipendente | PASS |
| Compilazione locale RE2 delle 118 espressioni in Avanzata con dominio autorizzato, budget 2.048 byte | PASS (non sostituisce isRegexSupported di Chromium) |
| Statistiche, batching, contatori dirette/escluse, errori 429/413, reset | PASS con API WebExtensions simulate |
| Contratto UI e dimensionamento CSS statico | PASS |
| Sicurezza URL/IP, cache, limiti, parsing GIF statiche/animate, struttura AVIF, redirect relativi | PASS |
| HTTP PHP locale, autenticazione, metodi, intestazioni immagini con fixture cache, isolamento rate-limit cache hit | PASS |
| GD WebP/GIF/AVIF, DOM HTML5, recupero cURL reale | NON ESEGUITI: moduli PHP non disponibili localmente |
| `node tests/browser.test.mjs` | NON COMPLETATO: timeout nel reperimento del service worker dell'estensione nel Chromium locale |
| Chrome for Testing con fixture HTTPS reale e proxy simulato | Predisposto come gate GitHub Actions, non eseguito con successo localmente |
| Firefox reale, hosting utente e sito ANSA | NON TESTATI |

Il test reale del browser effettua richieste a due host di test mappati a loopback, verifica le richieste effettive al proxy, l'header token, l'assenza di cookie/referer, le esclusioni, le statistiche, gli sfondi CSS e gli iframe; il backend PHP è verificato separatamente. La deroga certificato vale esclusivamente per il browser di test con fixture locale. Il progetto non modifica CSP dei siti. Non viene promesso il 100% di copertura, né una percentuale di miglioramento su ANSA senza misurazioni reali.

Prima di considerare stabile la release: workflow GitHub interamente verde, poi prova sull'hosting API 3 e siti reali, confrontando i nuovi contatori e la scheda Rete. Verifica anche Firefox, se utilizzato. La versione è una beta tecnica.
