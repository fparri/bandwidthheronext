# Verifiche svolte — 0.1.1

- Corretto il flag non supportato `LIBXML_NOWARNING` in `Dom\HTMLDocument::createFromString()` (errore ValueError riportato da GitHub Actions su 0.1.0). Rimane `LIBXML_NOERROR`.
- Aggiunto un test HTML5 con chiusura implicita dei paragrafi. Il test HTML Lite originale e `--full` restano obbligatori in CI.
- Rieseguiti localmente: sintassi PHP/JS, JS core, sicurezza/cache PHP, test HTTP locali: PASS. GD/DOM: SKIP (moduli assenti); cURL non disponibile. Nessun test completo DOM effettuato localmente.
- Il log GitHub fornito dall'utente per 0.1.0 conferma GD: OK e JS core: OK; il test DOM si interrompeva con il flag non valido. La CI 0.1.1 deve ancora essere eseguita.

## Verifiche e limiti della versione precedente


Ambiente locale: PHP 8.4.24, Node 22.16.0, Chromium 144.0.7559.96.

- PASS: sintassi di tutti i JS e PHP; unit test JS (normalizzazione, regole, regex, dominio, profili); test PHP IP/URL, rate limit, cache (scrittura, lettura, TTL, quota, purge); test HTTP locale (401, 405, check, purge, rifiuto URL non valida); integrità e checksum ZIP.
- SKIP: GD WebP, DOM HTMLDocument e download cURL reali: moduli assenti nella PHP CLI locale. GitHub Actions configura moduli e usa `--full` per rendere obbligatori i test GD e DOM e la presenza di cURL/EXIF. Il fetch da siti pubblici non è coperto da test automatico end-to-end.
- BLOCKED: smoke test Chromium: il log riporta `Loading of unpacked extensions is disabled by the administrator`. Non è stata verificata la validità delle regole in un browser reale, il ripristino o il contatore dei redirect. Il test è incluso e può essere lanciato su Chromium non soggetto a tale policy. Firefox e gli altri browser non sono stati testati.
- NON ESEGUITI: workflow su GitHub, hosting reale, firma/store, audit sicurezza indipendente o WCAG. Usare come beta tecnica e provare su pochi domini pubblici prima di estendere l'uso.
