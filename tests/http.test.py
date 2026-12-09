"""Exercise the local PHP endpoint, not external websites. Stdlib only."""
import json, tempfile, shutil, subprocess, socket, time, urllib.request, urllib.error, hashlib, base64
from pathlib import Path
root=Path(__file__).resolve().parents[1]
with tempfile.TemporaryDirectory() as temp:
    temp=Path(temp); web=temp/'web';shutil.copytree(root/'server',web,ignore=shutil.ignore_patterns('config.php'))
    token='a'*64
    (web/'config.php').write_text("<?php return ['token'=>'"+token+"','cache_dir'=>"+repr(str(temp/'cache'))+"];\n")
    with socket.socket() as sock:
        sock.bind(('127.0.0.1',0));port=sock.getsockname()[1]
    proc=subprocess.Popen(['php','-S',f'127.0.0.1:{port}','-t',str(web)],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
    def request(query, auth=True, method='GET'):
        req=urllib.request.Request(f'http://127.0.0.1:{port}/index.php?'+query,headers={'X-FeatherTrim-Token':token} if auth else {},method=method)
        try:
            with urllib.request.urlopen(req,timeout=3) as r: return r.status,json.load(r)
        except urllib.error.HTTPError as e: return e.code,json.load(e)
    try:
        for _ in range(50):
            try: status,data=request('op=check');break
            except OSError:time.sleep(.1)
        else: raise RuntimeError('PHP did not start')
        assert status==200 and data['cache'] and data['apiVersion']==9 and 'webp' in data, (status,data)
        assert request('op=check',False)[0]==401
        assert data['cacheInfo']=={'path':str(temp/'cache'),'files':0,'bytes':0,'expiredFiles':0} and data['cacheError'] is None
        assert 'cacheInfo' not in request('op=check',False)[1]
        assert request('op=image&q=65&side=1920&gray=0&src=https://cdn.example.com/a.jpg')[0]==400
        assert request('op=image&q=65&side=1920&gray=0&scope=advanced&src=https://cdn.example.com/a.jpg')[0]==400
        assert request('op=purge')[0]==405
        assert request('op=purge',method='POST')==(200,{'removed':0})
        # Reject dangerous targets before any outgoing network call.
        assert request('op=image&q=65&side=1920&gray=0&scope=standard&src=https://127.0.0.1/a.png')[0]==400
        assert request('op=html&url=http%3A%2F%2F127.0.0.1%2F')[0] in (400,503) # 503 if cURL is absent
        # Seed a cache fixture to verify the real PHP image HTTP response (no external network).
        source='https://cdn.example.com/photo.png'
        payload=base64.b64decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a0yQAAAAASUVORK5CYII=')
        key=hashlib.sha256(('v3|65|1920|0|'+source).encode()).hexdigest()
        (temp/'cache'/f'{key}.bin').write_bytes(json.dumps({'mime':'image/png','original':len(payload)*2}).encode()+b'\n'+payload)
        q='op=image&q=65&side=1920&gray=0&scope=standard&src='+source
        req=urllib.request.Request(f'http://127.0.0.1:{port}/index.php?'+q,headers={'X-FeatherTrim-Token':token})
        with urllib.request.urlopen(req,timeout=3) as r:
            assert r.status==200 and r.headers['X-FeatherTrim-Original']==str(len(payload)*2)
            assert r.headers['X-FeatherTrim-Result']==str(len(payload)) and r.headers['X-FeatherTrim-Cache']=='HIT'
            assert r.headers['Content-Type']=='image/png' and r.headers['Cross-Origin-Resource-Policy']=='cross-origin' and r.headers['X-FeatherTrim-Reason']=='unchanged' and r.read()==payload
        status,info=request('op=check'); assert status==200 and info['cacheInfo']['files']==1 and info['cacheInfo']['bytes']>len(payload)
        # Multiple query parameters are an opaque source tail, not PHP settings.
        dynamic='https://cdn.example.com/image/123?width=800&q=80&format=webp'
        key=hashlib.sha256(('v3|65|1920|0|'+dynamic).encode()).hexdigest()
        (temp/'cache'/f'{key}.bin').write_bytes(json.dumps({'mime':'image/png','original':len(payload)*2}).encode()+b'\n'+payload)
        q='op=image&q=65&side=1920&gray=0&scope=extended&src='+dynamic
        req=urllib.request.Request(f'http://127.0.0.1:{port}/index.php?'+q,headers={'X-FeatherTrim-Token':token})
        with urllib.request.urlopen(req,timeout=3) as r:
            assert r.status==200 and r.headers['X-FeatherTrim-Cache']=='HIT' and r.read()==payload
        for tail in ['?webp&token=secret','?webp=1','?webp&scope=advanced','?token=secret','?width=800&op=purge','?width=800&gray=1','?width=800&signature=abc','?width=800&side=0']:
            assert request('op=image&q=65&side=1920&gray=0&scope=extended&src=https://cdn.example.com/a'+tail)[0]==400
        # Real public GEDI URL tails and percent-encoded paths remain byte-for-byte intact.
        for source in ['https://thumb.wikimedia.org/wikipedia/commons/thumb/6/68/La_costa_di_Riccione.jpg/330px-La_costa_di_Riccione.jpg?utm_source=it.wikipedia.org&utm_campaign=parser&utm_content=thumbnail',
                       'https://thumb.wikimedia.org/wikipedia/commons/thumb/d/dc/Madonna_del_mare_Riccione.jpg/250px-Madonna_del_mare_Riccione.jpg?utm_source=it.wikipedia.org&utm_campaign=parser&utm_content=thumbnail',
                       'https://www.gedistatic.it/content/gnn/img/lastampa/2026/12/07/123114719-466896e8-ce04-4961-a4d8-bd5fb877f7c3.jpg?webp',
                       'https://www.gedistatic.it/content/gnn/img/lastampa/2026/12/07/070945397-5f35785c-b4a1-4d2d-9302-80649716ca83.jpg?webp',
                       'https://www.gedistatic.it/content/gnn/img/lastampa/2026/12/06/173107554-5bd07ab7-1f7c-43cc-ab37-2e83fc492c2e.jpg?webp',
                       'https://cdn.example.com/300x200/smart/https%3A//images.example.com/photo.jpg?',
                       'https://cdn.example.com/300x200/smart/https%3A%2F%2Fimages.example.com%2Fphoto.jpg']:
            key=hashlib.sha256(('v3|65|1920|0|'+source).encode()).hexdigest()
            (temp/'cache'/f'{key}.bin').write_bytes(json.dumps({'mime':'image/png','original':len(payload)*2}).encode()+b'\n'+payload)
            with urllib.request.urlopen(urllib.request.Request(f'http://127.0.0.1:{port}/index.php?op=image&q=65&side=1920&gray=0&scope=extended&src='+source,headers={'X-FeatherTrim-Token':token}),timeout=3) as r:
                assert r.status==200 and r.headers['X-FeatherTrim-Cache']=='HIT' and r.read()==payload
        for path in ['a%2fprivate/photo.jpg','https%3A//127.0.0.1/photo.jpg','photo%252F.jpg','photo%3Ftoken%3Dsecret.jpg']:
            assert request('op=image&q=65&side=1920&gray=0&scope=extended&src=https://cdn.example.com/'+path)[0]==400
        # Explicit public CDN scope: raw opaque query, no source-parameter reinterpretation.
        public='https://cdn.example.com/image?crop=16%3A9&custom=opaque-value&q=tbn:ANd9GcT_example'
        key=hashlib.sha256(('v3|65|1920|0|'+public).encode()).hexdigest()
        (temp/'cache'/f'{key}.bin').write_bytes(json.dumps({'mime':'image/png','original':len(payload)*2}).encode()+b'\n'+payload)
        public_prefix='op=image&q=65&side=1920&gray=0&scope=public&src='
        with urllib.request.urlopen(urllib.request.Request(f'http://127.0.0.1:{port}/index.php?'+public_prefix+public,headers={'X-FeatherTrim-Token':token}),timeout=3) as r:
            assert r.status==200 and r.headers['X-FeatherTrim-Cache']=='HIT' and r.read()==payload
        for tail in ['?custom=opaque&token=secret','?x-amz-credential=abc','?foo=%26token%3Dabc','?foo=eyJabc.def.ghi','?op=purge','?scope=public']:
            rejected=urllib.request.Request(f'http://127.0.0.1:{port}/index.php?'+public_prefix+'https://cdn.example.com/image'+tail,headers={'X-FeatherTrim-Token':token})
            try:
                urllib.request.urlopen(rejected,timeout=3)
                raise AssertionError('Sensitive public query accepted')
            except urllib.error.HTTPError as e:
                assert e.code==400 and e.headers['X-FeatherTrim-Error']=='http-400'
        # Even with the upstream limit exhausted, cached images remain available.
        while int(time.time())%60>=57: time.sleep(.15)
        (temp/'cache'/'.rate').write_text(json.dumps({'window':int(time.time())//60,'count':180}))
        with urllib.request.urlopen(req,timeout=3) as r: assert r.status==200 and r.headers['X-FeatherTrim-Cache']=='HIT'
        assert request('op=image&q=65&side=1920&gray=0&scope=extended&src=https://cdn.example.com/uncached.png')[0]==429
        # An expired file remains visible in occupancy diagnostics until cleanup.
        import os
        old=time.time()-604801
        os.utime(temp/'cache'/f'{key}.bin',(old,old))
        status,info=request('op=check');assert status==200 and info['cacheInfo']['expiredFiles']==1
        (temp/'cache'/'.rate').unlink()
        status,result=request('op=purge',method='POST');assert status==200 and result['removed']>0
        status,info=request('op=check');assert status==200 and info['cacheInfo']['files']==0 and info['cacheInfo']['bytes']==0
        print('HTTP auth, explicit scope, diagnostics (private path/usage/expiry), purge, URL rejection, image headers, cache-hit rate isolation: OK')
    finally:proc.terminate();proc.wait(timeout=5)
