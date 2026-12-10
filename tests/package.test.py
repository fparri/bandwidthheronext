"""Verify the generated release filenames, manifests and checksum coverage."""
from pathlib import Path
import hashlib
import json
import zipfile
import shutil
import subprocess
import sys
import tempfile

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
            extension_files = {'background.js','blank.svg','content.css','content.js','core.js',
                'icons/icon.svg','icons/icon128.png','icons/icon16.png','icons/icon32.png','icons/icon48.png',
                'manifest.json','options.html','options.js','placeholder.svg','popup.html','popup.js',
                'reader.html','reader.js','ui.css','ui.js'}
            assert set(archive.namelist()) == extension_files | {'LICENSE','LICENSE-MIT','NOTICE.md'}
            manifest = json.loads(archive.read('manifest.json'))
            assert manifest['version'] == version
            assert manifest['permissions'] == ['storage','declarativeNetRequestWithHostAccess','webRequest','tabs']
# Build a temporary copy with deliberately planted non-distribution files.
# Identical ZIP bytes prove exclusion as well as deterministic packaging.
with tempfile.TemporaryDirectory() as temp:
    work=Path(temp)
    for folder in ('extension','server','scripts'):
        shutil.copytree(root/folder, work/folder, ignore=shutil.ignore_patterns('__pycache__','*.pyc'))
    for name in ('LICENSE','LICENSE-MIT','NOTICE.md','SERVER.md'):
        shutil.copy2(root/name,work/name)
    for name in ('extension/local-secret.txt','extension/options.js.bak','server/config.php','server/debug.log'):
        (work/name).write_text('NON_DISTRIBUTION_TEST_SENTINEL')
    subprocess.run([sys.executable,str(work/'scripts/package.py')],check=True)
    for name in expected:
        assert (work/'dist'/name).read_bytes()==(dist/name).read_bytes(),name
print('Explicit deployment allowlists and reproducible packages with planted files: OK')
print(f'Versioned packages, manifests, ZIP integrity and checksums: OK ({version})')
