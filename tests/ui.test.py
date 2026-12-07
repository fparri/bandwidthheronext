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
for name,needed in [('popup',{'mode','profile','coverage','grayDisplay','enabled','media','fonts','preserve','click','excluded'}),('options',{'coverage','advancedDomains','grayDisplay','server','token','quality','maxSide','only','excluded'})]:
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
