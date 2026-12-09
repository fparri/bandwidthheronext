#!/usr/bin/env python3
"""Compare local DevTools HAR captures. Never emit URLs, headers, bodies or filenames."""
import argparse
import json
from pathlib import Path


def summarize(har):
    entries = har['log']['entries']
    if not isinstance(entries, list):
        raise ValueError('Invalid HAR entries')
    result = {}
    for group in ('all', 'images'):
        counts = dict(requests=0, known_transfer_requests=0, unknown_transfer_requests=0,
                      reported_transfer_bytes=0, http_errors=0, no_http_status=0)
        for entry in entries:
            response = entry.get('response', {})
            # Chromium resource type captures image requests even on JSON errors.
            if group == 'images' and entry.get('_resourceType') != 'image' and not str(response.get('content', {}).get('mimeType', '')).lower().startswith('image/'):
                continue
            counts['requests'] += 1
            status = response.get('status')
            if type(status) is int and status >= 400:
                counts['http_errors'] += 1
            if not status or status < 0:
                counts['no_http_status'] += 1
            # Do NOT substitute decompressed bodySize or guessed cache hits for transfer size.
            size = response.get('_transferSize')
            if type(size) is int and size >= 0:
                counts['reported_transfer_bytes'] += size
                counts['known_transfer_requests'] += 1
            else:
                counts['unknown_transfer_requests'] += 1
        result[group] = counts
    return result


def compare(before, after):
    b, a = summarize(before), summarize(after)
    delta = {}
    for group in b:
        x, y = b[group], a[group]
        if x['requests'] and y['requests'] and not x['unknown_transfer_requests'] and not y['unknown_transfer_requests']:
            saved = x['reported_transfer_bytes'] - y['reported_transfer_bytes']
            delta[group] = {'saved_reported_bytes': saved, 'saved_percent': round(100 * saved / x['reported_transfer_bytes'], 2) if x['reported_transfer_bytes'] else None}
        else:
            delta[group] = {'saved_reported_bytes': None, 'saved_percent': None}
    return {'baseline': b, 'candidate': a, 'difference': delta,
            'note': 'Browser-reported transfers, not billing bytes. Compare equivalent captures; unknown sizes prevent a percentage.'}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('baseline', type=Path)
    parser.add_argument('candidate', type=Path)
    args = parser.parse_args()
    try:
        print(json.dumps(compare(json.loads(args.baseline.read_text(encoding='utf-8-sig')), json.loads(args.candidate.read_text(encoding='utf-8-sig'))), indent=2))
    except (OSError, ValueError, KeyError, TypeError, AttributeError):
        parser.exit(2, 'Unable to compare HAR captures. Check the format and transfer-size availability.\n')


if __name__ == '__main__':
    main()
