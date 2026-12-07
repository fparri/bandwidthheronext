<?php
declare(strict_types=1);
// Copia come config.php. Genera un token personale (64 caratteri hex).
$token = 'INSERISCI_TOKEN_CASUALE_DI_64_CARATTERI_ESADECIMALI';
return [
    'token' => $token,
    // Facoltativo: contatto pubblico per l'User-Agent, richiesto da alcuni servizi (Wikimedia).
    'user_agent_contact' => '',
    // Percorso assoluto privato, NON dentro la document root. Default: temp di sistema.
    'cache_dir' => sys_get_temp_dir() . '/hero-next-' . hash('sha256', __DIR__ . $token),
    'ttl' => 7 * 86400,
    'max_cache' => 250 * 1024 * 1024,
    'gc_interval' => 900,
    'max_input' => 5 * 1024 * 1024,
    'max_pixels' => 10000000,
    'requests_per_minute' => 180,
];
