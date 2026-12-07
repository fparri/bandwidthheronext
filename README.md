# Bandwidth Hero Next 0.2.1 — Public Format Flags

Personal Data Saver, ispirato a Bandwidth Hero 2.1.4 (licenza MIT originale). Beta tecnica. Manifest V3, JavaScript/HTML/CSS nativi e PHP 8.4+. Nessuna libreria applicativa esterna, database, npm, Composer, bundler o servizio permanente. Node e Python sono utilizzati solo per test e packaging.

## Aggiornamento dalla 0.1.7 (o precedente)

1. **Aggiorna prima il motore PHP** con i file del nuovo ZIP. Preserva `config.php`, token e directory cache. Il nuovo motore accetta anche le richieste Standard precedenti.
2. Estrai lo ZIP dell'estensione nella stessa cartella dell'installazione esistente; ricaricala in `chrome://extensions` o nel gestore del browser. Conservando la cartella/ID, impostazioni e statistiche rimangono disponibili.
3. In Impostazioni, Verifica connessione: deve indicare **API 5**. Seleziona **Estesa** nel popup, attiva e ricarica una pagina pubblica con Ctrl+F5. Le impostazioni di copertura già salvate sono preservate. La cache v3 rimane valida: non serve svuotarla per aggiornare.
4. Per verificare la compressione effettiva, usa Comprimi oppure disattiva il filtro visivo locale in modalità Bianco e nero. Il filtro CSS non implica un risparmio di banda.

## Funzioni

- Originali, Comprimi, Bianco e nero, Blocca; profili di qualità e ridimensionamento proporzionale; WebP restituito solo se più piccolo. JPEG, PNG, WebP, GIF statiche e AVIF statiche riconosciute (AVIF opzionale in GD). Animazioni note e AVIF/GIF ambigui conservati. SVG/ICO riconoscibili non reindirizzati. I limiti dei pixel e di memoria evitano decodifiche troppo onerose: se la risorsa raster è stata già scaricata, il motore può restituirla invariata.
- Blocco prima del download con segnaposto SVG locale e recupero singola immagine/contenuto della pagina. Dimensioni conservate se definite da HTML/CSS; non si possono conoscere esattamente quelle intrinseche delle immagini non scaricate. Ripristino su errore per elementi img raggiungibili, non garantito per background CSS. Blocco opzionale di media/font, non di ogni stream via fetch/XHR.
- HTML Lite su richiesta: testo selezionato di una pagina pubblica, restituito in JSON con gzip quando disponibile. Non è un proxy HTML trasparente. Il browser negozia già gzip/Brotli/Zstd con i siti.
- Statistiche locali persistenti e reset. I byte risparmiati sono la differenza tra payload originario ricevuto dal proxy e payload restituito, **non** la fatturazione della rete: overhead, cache e compressione HTTP originaria non sono misurati esattamente. Le immagini bloccate si contano quando osservabili; i byte ignoti non si stimano. Il filtro CSS in bianco e nero non produce risparmio. Le richieste osservate durante un reset possono arrivare dopo il reset. Le statistiche vengono raggruppate per ridurre le scritture locali; una chiusura improvvisa può perdere gli ultimi eventi non salvati.
- UI italiana, popup 376 px, dark/light automatici, componenti nativi con focus visibile, diagnostica espandibile, configurazione JSON senza token. Cache privata su file (TTL 7 giorni, quota 250 MiB, GC durante le richieste). Diagnostica PHP e test diretto del compressore.

## Copertura: nuovo motore generalizzato

Il tipo di risorsa `image` classificato dal browser è il segnale principale. Non si tenta più di enumerare a mano combinazioni di parametri CDN. Una regola strutturale DNR intercetta le immagini; piccole guardie di priorità superiore, generate da un dizionario finito, fanno passare direttamente le URL non ammesse. PHP valida indipendentemente l'URL prima del download. Ogni espressione rispetta il limite RE2 del browser secondo i test locali; la CI verifica anche la compilazione nativa di Chrome.

| Modalità | Copertura |
|---|---|
| Standard | File raster HTTPS con suffisso, senza query. |
| Estesa | Risorse image HTTP(S) pubbliche, anche senza estensione, con tutte le combinazioni dei nomi e valori pubblici riconosciuti e flag di formato senza valore. Consigliata per siti pubblici. |
| Avanzata | Estesa più nomi CDN aggiuntivi solo sui domini esplicitamente autorizzati. Se nessuna CDN è configurata equivale a Estesa. |

Esempio ora ammesso in Estesa: `https://cdn.esempio.it/photo?id=123&v=42&width=800&format=webp&fit=scale&auto=format,compress&dpr=1.5`. Il dizionario consente parametri di dimensione, qualità, formato, crop, versione e identificativi numerici, con valori numerici brevi (anche decimali o liste) o parole pubbliche note. Avanzata aggiunge ad esempio `rect`, `orient`, `trim`, `pad`, `scale`, `zoom`. I valori sono una grammatica di trasporto, non la validazione della semantica di ogni CDN: un parametro valido per noi può non essere riconosciuto dall'origine.

URL con parametri sconosciuti, firme, credenziali, query codificate, valori arbitrari, percorsi privati/tracking riconoscibili, host locali riconoscibili e URL non HTTP(S) non vengono intenzionalmente inoltrati. Non si può determinare se ogni URL è pubblica: anche un ID numerico o una path possono essere sensibili. Configura i domini consentiti nelle Impostazioni, escludi servizi autenticati, webmail, home banking e intranet. Non usare il proxy su dati riservati. Il server valida DNS e IP pubblici e fissa l'IP ad ogni hop; il token non è nella query. L'hosting può registrare gli URL nei log.

### Diagnostica

Il popup separa: tentativi di redirect, escluse dalla politica, originali dirette (incl. ripristini), originali da cache, compresse/invariate, limiti/formati, cache proxy, HTTP 413/429, CSP osservate, errori di rete e ultimo motivo PHP. Sono contatori di eventi osservabili, non conteggi esaustivi o mutuamente esclusivi. Nessun URL o token è registrato nei contatori. Il pulsante Prova compressione immagine interroga lo stesso endpoint, ma non dimostra l'intercettazione su una pagina e non incrementa le statistiche di navigazione. API 4 mostra i limiti configurati. Un errore 429 frequente indica che il limite delle richieste a monte può essere troppo basso per il sito; non aumentarlo indiscriminatamente su hosting condiviso.

### Limiti reali

Chrome MV3 usa DNR e non offre a un'estensione ordinaria la riscrittura generale del body HTTP. La copertura è limitata a richieste di rete classificate `image`: fetch/XHR generici, blob/data URL, canvas e risposte generate dal service worker/CacheStorage non sono intercettati in generale. Le CSP dei siti non vengono rimosse; CORS, protezione hotlink, login, iframe, estensioni concorrenti e cache possono ridurre la copertura. La lista `only` opera sul dominio iniziatore, quindi iframe terzi possono rimanere esclusi. Le immagini già ottimizzate o animate possono restare invariate. GIF statiche sono decodificate solo dopo controllo strutturale; PHP GD può perdere metadati e profili colore. Il server usa banda e CPU per recuperare gli originali: il risparmio riguarda il client. Il progetto non è un audit di sicurezza indipendente o un prodotto certificato.

## Installazione

Chrome/Edge/Brave: estrai `bandwidth-hero-chromium.zip`, apri `chrome://extensions`, attiva Modalità sviluppatore, carica la cartella con `manifest.json`. Firefox 140+: estrai `bandwidth-hero-firefox.zip`, apri `about:debugging#/runtime/this-firefox`, carica temporaneamente `manifest.json`; per installazione permanente standard serve firma Mozilla. Il blocco locale funziona anche senza server. Per PHP vedi [SERVER.md](SERVER.md). Il risparmio è inizialmente disattivato.

## GitHub Actions e test

Carica tutto il contenuto dello ZIP sorgente, inclusa `.github/`, nella radice di un repository GitHub. Actions → **Validate and package**. Il workflow esegue prima lo smoke test Chrome for Testing (regole native e fixture locale HTTPS con redirect reali, header di autenticazione, query miste, CSS/iframe, esclusioni, blocco e popup), poi PHP 8.4 con moduli, JavaScript, parità DNR/JS/PHP e test HTTP, e pubblica i tre ZIP con SHA256 nell'artifact `bandwidth-hero-next`. Lo smoke test è anche avviabile separatamente. La fixture usa un certificato effimero di test e un proxy simulato in loopback, non il tuo hosting; le deroghe TLS valgono solo nel processo browser di test, mai nel prodotto. Non richiede secret né pubblica automaticamente sugli store. Nessuna libreria di automazione aggiuntiva.

```bash
bash scripts/test.sh             # test disponibili nell'ambiente locale
bash scripts/test.sh --full      # obbliga GD e DOM
python3 tests/http.test.py
node tests/browser.test.mjs       # Node 22+, Chromium/Chrome for Testing, OpenSSL
python3 scripts/package.py
```

Il test reale del browser e i test GD/DOM/cURL completi non sono stati completati nell'ambiente di preparazione della 0.2.1; vedi [TEST-RESULTS.md](TEST-RESULTS.md). La release resta beta. GitHub Actions deve passare prima di considerare validata la pipeline. Non è stata pubblicata, firmata o distribuita sugli store.

## Sorgenti

`extension/` codice WebExtensions comune; `server/` PHP; `scripts/` packaging/test; `tests/` test senza librerie; `.github/workflows/` CI; `LICENSE` MIT originale.

### Copertura CDN e novità 0.2.1

La 0.2.1 ammette i flag pubblici `webp`, `avif`, `jpg`, `jpeg`, `png`, `gif` senza `=` anche con altri parametri consentiti; non ammette flag arbitrari né assegnazioni ai flag. Tre URL effettivi GEDI forniti dall’utente con `?webp` sono fixture di regressione, senza eccezioni per dominio. Aggiornare anche PHP (API 5). Il risparmio sulle foto reali va misurato: il formato WebP può essere già ottimizzato.

Percorsi CDN percent-encoded (spazio, due punti, slash e ottetti alti già ammessi) e query vuote in Estesa/Avanzata; URL sorgente preservato byte per byte. Il percorso `thimg/.../smart/https%3A//...` usato da CDN di quotidiani è ora ammissibile se rispetta le altre guardie. Aggiunti parametri pubblici tipizzati per CDN, senza whitelist speciale per La Stampa. Restano esclusi delimitatori ambigui, doppia codifica, percorsi sensibili riconoscibili e query arbitrarie. Non è possibile stabilire con certezza la natura pubblica di ogni URL: il proxy va usato su siti pubblici.

Nel popup, **Diagnostica e statistiche HTML → Domini della scheda e motivi** mostra fino a 8 domini con eventi e ragioni osservate. Registro temporaneo in memoria, limitato a 16 schede e 32 domini per scheda; si perde al riavvio del worker, alla navigazione o al reset. Nessuna cronologia persistente, URL completo o query memorizzati in questo registro. Non è un censimento esaustivo. Per La Stampa, prova Comprimi / Estesa, Ctrl+F5, poi aggiorna la diagnosi. Controlla in Rete le immagini dirette, il proxy, i codici HTTP e le CSP. La compatibilità sul sito reale non è ancora misurata.
