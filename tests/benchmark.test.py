import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'scripts'))
from benchmark import compare
import json

def har(sizes):
    return {'log': {'entries': [{'_resourceType':'image', 'request': {'url':'https://private.example.org/?token=secret'}, 'response': {'_transferSize':n,'status':200,'content':{'mimeType':'image/webp'}}} for n in sizes]}}

r = compare(har([1000, 1000]), har([100, 300]))
assert r['difference']['images'] == {'saved_reported_bytes':1600,'saved_percent':80.0}
assert compare(har([100]),har([-1]))['difference']['all']['saved_percent'] is None
assert compare(har([100]),har([150]))['difference']['all']['saved_percent'] == -50.0
assert 'private.example.org' not in json.dumps(r) and 'secret' not in json.dumps(r)
print('HAR comparison: measured/unknown bytes, negative savings, no URL or secret export: OK')
