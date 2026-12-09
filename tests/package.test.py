"""Verify the generated release filenames, manifests and checksum coverage."""
from pathlib import Path
import hashlib
import json
import zipfile

root = Path(__file__).resolve().parents[1]
dist = root / 'dist'
version = json.loads((root / 'extension/manifest.json').read_text())['version']
expected = {f'feathertrim-{target}-{version}.zip' for target in ('chromium', 'firefox', 'php')}
assert {p.name for p in dist.glob('*.zip')} == expected
checksums = {}
for line in (dist / 'SHA256SUMS.txt').read_text().splitlines():
    digest, name = line.split('  ', 1)
    assert name not in checksums
    checksums[name] = digest
assert set(checksums) == expected
for name in expected:
    path = dist / name
    assert hashlib.sha256(path.read_bytes()).hexdigest() == checksums[name]
    with zipfile.ZipFile(path) as archive:
        assert archive.testzip() is None
        assert {'LICENSE', 'LICENSE-MIT', 'NOTICE.md'} <= set(archive.namelist())
        if name.startswith('feathertrim-php-'):
            assert set(archive.namelist()) == {'index.php','rate.php','lib.php','config.example.php','.htaccess','LICENSE','LICENSE-MIT','NOTICE.md','INSTALL.md'}
        else:
            assert json.loads(archive.read('manifest.json'))['version'] == version
print(f'Versioned packages, manifests, ZIP integrity and checksums: OK ({version})')
