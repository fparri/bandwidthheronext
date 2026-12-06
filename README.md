# Bandwidth Hero Next

**Personal Data Saver** — riscrittura essenziale, ispirata a Bandwidth Hero 2.1.4 (MIT, copyright Anatoliy Yastreb). Versione 0.1.0 beta tecnica. PHP 8.4+, Manifest V3, HTML/CSS/JavaScript nativi. Nessuna libreria applicativa, database, bundler, npm o Composer. Python e Node servono soltanto a packaging/test, non all'installazione. Icona originale e licenza conservate.

## Cosa fa

- Modalità Originali, Comprimi, Scala di grigi, Blocca; WebP solo se più piccolo, ridimensionamento proporzionale, profili e parametri personalizzati. GIF, APNG, WebP animato, AVIF conservati; SVG/ICO e URL con query esclusi dalla compressione automatica. Scala di grigi solo se il risultato è più piccolo.
- Blocco prima del download tramite DNR, segnaposto SVG locali, mantiene width/height o CSS definiti, fallback intrinseco 300×150; spazio riducibile, ripristino con clic o per tutte le immagini HTML della pagina principale (non sfondi CSS). Caricamento originale su errore per elementi img intercettabili; nessuna modifica alle CSP. Responsive srcset/picture vengono fissati al candidato corrente durante il ripristino.
- Blocco opzionale di richieste audio/video e font web. Non garantisce blocco di stream veicolati da fetch/XHR/Media Source, data/blob o immagini create da service worker. Nessuna manipolazione di JS/CSS altrui.
- Contatori locali persistenti e reset. Risparmio misurato come differenza tra payload immagine originario ricevuto dal proxy e payload restituito, **non** fatturazione della rete: overhead HTTP/TLS, compressione HTTP originaria, cache browser e cache del sito non sono attribuibili con esattezza. Le immagini bloccate sono contate se l'evento di redirect è osservabile (non stimiamo byte ignoti). HTML Lite conta separatamente byte di origine decodificati e JSON prima di gzip. Nessuna stima inventata; richieste da cache browser escluse quando rilevate. Un reset non annulla richieste in corso.
- HTML Lite su richiesta: scarica pagina pubblica dal server e restituisce testo selezionato in JSON con gzip quando disponibile. Nessun script, immagine, cookie, form o navigazione interattiva; non è compressione trasparente di pagine HTML. Gzip/Brotli/Zstd delle pagine originali restano gestiti dal browser e dal sito.
- Cache server (TTL 7 giorni, 250 MiB, GC 15 min di attività, svuotamento manuale), diagnostica, HTTPS e token. Elenco siti esclusi/consentiti; backup JSON senza token. UI italiana, light/dark automatica, font di sistema, controlli nativi con focus visibile. Non è stata certificata WCAG.

## Installa direttamente

1. Chrome/Edge/Brave/Opera/Vivaldi: estrai `bandwidth-hero-chromium.zip` in una cartella. Apri `chrome://extensions` (o equivalente), abilita Modalità sviluppatore, seleziona Carica estensione non pacchettizzata e scegli la cartella che contiene `manifest.json`. Verifica che il browser/policy consenta installazioni locali. Per gli altri browser Chromium la compatibilità va verificata.
2. Firefox: estrai `bandwidth-hero-firefox.zip`, apri `about:debugging#/runtime/this-firefox`, Carica componente aggiuntivo temporaneo e scegli manifest.json. La modalità temporanea termina al riavvio; l'installazione permanente sulla versione standard richiede firma Mozilla. Verifica e concedi permessi host. Il manifest richiede Firefox 140+; i dati web vengono trasferiti al server personale se si abilita la compressione.
3. Il risparmio parte disattivato. Per bloccare immagini/font/media non serve PHP. Per la compressione e HTML Lite segui [SERVER.md](SERVER.md), configura l'endpoint, verifica connessione e salva. Ricarica le pagine dopo modifiche di impostazione. Il token è locale e non incluso nell'export.

## GitHub Actions

Estrai lo ZIP sorgente, carica **tutto il contenuto**, inclusa `.github/`, nella radice di un repository GitHub (il caricamento tramite Git è consigliato per i file nascosti). Poi Actions → **Validate and package** → Run workflow (oppure push). Il workflow verifica JS/PHP, test unitari, HTTP locale e moduli PHP completi; genera i tre ZIP e SHA256SUMS.txt nell'artifact `bandwidth-hero-next`. Non pubblica sugli store né crea automaticamente release; non richiede secret. Le azioni di CI sono le sole dipendenze operative di build; nessuna nel runtime. Il setup PHP è una action di terze parti consolidata. Il workflow usa tag major, per un repository ad alto rischio fissali a SHA verificati.

```bash
# Dalla radice del progetto, per build locale (stdlib Python)
python3 scripts/package.py
# Test locali; --full rende obbligatori GD, DOM, cURL ed EXIF
bash scripts/test.sh --full
python3 tests/http.test.py
# Smoke test opzionale con Chromium non soggetto a policy di blocco delle estensioni,
# Node 22+, CHROMIUM=/percorso/binario se necessario:
node tests/browser.test.mjs
```

## Limiti tecnici importanti

- Il modello comune DNR è preferito a due motori di intercettazione. Chrome MV3 non consente a estensioni ordinarie di riscrivere il body HTTP; il proxy usa redirect prima del download su un sottoinsieme conservativo (HTTPS, URL con suffisso raster e senza query). Molte CDN usano URL dinamici: passano originali. CSP, CORS, URL protetti, cookie, hotlink, lazy loading, iframe, cache/service worker e siti con protezioni possono ridurre copertura o rendere necessario disattivare il proxy. Non si può garantire fallback per CSS background o risorse non DOM. Il segnaposto non conosce le proporzioni intrinseche di immagini non scaricate; può alterare il layout quando HTML/CSS non riservano le dimensioni. Il ripristino delle immagini passa per regole di sessione limitate al tab e viene cancellato a una nuova navigazione.
- Anche URL senza query possono contenere dati sensibili. Configura una lista consentita di pagine pubbliche, escludi webmail, home banking, servizi privati e intranet. Non tutti gli host interni sono riconoscibili a priori; il server verifica DNS/IP e pinning. Il token è inserito dal browser in header solo per richieste immagini verso il tuo endpoint configurato; una pagina ammessa potrebbe provocare richieste a tale endpoint: limiti server obbligatori, non condividere token, usare host dedicato e TLS. Nessuna telemetria del progetto; il tuo hosting può registrare URL. Permessi ampi (richieste HTTP(S), webRequest, storage, tabs) necessari per il funzionamento. Non richiedere o caricare immagini autenticate dal proxy.
- Non tutte le immagini vengono compresse; AVIF e animazioni non vengono appiattiti. PHP GD può perdere metadati/profili colore. EXIF orientation JPEG trattata quando disponibile. Hosting condiviso può limitare CPU, quota, traffico e DNS. Server usa banda per recuperare gli originali; risparmio riguarda il client.
- Beta tecnica: test unitari e HTTP locale eseguibili; compatibilità effettiva dei singoli browser, contatori evento DNR, redirect via hosting reale, fallback e layout sui siti vanno verificati prima di distribuzione. Nessuna firma, pubblicazione store, deploy o esecuzione remota del workflow effettuata con questo pacchetto.

## Struttura

`extension/` codice comune; `server/` PHP; `scripts/` packaging e test; `tests/` test senza librerie; `.github/workflows/build.yml` CI; `SERVER.md` guida installazione. `LICENSE` MIT originale.
