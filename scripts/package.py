#!/usr/bin/env python3
"""Deterministic packages using only the Python standard library."""
from pathlib import Path
import json, zipfile, shutil, hashlib
ROOT=Path(__file__).resolve().parents[1]
DIST=ROOT/'dist'; DIST.mkdir(exist_ok=True)
base=json.loads((ROOT/'extension/manifest.json').read_text())
def archive(name, entries):
    path=DIST/name
    with zipfile.ZipFile(path,'w',zipfile.ZIP_DEFLATED,compresslevel=9) as z:
        for k,v in sorted(entries.items()):
            info=zipfile.ZipInfo(k,(2026,1,1,0,0,0));info.compress_type=zipfile.ZIP_DEFLATED;info.external_attr=0o100644<<16
            z.writestr(info,v)
    return path
for target in ('chromium','firefox'):
    files={p.relative_to(ROOT/'extension').as_posix():p.read_bytes() for p in (ROOT/'extension').rglob('*') if p.is_file()}
    m=json.loads(json.dumps(base))
    if target=='firefox':
        m['background']={'scripts':['core.js','background.js']};m.pop('minimum_chrome_version',None)
        m['browser_specific_settings']={'gecko':{'id':'bandwidth-hero-next@local.example','strict_min_version':'140.0','data_collection_permissions':{'required':['websiteContent','browsingActivity']}}}
    files['manifest.json']=(json.dumps(m,indent=2)+'\n').encode();files.update({n:(ROOT/n).read_bytes() for n in ('LICENSE','LICENSE-MIT','NOTICE.md')})
    archive(f'feathertrim-{target}.zip',files)
server={p.relative_to(ROOT/'server').as_posix():p.read_bytes() for p in (ROOT/'server').rglob('*') if p.is_file() and p.name!='config.php'}
server.update({n:(ROOT/n).read_bytes() for n in ('LICENSE','LICENSE-MIT','NOTICE.md')});server['INSTALL.md']=(ROOT/'SERVER.md').read_bytes();archive('feathertrim-php.zip',server)
paths=sorted(DIST.glob('*.zip'));(DIST/'SHA256SUMS.txt').write_text(''.join(f'{hashlib.sha256(p.read_bytes()).hexdigest()}  {p.name}\n' for p in paths))
