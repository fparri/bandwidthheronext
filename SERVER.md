# FeatherTrim — self-hosted PHP server

API 12 · PHP 8.4+ · Version 1.0.0 (owner-reported acceptance; formal gate pending). Use only a personal, authenticated HTTPS endpoint. Requires GD with WebP, cURL, DOM HTMLDocument, EXIF (recommended) and HTTPS; AVIF decoding is optional. Recommended memory limit: 128 MiB. No database, Composer, Node server, VPS or cron. The host must allow outbound DNS and HTTP(S) and a private writable directory for a small rate-limit counter.

## Install or update

1. Extract the PHP ZIP and upload all files, including `.htaccess`, to a directory such as `public_html/feathertrim/`. Make sure PHP files execute rather than being served as source. Apache 2.4 needs AllowOverride enabled; the supplied rules deny direct access to every file except `index.php`. Configure equivalent restrictions on Nginx or other servers. Never publish configuration backups.
2. For a new installation copy `config.example.php` to `config.php`, generate a 64-character hexadecimal token locally with `php -r "echo bin2hex(random_bytes(32)), PHP_EOL;"` or `openssl rand -hex 32`, and set `$token`. Keep this file and token private. For upgrades see below.
3. The default private rate-limit directory is automatically created under `sys_get_temp_dir()` as `feathertrim-rate-<hash>`. If required by your hosting, set `rate_dir` to a dedicated absolute path outside **all** web document roots (e.g. `/home/myaccount/feathertrim-rate`). This is an example, not your actual account path. The directory must be writable and owned by the PHP user where ownership can be checked; 0700 directory and 0600 state-file permissions are enforced. Do not select an account home or a shared folder: use a dedicated directory. Respect `open_basedir`; never set permissions to 0777.
4. In the extension enter `https://your-domain.example/feathertrim/index.php` and the token, select **Check connection**, confirm API 12 and **Ready**, then **Save settings**. Enable data saving and reload a public page.

Optional: set `user_agent_contact` to a public contact URL or email, up to 180 printable ASCII characters without parentheses. Some origins (including Wikimedia) require descriptive contact information for automated clients. The server User-Agent is `FeatherTrim/0.8.3` with optional contact. See https://foundation.wikimedia.org/wiki/Policy:Wikimedia_Foundation_User-Agent_Policy/en . This is not a way to bypass origin restrictions.

## Upgrade from API 9 or earlier

- Turn the extension off and clear the old server image cache using the old settings page and backend, before replacing PHP files. If the cache was already empty, no image files need removing.
- Upload the API 12 backend. Preserve your private token and non-cache settings; use the new `config.example.php` as a reference. Remove the obsolete `cache_dir`, `ttl`, `max_cache`, `gc_interval` settings and the old `cache.php` file manually; simply extracting a ZIP does not delete obsolete files. Never overwrite `config.php` with a placeholder token. The new implementation has no migration or cleanup code for the old image archive.
- If you want to delete the old private cache directory, do so manually only after ensuring the old backend is no longer active and verifying that it is the dedicated old directory. If the temporary path is inaccessible, ask your hosting provider. It may be cleaned automatically but this is not guaranteed. Do not delete the whole system temporary directory or the new rate-limit directory. The old browser cache expires according to the browser's own policy; clearing it is optional.
- Update the existing browser installation in its original folder. The browser IDs, settings, statistics and access-token header are unchanged. Check API 12 in Settings. The old API's image-cache operations are not supported.

## Runtime configuration

| Setting | Default | Meaning |
|---|---:|---|
| `rate_dir` | private system temp directory | One counter file, `.rate` |
| `max_input` | 5242880 bytes | 5 MiB input |
| `max_pixels` | 10000000 | Pixel limit |
| `requests_per_minute` | 180 | Image/HTML operations per fixed minute, per instance |

The rate limiter uses PHP `flock()` on the private `.rate` file, which contains only the current minute and count (no image URLs, image data, IP addresses or tokens). Checks do not consume the budget. Requests that reach PHP and pass initial validation consume one operation; redirects may generate up to three upstream HTTP requests per operation. This is a fixed-window operation budget, not a simultaneous-request limit or a distributed quota. If the state is inaccessible or invalid, requests fail closed with HTTP 503; reaching the budget yields 429. Filesystem locks must work for the PHP workers on your host. See https://www.php.net/manual/en/function.flock.php . If the counter is corrupt, stop requests and remove only the dedicated `.rate` file before restarting; never remove a live lock file.

## Image storage and browser caching

There is no persistent PHP image cache, database, cache eviction task, quota, purge operation or server cache dashboard. Image processing occurs on demand, in memory; JPEG EXIF parsing may use a short-lived PHP temporary file that is closed immediately. The host may independently keep access logs or use its own infrastructure, which is outside FeatherTrim's control.

The server defaults to `Cache-Control: no-store`. When the final, non-redirected origin response explicitly supplies fresh `max-age` or `Expires`, the server may send `Cache-Control: private, max-age=N, must-revalidate` and `Vary: X-FeatherTrim-Token`, with N capped at 3600 seconds and reduced by the origin's age, elapsed fetch/processing time and expiry. `private`, `no-cache`, `no-store`, `Set-Cookie`, unknown `Vary`, missing/invalid freshness and redirects cause conservative `no-store`. `no-transform` is honored by returning the original supported raster unchanged. This policy does not promise a browser cache hit; browser partitioning, request context and browser policy determine reuse. The image test bypasses browser cache deliberately, so repeating it sends another operation to PHP. Read https://www.rfc-editor.org/rfc/rfc9111.html (§4.2, §5.2).

## API and security

All calls require `X-FeatherTrim-Token`, never a token in the URL. `GET ?op=check` returns PHP/module support, API 12, `rateLimiter`, `rateError` and limits. `GET ?op=html&url=<encoded-public-URL>` returns selected text in JSON, optionally gzip. `GET ?op=image&q=65&side=1920&gray=0&scope=extended&src=https://cdn.example.org/path/image?width=800&q=80` uses an opaque source tail; `scope` must be `standard`, `extended` or `public`.

Image responses expose `X-FeatherTrim-Original`, `X-FeatherTrim-Result` and `X-FeatherTrim-Reason`. Errors expose `X-FeatherTrim-Error` and JSON; Chromium ORB may block JSON in image context. Authentication, SSRF validation, global IP checks, DNS pinning, verified TLS, maximum two validated redirects and input limits remain in force. `public` is an explicit client-side opt-in on public CDN hosts, not a server ACL; the authenticated caller chooses scope. On a cross-host redirect public scope becomes extended. URL filters are heuristic, not a guarantee of public content. No site cookies, authorization or referrer forwarded. Provider access logs may contain source URLs; manage their retention. PHP validates raster data before decoding; animations, unsupported formats, oversized images, no-transform and no-gain results can be left unchanged. Server CPU and upstream bandwidth are not part of client savings.

## Troubleshooting

| Status | Meaning |
|---|---|
| 401 | Wrong token |
| 400 | Rejected URL, malformed request or unknown operation |
| 405 | Unsupported HTTP method |
| 413 | Input exceeds the configured limit |
| 415 | Unsupported resource type |
| 429 | Rate limit reached |
| 502 | Origin refused or failed |
| 503 | Configuration, rate limiter or required PHP module unavailable |

Check the endpoint and token, PHP version, required modules and private rate-directory permissions. Test one public image with **Image test** in Settings. A successful direct test does not prove browser interception. If compression remains unreliable, collect the popup's domain and reason counts without publishing confidential URLs or tokens. Repeated compression increases server CPU and upstream traffic; measure 429 errors and host resource usage before considering higher limits.

### 1.0.0
API 12 unchanged. Compared with 0.9.9, only the product User-Agent version changes in the PHP runtime. The owner reports successful PHP compression and API 12 operation on the RC. No server update is required for an existing API 12 deployment. See TEST-RESULTS.md in the source archive for the evidence limits.

### 0.9.9 — 1.0 RC1
API 12 unchanged. Backend runtime changes only the product User-Agent version. Updating the backend is optional if API 12 is already deployed. Keep private `config.php`, token and rate state. Full native PHP and hosted validation are still required; an optional real-transport CLI test is available in the source archive (`php tests/live-upstream.test.php <public HTTPS image URL without query>`). It requires PHP 8.4+, cURL, GD with WebP and DOM. It does not expose URLs or tokens in its numeric result.

### 0.8.3
API 12 unchanged. Backend identical to 0.8.1 except the User-Agent version string. No server update is required if API 12 is already deployed. Keep the private config and token. No image cache, limit or security policy change.

### 0.8.1
API 12 is unchanged; the 0.8.0 backend is compatible. The optional PHP update changes only the product version in the User-Agent. Recovery and the per-tab capacity pause are implemented in the browser, not the server. After three paired capacity responses (429/503/509) in 30 seconds the affected tab uses originals until navigation or settings change. In-flight requests may still finish. The server rate limiter, authentication, URL grammar, upstream limits and no-image-storage policy are unchanged. Do not infer the origin of a 509 without hosting logs.

### 0.8.0
API 12 requires both updated components. The request fields are unchanged. Path escapes for apostrophe, comma and exclamation mark are accepted alongside the previously allowed space, slash, colon, parentheses and high octets; ambiguous/double-encoded delimiters and the existing query policy remain restricted. Raw URL escapes are retained. The cURL header collector enforces a 64 KiB aggregate budget per origin hop, retains only relevant metadata, ignores trailers for cache/redirect policy, and rejects duplicate Location or Content-Type fields. An invalid/oversized header response becomes HTTP 502 (`upstream-headers`). The native transport test remains a release gate.

Use a canonical HTTPS endpoint that does not redirect. Server/API access logs and upstream provider limits are outside the application's control. A page that knows the exact proxy URL may cause the browser to request it as an image, so the token and local URL filtering do not constitute an origin ACL; use the existing site allowlist for a tighter boundary and retain the rate limiter. No shared image store is present. If a 509 occurs, inspect the hosting provider's traffic/resource quota and response logs; 509 alone does not identify its source. Distinguish an observed proxy 509 from `upstream-http-509` (PHP returns 502). Do not increase limits before measurement.

### 0.7.2
API 11 required the matching extension and PHP backend. The wire fields are unchanged, but both validators now accept encoded parentheses in paths and bounded terminal encoded equals in Public CDN values. Keep the existing private config.php, token and rate state. See [the release gate](docs/RELEASE_GATE.md).
