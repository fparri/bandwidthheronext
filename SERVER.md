# Installazione del motore PHP — Bandwidth Hero Next

Versione 0.1.0, beta tecnica. Hosting condiviso Linux/Apache o equivalente, PHP 8.4 o 8.5, HTTPS valido, GD con WebP, cURL, DOM (HTMLDocument), EXIF e zlib. Consigliati almeno 128 MiB di memory_limit e connessioni DNS/HTTP(S) in uscita. Non occorrono database, Node, Composer, Docker, accesso SSH o cron. Per JPEG EXIF è raccomandata e senza di essa i JPEG non sono ricompressi. Non tutti i piani condivisi consentono richieste esterne.

1. Estrai `bandwidth-hero-php.zip`. Carica i file (incluso `.htaccess`) via FTP/SFTP in una cartella come `public_html/hero/`.
2. Copia `config.example.php` in `config.php`. Genera un token casuale di 32 byte (64 caratteri esadecimali) con un generatore crittografico locale, ad esempio in terminale `php -r "echo bin2hex(random_bytes(32)), PHP_EOL;"` oppure `openssl rand -hex 32`. Se non hai PHP locale, usa un generatore sicuro del tuo gestore password. Non pubblicare il token.
3. Inserisci il token nella variabile `$token`. La cache predefinita si trova nella directory temporanea di sistema, con percorso derivato dal token; se il provider limita o ripulisce la temp directory, imposta `cache_dir` a un percorso assoluto privato, esterno alla document root, scrivibile dall'utente PHP (permessi 0700). Non utilizzare una cartella pubblica. Il controllo impedisce che la cache sia dentro la document root rilevata.
4. Nell'estensione, Impostazioni: `https://tuodominio.it/hero/index.php`, token, Verifica connessione, Salva. Attiva il risparmio dal popup. Consigliato: limita a una lista di siti pubblici. La funzione blocco non necessita di server.
5. Non lasciare accessibili backup, copie di config o file sorgenti non interpretati dal server. `.htaccess` protegge i file interni su Apache 2.4 se AllowOverride è abilitato. Su Nginx configura un deny per `config*.php`, `lib.php`, `cache.php` e file di backup, e assicurati che PHP venga sempre interpretato.

## Cache

- TTL 7 giorni dalla creazione; il file scaduto non è mai servito. La pulizia periodica avviene sulla prossima richiesta immagine, al massimo ogni 15 minuti di attività (non è una scadenza garantita a server inattivo).
- Quota 250 MiB (262.144.000 byte); controllo e rimozione dei più vecchi a ogni scrittura, oltre alla pulizia periodica. Non è LRU. Piccolo overhead di lock/temp fuori quota. Risposte private, no-store, no-cache, con Vary o Set-Cookie non vengono memorizzate su disco.
- Cache browser privata: massimo un'ora per immagini cacheabili; reset statistiche indipendente, svuotamento manuale da Impostazioni. Lo svuotamento server non svuota la cache browser. La temp di sistema può essere eliminata dal provider. Cambiando token cambia il percorso predefinito: rimuovi manualmente l'eventuale vecchia directory.
- Regolabili in config.php: `ttl`, `max_cache`, `gc_interval`, `max_input`, `max_pixels`, `requests_per_minute`. Impostazioni di base: 5 MiB input, 10 MP, 180 richieste/minuto per istanza. PHP dispone di ulteriori limiti di memoria, timeout e processi. Non usare come proxy pubblico.

## API (personale, HTTPS)

Tutte le chiamate richiedono l'header `X-Hero-Token`. Non inserire il token nell'URL. `GET ?op=check`: diagnostica; `POST ?op=purge`: cancella i file cache; `GET ?op=html&url=<URL codificata>`: JSON testuale; `GET ?op=image&q=65&side=1920&gray=0&src=https://cdn.example.org/path/image.png`: l'URL sorgente è l'ultimo campo e resta raw, senza query/frammento. Il proxy immagini accetta solo URL HTTPS con estensione riconosciuta. Non inoltra cookie, Authorization o referer. I redirect assoluti e relativi alla radice vengono verificati singolarmente (massimo 2). IP DNS globali verificati e fissati con CURLOPT_RESOLVE; TLS verificato; proxy ambientali disabilitati. Non è un audit di sicurezza indipendente: limitare accesso, budget e domini. Gli URL richiesti possono comparire nei log di accesso del tuo provider: gestiscili secondo le tue esigenze di privacy.

## Diagnostica

401: token errato; 400: URL non ammessa; 413: dimensioni eccessive; 415: tipo non ammesso; 429: troppe richieste; 502: origine non raggiungibile; 503: configurazione/cache/estensioni mancanti. Se l'hosting non supporta GD WebP o blocca cURL/DNS, la compressione non funziona; blocco locale e navigazione originale restano disponibili. Configurare sempre HTTPS prima di attivare il proxy.
