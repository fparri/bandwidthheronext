# FeatherTrim 0.4.1 — Browse lighter

Personal Data Saver, ispirato a Bandwidth Hero 2.1.4 (licenza MIT originale). Beta tecnica. Manifest V3, JavaScript/HTML/CSS nativi e PHP 8.4+. Nessuna libreria applicativa esterna, database, npm, Composer, bundler o servizio permanente. Node e Python sono utilizzati solo per test e packaging.

## Aggiornamento da WebFeather 0.4.0 o precedenti

1. Aggiorna il motore PHP facoltativamente per il nuovo User-Agent FeatherTrim e i messaggi in inglese; API 8 resta compatibile con WebFeather 0.4.0 e 0.3.1. Preserva `config.php`, token e directory cache. Il nuovo motore accetta anche le richieste Standard precedenti.
2. Estrai lo ZIP dell'estensione nella stessa cartella dell'installazione esistente; ricaricala in `chrome://extensions` o nel gestore del browser. Conservando la cartella/ID, impostazioni e statistiche rimangono disponibili.
3. In Settings, Check connection: deve indicare **API 8**. Seleziona **Extended** nel popup, attiva e ricarica una pagina pubblica con Ctrl+F5. Standard, Estesa e CDN pubbliche restano invariate; la vecchia Avanzata migra a Estesa. Domini CDN, token e statistiche sono preservati. La cache v3 rimane valida: non serve svuotarla per aggiornare.
4. Per verificare la compressione effettiva, usa Comprimi oppure disattiva il filtro visivo locale in modalità Bianco e nero. Il filtro CSS non implica un risparmio di banda.

## Identità e licenza

FeatherTrim — Browse lighter. Nuova icona originale vettoriale e PNG per browser, UI interamente in inglese. Licenza GPL-3.0-or-later per la distribuzione complessiva; conserva integralmente l’avviso MIT upstream in LICENSE-MIT e NOTICE.md. FeatherTrim sostituisce WebFeather dopo una ricerca preliminare; disponibilità marchio/store non verificata definitivamente. Non cambiare cartella di installazione o ID Gecko durante l’aggiornamento. I nomi interni Hero e gli header X-Hero-* sono mantenuti deliberatamente per compatibilità.

## Funzioni

- Originali, Comprimi, Bianco e nero, Blocca; profili di qualità e ridimensionamento proporzionale; WebP restituito solo se più piccolo. JPEG, PNG, WebP, GIF statiche e AVIF statiche riconosciute (AVIF opzionale in GD). Animazioni note e AVIF/GIF ambigui conservati. SVG/ICO riconoscibili non reindirizzati. I limiti dei pixel e di memoria evitano decodifiche troppo onerose: se la risorsa raster è stata già scaricata, il motore può restituirla invariata.
- Blocco prima del download con segnaposto SVG locale e recupero singola immagine/contenuto della pagina. Dimensioni conservate se definite da HTML/CSS; non si possono conoscere esattamente quelle intrinseche delle immagini non scaricate. Ripristino su errore per elementi img raggiungibili, non garantito per background CSS. Blocco opzionale di media/font, non di ogni stream via fetch/XHR.
- HTML Lite su richiesta: testo selezionato di una pagina pubblica, restituito in JSON con gzip quando disponibile. Non è un proxy HTML trasparente. Il browser negozia già gzip/Brotli/Zstd con i siti.
- Statistiche locali persistenti e reset. I byte risparmiati sono la differenza tra payload originario ricevuto dal proxy e payload restituito, **non** la fatturazione della rete: overhead, cache e compressione HTTP originaria non sono misurati esattamente. Le immagini bloccate si contano quando osservabili; i byte ignoti non si stimano. Il filtro CSS in bianco e nero non produce risparmio. Le richieste osservate durante un reset possono arrivare dopo il reset. Le statistiche vengono raggruppate per ridurre le scritture locali; una chiusura improvvisa può perdere gli ultimi eventi non salvati.
- UI inglese, popup 376 px, dark/light automatici, componenti nativi con focus visibile, diagnostica espandibile, configurazione JSON senza token. Cache privata su file (TTL 7 giorni, quota 250 MiB, GC durante le richieste). Diagnostica PHP e test diretto del compressore.

## Copertura: nuovo motore generalizzato

Il tipo di risorsa `image` classificato dal browser è il segnale principale. Non si tenta più di enumerare a mano combinazioni di parametri CDN. Una regola strutturale DNR intercetta le immagini; piccole guardie di priorità superiore, generate da un dizionario finito, fanno passare direttamente le URL non ammesse. PHP valida indipendentemente l'URL prima del download. Ogni espressione rispetta il limite RE2 del browser secondo i test locali; la CI verifica anche la compilazione nativa di Chrome.

| Modalità | Copertura |
|---|---|
| Standard | File raster HTTPS con suffisso, senza query. |
| Estesa | Risorse image HTTP(S) pubbliche, anche senza estensione, con tutte le combinazioni dei nomi e valori pubblici riconosciuti e flag di formato senza valore. Consigliata per siti pubblici. |
| CDN pubbliche (opt-in) | Query più flessibili soltanto sugli host sorgente autorizzati e sottodomini, tramite HTTPS. Gli altri host restano in Estesa. |

Estesa continua ad accettare tutte le combinazioni dei parametri noti, i flag raster senza `=` e la provenienza documentata Wikimedia. CDN pubbliche supera il dizionario dei nomi e dei valori sulle sole CDN che autorizzi, senza eliminare o riscrivere query. Ammette nomi ASCII e valori con lettere, numeri, segni `._~,+:-` e `%2C`, `%3A`, `%20` selettivi. Esempi: `?crop=16%3A9&custom=opaque-value`, `?q=tbn:ANd9GcT_example`. Sono esempi di ammissibilità, non prove di download reale. Restano esclusi i delimitatori ambigui e le chiavi riconoscibili di autenticazione, firma, sessione, segreti, identità o controllo proxy. Non è possibile identificare ogni valore privato: questa modalità **richiede consenso esplicito** e non va usata su CDN private o con dati riservati. La lista è una politica client, non una ACL server.

Per provarla: Impostazioni → Copertura e qualità → **CDN pubbliche** → inserisci, uno per riga, soltanto host di immagini pubbliche che vuoi autorizzare. Per esempio `www.gedistatic.it`, `www.gelestatic.it`, `thumb.wikimedia.org`, `upload.wikimedia.org` (nessuna lista aggiunta automaticamente). Salva e conferma; gli altri host continuano a usare Estesa. Selezionando CDN pubbliche con lista vuota si ottiene Estesa. Per tornare alla politica precedente, seleziona Estesa. La vecchia Avanzata è stata rimossa: gli utenti migrati possono selezionare CDN pubbliche e confermare il consenso se desiderano riattivare la copertura più ampia.

Le protezioni dei percorsi, SSRF, DNS pinning, TLS, token, cache e assenza di inoltro delle credenziali rimangono. URL con parametri sconosciuti sono esclusi in Estesa; in CDN pubbliche il consenso vale solo sui domini inseriti. Usa le liste di pagine consentite ed escluse: non usare il proxy su servizi autenticati, webmail, home banking o intranet. L'hosting può registrare gli URL nei log. Query sconosciute non sono un'indicazione di sicurezza; il controllo dei nomi è euristico. Non allargare le regole per aggirare protezioni dell'origine.

### Diagnostica

Il popup separa: tentativi di redirect, escluse dalla politica, originali dirette (incl. ripristini), originali da cache, compresse/invariate, limiti/formati, cache proxy, HTTP 413/429, CSP osservate, errori di rete e ultimo motivo PHP. API 8 aggiunge l’ultimo errore HTTP e la sua causa, separati dall’ultima risposta riuscita; se il browser rende disponibili le intestazioni prima di un errore ORB, il proxy espone `X-Hero-Error` con causa sintetica. Nessuna disabilitazione di ORB e nessuna garanzia di disponibilità delle intestazioni in ogni caso. Sono contatori di eventi osservabili, non conteggi esaustivi o mutuamente esclusivi. Nessun URL o token è registrato nei contatori. Il pulsante Prova compressione immagine interroga lo stesso endpoint, ma non dimostra l'intercettazione su una pagina e non incrementa le statistiche di navigazione. La diagnostica mostra i limiti configurati. Un errore 429 frequente indica che il limite delle richieste a monte può essere troppo basso per il sito; non aumentarlo indiscriminatamente su hosting condiviso.

### Limiti reali

Chrome MV3 usa DNR e non offre a un'estensione ordinaria la riscrittura generale del body HTTP. La copertura è limitata a richieste di rete classificate `image`: fetch/XHR generici, blob/data URL, canvas e risposte generate dal service worker/CacheStorage non sono intercettati in generale. Le CSP dei siti non vengono rimosse; CORS, protezione hotlink, login, iframe, estensioni concorrenti e cache possono ridurre la copertura. La lista `only` opera sul dominio iniziatore, quindi iframe terzi possono rimanere esclusi. Le immagini già ottimizzate o animate possono restare invariate. GIF statiche sono decodificate solo dopo controllo strutturale; PHP GD può perdere metadati e profili colore. Il server usa banda e CPU per recuperare gli originali: il risparmio riguarda il client. Il progetto non è un audit di sicurezza indipendente o un prodotto certificato.

## Installazione

Chrome/Edge/Brave: estrai `feathertrim-chromium.zip`, apri `chrome://extensions`, attiva Modalità sviluppatore, carica la cartella con `manifest.json`. Firefox 140+: estrai `feathertrim-firefox.zip`, apri `about:debugging#/runtime/this-firefox`, carica temporaneamente `manifest.json`; per installazione permanente standard serve firma Mozilla. Il blocco locale funziona anche senza server. Per PHP vedi [SERVER.md](SERVER.md). Il risparmio è inizialmente disattivato.

## GitHub Actions e test

Carica tutto il contenuto dello ZIP sorgente, inclusa `.github/`, nella radice di un repository GitHub. Actions → **Validate and package**. Il workflow esegue prima lo smoke test Chrome for Testing (regole native e fixture locale HTTPS con redirect reali, header di autenticazione, query miste, CSS/iframe, esclusioni, blocco e popup), poi PHP 8.4 con moduli, JavaScript, parità DNR/JS/PHP e test HTTP, e pubblica i tre ZIP con SHA256 nell'artifact `feathertrim`. Lo smoke test è anche avviabile separatamente. La fixture usa un certificato effimero di test e un proxy simulato in loopback, non il tuo hosting; le deroghe TLS valgono solo nel processo browser di test, mai nel prodotto. Non richiede secret né pubblica automaticamente sugli store. Nessuna libreria di automazione aggiuntiva.

```bash
bash scripts/test.sh             # test disponibili nell'ambiente locale
bash scripts/test.sh --full      # obbliga GD e DOM
python3 tests/http.test.py
node tests/browser.test.mjs       # Node 22+, Chromium/Chrome for Testing, OpenSSL
python3 scripts/package.py
```

Il test reale del browser e i test GD/DOM/cURL completi non sono stati completati nell'ambiente di preparazione delle release 0.4.0 e 0.4.1; vedi [TEST-RESULTS.md](TEST-RESULTS.md). La release resta beta. GitHub Actions deve passare prima di considerare validata la pipeline. Non è stata pubblicata, firmata o distribuita sugli store.

## Sorgenti

`extension/` codice WebExtensions comune; `server/` PHP; `scripts/` packaging/test; `tests/` test senza librerie; `.github/workflows/` CI; `LICENSE` GPL-3.0-or-later, `LICENSE-MIT` avviso upstream e `NOTICE.md` attribuzione.

### Regressioni da mantenere

I tre URL GEDI `?webp` e i due URL Wikimedia/Riccione con query `utm_source=it.wikipedia.org&utm_campaign=parser&utm_content=thumbnail` forniti dall'utente restano fixture della politica Estesa, senza ampliare arbitrariamente i parametri UTM su altri siti. L'ammissione dei percorsi CDN percent-encoded (%3A, %2F e altri escape selezionati) resta invariata. Il risparmio reale dipende da formato, cache, proxy e navigazione, non dalla sola ammissibilità.

Nel popup, **Diagnostics and HTML stats → Tab domains and reasons** mostra fino a 8 domini con eventi osservati. Registro temporaneo limitato a 16 schede e 32 domini per scheda; si perde al riavvio del worker, alla navigazione o al reset. Per il confronto: Comprimi, stesso profilo, stessi siti, cache disabilitata da DevTools durante ciascun test; confronta Estesa e CDN pubbliche, non il filtro CSS. Il collaudo sui siti reali e sul proprio hosting rimane aperto.
