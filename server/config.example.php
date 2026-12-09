<?php
declare(strict_types=1);
// Copy to config.php and generate a personal token (64 hex characters).
$token = 'REPLACE_WITH_64_RANDOM_HEX_CHARACTERS';
return [
    'token' => $token,
    // Optional public contact for the User-Agent (required by some origins).
    'user_agent_contact' => '',
    // Use an absolute private directory OUTSIDE all web roots. Default: system temp.
    // Example: /home/your-account/feathertrim-cache (not public_html).
    'cache_dir' => sys_get_temp_dir() . '/feathertrim-' . hash('sha256', __DIR__ . $token),
    'ttl' => 7 * 86400,
    'max_cache' => 250 * 1024 * 1024,
    'gc_interval' => 900,
    'max_input' => 5 * 1024 * 1024,
    'max_pixels' => 10000000,
    'requests_per_minute' => 180,
];
