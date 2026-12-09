<?php
declare(strict_types=1);
// Copy to config.php and generate a personal token (64 hex characters).
$token = 'REPLACE_WITH_64_RANDOM_HEX_CHARACTERS';
return [
    'token' => $token,
    // Optional public contact for the User-Agent (required by some origins).
    'user_agent_contact' => '',
    // Private directory for a single rate-limit counter, not image storage.
    'rate_dir' => sys_get_temp_dir() . '/feathertrim-rate-' . hash('sha256', __DIR__ . $token),
    'max_input' => 5 * 1024 * 1024,
    'max_pixels' => 10000000,
    'requests_per_minute' => 180,
];
