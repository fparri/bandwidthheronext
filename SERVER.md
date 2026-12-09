# FeatherTrim — self-hosted PHP server

API 9 · PHP 8.4+ · Beta. Use only a personal, authenticated endpoint. The server requires GD with WebP, cURL, DOM HTMLDocument, EXIF (recommended) and HTTPS; AVIF decoding is optional. Recommended memory limit: 128 MiB. No database, Composer, Node server, VPS or cron is required. Your hosting must allow outbound DNS and HTTP(S), and private filesystem writes.

## Install or update

1. Extract the PHP ZIP and upload the files including `.htaccess` to a directory such as `public_html/feathertrim/`. Make sure PHP files are executed, not served as source. Never publish backups of configuration files. Apache 2.4 needs AllowOverride enabled for the supplied restrictions; on Nginx configure equivalent denial for configuration, library, cache and backup files.
2. Copy `config.example.php` to `config.php` for a new installation. Generate a 64-character hexadecimal token locally with `php -r "echo bin2hex(random_bytes(32)), PHP_EOL;"` or `openssl rand -hex 32`. Insert it in `$token`. For an update, keep your existing private config and token; use the matching API 9 extension. No authentication aliases are provided.
3. Set `cache_dir` to a private absolute directory outside **all** web document roots. The directory must be writable by PHP and owned by the PHP user where ownership can be checked. Mode 0700 is enforced. PHP can create the directory; the default is `sys_get_temp_dir() . '/feathertrim-' . hash('sha256', __DIR__ . $token)`.
4. In the extension, enter `https://your-domain.example/feathertrim/index.php` and the token, then **Check connection → Save settings**. The connection must report API 9 and required modules. Enable data saving and reload a public page.

Optional: set `user_agent_contact` to a public contact URL or email, up to 180 printable ASCII characters without parentheses. Some origins (including Wikimedia) require descriptive contact information for automated clients. The server's User-Agent is `FeatherTrim/0.5.1` with the optional contact. See https://foundation.wikimedia.org/wiki/Policy:Wikimedia_Foundation_User-Agent_Policy/en . This is not a way to bypass origin restrictions.

## Where is the cache?

The default directory is created in the PHP temporary directory, often `/tmp` on Linux. It may be invisible in FTP or the hosting file manager, and a provider can clean it. The exact resolved path is reported after authenticated **Check connection**, under **Server cache → Storage location**. For persistent, visible storage, use an absolute private path. For example, if your account home is `/home/myaccount` and document root is `/home/myaccount/public_html`, edit `config.php`:

```php
'cache_dir' => '/home/myaccount/feathertrim-cache',
```

This path is an example, not your actual account path. Ensure it is outside every public web root, permitted by hosting restrictions such as `open_basedir`, and writable by PHP. Do not place it inside `public_html`, even if access is denied by `.htaccess`. Do not loosen permissions to 0777. The server rejects a detected public or unsafe directory. Keep config and token private.

If changing `cache_dir`, clear the old server cache using its current configuration first (or remove the old private cache files through your hosting manager), then change the path. No automatic migration or cleanup of a different directory is attempted. If you keep your config unchanged, the existing cache format v3 remains usable.

| Setting | Default | Meaning |
|---|---:|---|
| `ttl` | 604800 seconds | 7 days from creation |
| `max_cache` | 262144000 bytes | 250 MiB, oldest-first eviction |
| `gc_interval` | 900 seconds | Periodic cleanup on image requests; quota enforced on writes |
| `max_input` | 5242880 bytes | 5 MiB input |
| `max_pixels` | 10000000 | Pixel limit |
| `requests_per_minute` | 180 | Upstream request limit per instance |

Cache entries are hashed `.bin` files with JSON metadata followed by image bytes. Expired entries are never served; they may remain on disk until cleanup during activity. File counts and disk bytes include expired entries and metadata, not auxiliary lock/rate/temp files. Cacheable responses can also be stored privately by the browser for up to one hour. Clear cache removes server entries, not browser cache or statistics. Private/no-store/no-cache, Set-Cookie and unsupported Vary responses are not stored. Cache hits do not consume upstream rate budget. Do not make the server a public proxy.

## API and security

All calls require `X-FeatherTrim-Token`, never a token in the URL. `GET ?op=check` returns PHP/module support, API 9, limits and `cacheInfo` (resolved `path`, `files`, `bytes`, `expiredFiles`; null if unavailable). Cache inspection is on demand, after authentication. `POST ?op=purge` removes cached entries. `GET ?op=html&url=<encoded-public-URL>` returns selected text in JSON, optionally gzip. `GET ?op=image&q=65&side=1920&gray=0&scope=extended&src=https://cdn.example.org/path/image?width=800&q=80` uses an opaque source tail; `scope` is required and must be `standard`, `extended` or `public`.

The image response exposes `X-FeatherTrim-Original`, `X-FeatherTrim-Result`, `X-FeatherTrim-Reason` and `X-FeatherTrim-Cache`. Errors expose `X-FeatherTrim-Error` and JSON. Chromium ORB may block a JSON image error before all metadata becomes observable. No browser security protection is disabled. Authentication, SSRF validation, global IP checks, DNS pinning, verified TLS, maximum two validated redirects and input limits remain in force. `public` is an explicit client-side opt-in on public CDN hosts, not a server ACL; the authenticated caller chooses scope. On a cross-host redirect public scope becomes extended. URL filters are heuristic, not a guarantee of public content. No site cookies, authorization or referrer forwarded. Provider access logs may contain source URLs; manage their retention. PHP validates raster data before decoding; animations, unsupported formats, oversized images and no-gain results can be left unchanged. Server CPU and upstream bandwidth are not part of client savings.

## Troubleshooting

| Status | Meaning |
|---|---|
| 401 | Wrong token or mismatched API package |
| 400 | Rejected URL or malformed request |
| 413 | Input exceeds the configured limit |
| 415 | Unsupported resource type |
| 429 | Rate limit reached |
| 502 | Origin refused or failed |
| 503 | Configuration, cache or required PHP module unavailable |

Check the endpoint and token, PHP version, required modules and private cache permissions. Test one public image with **Image test** in Settings. A successful direct test does not prove browser interception. If compression remains unreliable, collect the popup's domain and reason counts without publishing confidential URLs or tokens.
