<p align="center"><img src="extension/icons/icon128.png" width="96" height="96" alt="FeatherTrim"></p>

# FeatherTrim — Browse lighter.

Save mobile data and make browsing lighter. FeatherTrim is a free, open-source browser extension that compresses eligible public images through your own PHP server or blocks selected resources before downloading them.

**1.0.0 · Owner-reported acceptance · English interface · GPL-3.0-or-later**

The owner reported all ten RC acceptance checks complete on 2026-12-09. This numbered build preserves the tested RC functionality; formal stable status remains pending evidence of the separate native 0.8.2 migration and the detailed release-gate checks not individually recorded. See [test results](TEST-RESULTS.md).

## What you can do

- Compress images, convert them to grayscale or block them entirely.
- Choose a quality profile and pause data saving on individual sites.
- Block audio, video and web fonts; load blocked images on demand where supported.
- Read public articles in a lightweight, text-only HTML Lite view.
- See measured image savings without storing image files on your server.

## Get started

1. Download the versioned artifact (`feathertrim-<version>.zip`) from GitHub Actions, or the individual browser ZIP from the project's release. Extract the browser ZIP matching your browser (for example, `feathertrim-chromium-1.0.0.zip`).
2. **Chrome / Edge / Brave:** open the browser's Extensions page, enable Developer mode, select **Load unpacked**, and choose the extracted folder.
3. **Firefox 140+:** open `about:debugging#/runtime/this-firefox`, select **Load Temporary Add-on**, and choose `manifest.json`. A signed package is required for ordinary permanent installation. These ZIPs are unsigned builds.
4. Open FeatherTrim in the toolbar. For compression or HTML Lite, configure your personal HTTPS PHP server: follow the [server setup guide](SERVER.md), enter the endpoint and access token in **Settings**, choose **Check connection**, and save. API 12 is required.
5. Turn FeatherTrim **On** and reload a public website. Start with **Compress**, **Balanced** and **Extended**. Blocking works without a server.

## Choose how much to save

| Images | What happens |
|---|---|
| Originals | Images are left alone. |
| Compress | Eligible images are resized and compressed when this saves bytes. |
| Grayscale | Eligible images are compressed in grayscale. A separate local visual filter does not save data. |
| Block | Eligible image requests are replaced with a lightweight placeholder. Click to load where supported. |

**Profiles:** Light (more detail), Balanced (everyday use), Saver (smaller images, media blocking), Extreme (image, media and font blocking), and Custom (set quality and maximum image size in Settings). For screenshots, diagrams and small text, try Light or Originals if readability suffers.

**Coverage:** Extended is the recommended starting point. To use Public CDNs on Unsplash, explicitly authorize `images.unsplash.com` and `plus.unsplash.com` in Settings. Encoded padding in public query values is supported; original parameters are preserved. Standard is more restrictive. Public CDNs allows broader queries only for image hosts you explicitly authorize in Settings; use only public image services, never private or signed URLs. Other hosts retain Extended coverage.

## Understand your savings

The popup uses four image mode controls; change coverage in **Settings**. It shows saved image payload bytes, percentage, compressed images and observed blocked redirects. It is not a mobile billing meter: network overhead, unknown blocked bytes and HTML Lite traffic are not included in image savings. Some images may already be compressed or may not be eligible. Reset clears counters, not settings or the browser cache.

## If an image does not load

Compress and Grayscale attempt to recover the original image when a tracked request fails or is cancelled. Only the affected image candidate is retried; working images and ordinary unstarted lazy images are left alone. Some browsers or pages may still prevent recovery. If images are missing, select **Pause on this site** in the popup or add the domain to **Settings → Excluded domains**, then reload. Exclusions are manual; no automatic CSP bypass or prefilled compatibility blacklist is used. Site CSP, ORB and other browser security checks remain enforced. The excluded domain also matches its subdomains and resource-source requests; third-party frames can have a different initiator.

If the proxy returns three capacity-related errors (429, 503 or 509) within 30 seconds in one tab, FeatherTrim stops redirecting that tab's images to the proxy until navigation or a settings change. Existing requests can still finish. The popup reports the temporary pause; other tabs and optional media/font blocking are unaffected. Check your hosting limits if this recurs.

## No image storage on the server

Your server fetches and processes images on demand; FeatherTrim does not retain original or compressed images in a persistent server archive. The browser may reuse responses for up to one hour when the original server explicitly allows fresh reuse. Otherwise, each request that reaches PHP is processed again. No manual cache management is necessary. A tiny private counter protects your hosting from excessive requests (180 operations per minute by default). This is not a storage cache.

## Privacy and limitations

FeatherTrim sends eligible image URLs to your own server, without forwarding site cookies or authorization headers. The hosting provider may record URLs in access logs. There is no project telemetry. Short-lived request matching and recovery exceptions use image URLs in browser memory/session rules, never in the persistent statistics or anonymous report. Do not use compression or HTML Lite on confidential, authenticated or intranet sites. Prefer a list of public sites in Settings. Public URLs can still contain private information. FeatherTrim does not bypass site security policies or guarantee that every image can be processed. Images loaded through scripts, browser caches or service workers may not be intercepted. Compression consumes server CPU and upstream bandwidth.

## Updating

Version 1.0.0 uses API 12 and is based on 0.8.3, which was derived from 0.8.1, not 0.8.2. If your server already runs API 12, only the extension must be updated. If you installed 0.8.2, disable it before updating. Reload the new extension and verify that the browser has no residual FeatherTrim response-header rules; do not keep using 0.8.2 if migration fails. A clean reinstall is the conservative alternative (export preferences, then re-enter the token manually). Keep your private configuration and token. If your previous version has stored server images, turn FeatherTrim off and clear its server cache once **before** replacing the backend. Then follow the [server upgrade instructions](SERVER.md) to remove the obsolete files and update your private configuration. Keep your endpoint, access token, browser installation folder and browser settings. Reload the extension, use **Check connection**, confirm API 12 and turn data saving back on. If installing into a new browser profile, export and import your settings (the token and statistics are not included).

## Help and development

Use **Diagnostics** in the popup for observed network errors and exclusion reasons, **Export anonymous report** for aggregate numeric counters, including exclusion reasons and observed redirect outcomes (no sites, URLs, request IDs, token, or settings lists), and **Image test** in Settings to test one public image independently. An unobserved outcome is not proof of failure: the browser may omit events or the request may still be in progress. Reset statistics before a controlled test. Request correlation was introduced in 0.8.0; the new network-triggered fallback and temporary proxy pause counters start with 0.8.1. Owner acceptance is recorded; consult [test results](TEST-RESULTS.md) for the distinction between reported external checks, local verification and outstanding formal gate evidence.

[Server setup](SERVER.md) · [Changelog](CHANGELOG.md) · [Development and release protocol](MASTER_PROMPT.md) · [Release gate and local benchmark](docs/RELEASE_GATE.md) · [License](LICENSE) · [Attribution](NOTICE.md)
