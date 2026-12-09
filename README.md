<p align="center"><img src="extension/icons/icon128.png" width="96" height="96" alt="FeatherTrim"></p>

# FeatherTrim — Browse lighter.

Save mobile data and make browsing lighter. FeatherTrim is a free, open-source browser extension that compresses eligible public images through your own PHP server or blocks selected resources before downloading them.

**Version 0.5.2 · Beta · English interface · GPL-3.0-or-later**

## What you can do

- Compress images, convert them to grayscale or block them entirely.
- Choose a quality profile and pause data saving on individual sites.
- Block audio, video and web fonts; load blocked images on demand where supported.
- Read public articles in a lightweight, text-only HTML Lite view.
- See measured image savings and manage your private server cache.

## Get started

1. Download the versioned artifact (`feathertrim-<version>.zip`) from GitHub Actions, or the individual browser ZIP from the project's release. Extract the browser ZIP matching your browser (for example, `feathertrim-chromium-0.5.2.zip`).
2. **Chrome / Edge / Brave:** open the browser's Extensions page, enable Developer mode, select **Load unpacked**, and choose the extracted folder.
3. **Firefox 140+:** open `about:debugging#/runtime/this-firefox`, select **Load Temporary Add-on**, and choose `manifest.json`. A signed package is required for ordinary permanent installation. These ZIPs are unsigned beta builds.
4. Open FeatherTrim in the toolbar. For compression or HTML Lite, configure your personal HTTPS PHP server: follow the [server setup guide](SERVER.md), enter the endpoint and access token in **Settings**, choose **Check connection**, and save. API 9 is required.
5. Turn FeatherTrim **On** and reload a public website. Start with **Compress**, **Balanced** and **Extended**. Blocking works without a server.

## Choose how much to save

| Images | What happens |
|---|---|
| Originals | Images are left alone. |
| Compress | Eligible images are resized and compressed when this saves bytes. |
| Grayscale | Eligible images are compressed in grayscale. A separate local visual filter does not save data. |
| Block | Eligible image requests are replaced with a lightweight placeholder. Click to load where supported. |

**Profiles:** Light (more detail), Balanced (everyday use), Saver (smaller images, media blocking), Extreme (image, media and font blocking), and Custom (set quality and maximum image size in Settings). For screenshots, diagrams and small text, try Light or Originals if readability suffers.

**Coverage:** Extended is the recommended starting point. Standard is more restrictive. Public CDNs allows broader queries only for image hosts you explicitly authorize in Settings; use only public image services, never private or signed URLs. Other hosts retain Extended coverage.

## Understand your savings

The popup shows saved image payload bytes, percentage, compressed images and observed blocked redirects. It is not a mobile billing meter: network overhead, unknown blocked bytes and HTML Lite traffic are not included in image savings. Some images may already be compressed or may not be eligible. Reset clears counters, not settings or cache.

## Server cache

In **Settings → Check connection → Server cache**, see the actual storage location, file count, expired files, disk usage and capacity. Expand **Storage location** for the path. **Clear cache** removes cached image files on the saved server. It does not clear your browser cache or statistics. By default, the server stores cache files in a private system temporary directory (7 days, 250 MiB); your host can remove temporary files. Configure a private persistent directory in `config.php` if you want to locate it via your hosting file manager. See [server setup](SERVER.md).

## Privacy and limitations

FeatherTrim sends eligible image URLs to your own server, without forwarding site cookies or authorization headers. The hosting provider may record URLs in access logs. There is no project telemetry. Do not use compression or HTML Lite on confidential, authenticated or intranet sites. Prefer a list of public sites in Settings. Public URLs can still contain private information. FeatherTrim does not bypass site security policies or guarantee that every image can be processed. Images loaded through scripts, browser caches or service workers may not be intercepted. Compression consumes server CPU and upstream bandwidth.

## Updating

Version 0.5.2 fixes a temporary Chromium profile cleanup race in automated testing; the application is unchanged apart from version labels. Existing API 9 installations can keep their settings and server. When upgrading from API 8 or older, use the matching API 9 PHP package. Export your settings before changing installations; the export does not include your token or statistics. When upgrading from API 8, update the server, keep your private `config.php` and token, then install the new extension. Firefox changed add-on ID in 0.5.0: if upgrading from an earlier version, disable or remove that installation and import settings manually. Re-enter the token, check the connection, and save. If you also change the server cache directory, the old files are not moved automatically.

## Help and development

Use **Diagnostics** in the popup for observed network errors and exclusion reasons, and **Image test** in Settings to test one public image independently. This is beta software; consult [test results](TEST-RESULTS.md) for what has actually been validated.

[Server setup](SERVER.md) · [Changelog](CHANGELOG.md) · [Development and release protocol](MASTER_PROMPT.md) · [License](LICENSE) · [Attribution](NOTICE.md)
