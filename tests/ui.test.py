"""Static UI contract checks using the Python standard library."""
from html.parser import HTMLParser
from pathlib import Path
import re
root=Path(__file__).resolve().parents[1]/'extension'
class Page(HTMLParser):
    def __init__(self):
        super().__init__();self.ids=set();self.labels=[];self.scripts=[]
    def handle_starttag(self,tag,attrs):
        a=dict(attrs)
        if 'id' in a:
            assert a['id'] not in self.ids, f"Duplicate id {a['id']}"
            self.ids.add(a['id'])
        if tag=='label' and 'for' in a:self.labels.append(a['for'])
        if tag=='script':
            assert a.get('src') and '://' not in a['src'], 'Only local external scripts'
            self.scripts.append(a['src'])
        assert not any(k.startswith('on') for k in a),'No inline event handlers'
for name,needed in [('popup',{'mode','profile','grayDisplay','enabled','media','fonts','preserve','click','excluded'}),('options',{'coverage','cdnDomains','grayDisplay','server','token','quality','maxSide','only','excluded'})]:
    page=Page();page.feed((root/f'{name}.html').read_text())
    refs=set(re.findall(r"\$\('([^']+)'\)",(root/f'{name}.js').read_text()))|needed|{'status'}
    assert refs<=page.ids,(name,refs-page.ids)
    assert set(page.labels)<=page.ids,(name,set(page.labels)-page.ids)
    assert all((root/s).is_file() for s in page.scripts)
    assert page.scripts==['core.js','ui.js',f'{name}.js']
print('UI IDs, labels, shared helpers and local scripts: OK')
css=(root/'ui.css').read_text()
assert 'class="popup-page"' in (root/'popup.html').read_text()
for selector in ('html.popup-page','body.popup'):
    rule=re.search(re.escape(selector)+r'\s*\{([^}]+)\}',css).group(1)
    assert 'width:376px' in rule and 'min-width:376px' in rule and 'max-width:none' in rule
    assert 'vw' not in rule
print('Popup intrinsic sizing contract: OK')

for name in ['options']:
    page=(root/f'{name}.html').read_text()
    coverage=re.search(r'<select id="coverage">(.*?)</select>',page,re.S).group(1)
    assert re.findall(r'<option value="([^"]+)"',coverage)==['standard','extended','public']
assert 'id="coverage"' not in (root/'popup.html').read_text()
assert re.findall(r'name="imageMode" value="([^"]+)"',(root/'popup.html').read_text())==['original','compress','gray','block']
print('Coverage in Settings only; native mode radio group: OK')

import json
m=json.loads((root/'manifest.json').read_text())
assert m['name']=='FeatherTrim' and m['version']=='0.7.1'
for name in ['popup','options','reader']:
    page=(root/f'{name}.html').read_text()
    assert 'lang="en"' in page
for size,path in m['icons'].items():
    data=(root/path).read_bytes()
    assert data[:8]==b'\x89PNG\r\n\x1a\n' and int.from_bytes(data[16:20],'big')==int(size) and int.from_bytes(data[20:24],'big')==int(size)
assert 'GNU GENERAL PUBLIC LICENSE' in (root.parent/'LICENSE').read_text()
assert 'Copyright (c) 2016 Anatoliy Yastreb' in (root.parent/'LICENSE-MIT').read_text()
print('FeatherTrim branding, English language tags, icons and licensing: OK')

# Visual controls remain accessible; no image-storage dashboard.
options=(root/'options.html').read_text();popup=(root/'popup.html').read_text()
assert not any(x in options for x in ('cachePanel','cacheUsage','Clear cache','id="purge"'))
assert 'API 10' in (root/'options.js').read_text()
assert 'Browser proxy cache' in (root/'popup.js').read_text()
assert 'aria-label="Reset statistics"' in popup and 'aria-label="Enable data saving"' in popup
for area in ('extension','server','scripts','tests','.github'):
    for path in (root.parent/area).rglob('*'):
        if path.is_file() and path.suffix not in ('.png','.pyc'):
            assert ('he'+'ro') not in path.read_text().lower(),path
print('Compact server settings, accessible controls and clean runtime identity: OK')
