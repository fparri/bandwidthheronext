"""Local API integration: real PHP endpoint, deterministic upstream fixture only in a temporary copy.
No network calls to external hosts. Production URL validation and image processing remain active.
"""
import base64, json, shutil, socket, subprocess, tempfile, time, urllib.error, urllib.request, struct, zlib
from pathlib import Path
root=Path(__file__).resolve().parents[1]
# Valid RGB PNG, large enough to hit the configured pixel limit without requiring GD.
def chunk(tag,data):
    return struct.pack('>I',len(data))+tag+data+struct.pack('>I',zlib.crc32(tag+data)&0xffffffff)
payload=b'\x89PNG\r\n\x1a\n'+chunk(b'IHDR',struct.pack('>IIBBBBB',2,2,8,2,0,0,0))+chunk(b'IDAT',zlib.compress((b'\0'+b'\x01\x02\x03'*2)*2))+chunk(b'IEND',b'')
with tempfile.TemporaryDirectory() as temp:
    temp=Path(temp); web=temp/'web';shutil.copytree(root/'server',web,ignore=shutil.ignore_patterns('config.php'))
    token='a'*64; rate=temp/'rate'; state=rate/'.rate'
    (web/'config.php').write_text("<?php return ['token'=>'"+token+"','rate_dir'=>"+repr(str(rate))+",'max_pixels'=>1,'requests_per_minute'=>180];\n")
    # Replace only the outgoing network transport in the temporary copy. Do not ship a test switch.
    lib=web/'lib.php';text=lib.read_text();assert text.count('function fetchPublic(')==1
    lib.write_text(text.replace('function fetchPublic(', 'function fetchPublicNetwork(',1)+'''\nfunction fetchPublic(string $url,int $max,string $accept,?string $imageScope=null,string $userAgent=''): array {
        validateUrl($url,$imageScope);
        if($imageScope===null)fail(502,'Fixture HTML unavailable','upstream-network');
        $headers=['cache-control'=>'public, max-age=120','age'=>'20'];
        if(str_contains($url,'/no-store.png'))$headers=['cache-control'=>'no-store'];
        if(str_contains($url,'/no-transform.png'))$headers=['cache-control'=>'public, max-age=120, no-transform'];
        if(str_contains($url,'/unavailable.png'))fail(502,'Origin HTTP 403','upstream-http-403');
        return ['body'=>base64_decode('''+repr(base64.b64encode(payload).decode())+'''),'type'=>'image/png','url'=>$url,'browserExpiresAt'=>time()+browserMaxAge($headers,time()),'noTransform'=>str_contains($url,'/no-transform.png')];
    }\n''')
    with socket.socket() as sock:
        sock.bind(('127.0.0.1',0));port=sock.getsockname()[1]
    proc=subprocess.Popen(['php','-S',f'127.0.0.1:{port}','-t',str(web)],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
    def request(query, auth=True, method='GET'):
        req=urllib.request.Request(f'http://127.0.0.1:{port}/index.php?'+query,headers={'X-FeatherTrim-Token':token} if auth else {},method=method)
        try:
            with urllib.request.urlopen(req,timeout=3) as r: return r.status,dict(r.headers),r.read()
        except urllib.error.HTTPError as e: return e.code,dict(e.headers),e.read()
    def image(source,scope='extended'):
        return request('op=image&q=65&side=1920&gray=0&scope='+scope+'&src='+source)
    def success(source,scope='extended',cc='private, max-age=100',reason='pixel-limit'):
        code,h,body=image(source,scope)
        assert code==200,(source,code,body)
        assert h['X-FeatherTrim-Original']==h['X-FeatherTrim-Result']==str(len(payload))
        assert 'X-FeatherTrim-Cache' not in h and h['Vary']=='X-FeatherTrim-Token'
        assert h['Content-Type']=='image/png' and h['Cross-Origin-Resource-Policy']=='cross-origin' and h['X-FeatherTrim-Reason']==reason and body==payload
        if cc=='no-store':assert h['Cache-Control']==cc,(h,cc)
        else:
            expected=int(cc.split('=')[1]); actual=h['Cache-Control']
            suffix=', no-transform' if reason=='no-transform' else ''
            assert actual in {f'private, max-age={n}, must-revalidate'+suffix for n in range(expected-2,expected+1)}, (actual,cc)
    try:
        for _ in range(50):
            try: status,h,body=request('op=check');break
            except OSError:time.sleep(.1)
        else: raise RuntimeError('PHP did not start')
        data=json.loads(body);assert status==200 and data['rateLimiter'] and data['rateError'] is None and data['apiVersion']==12 and 'webp' in data,(status,data)
        assert h['Cache-Control']=='no-store' and not any('cache' in k.lower() for k in data)
        assert state.read_bytes()==b'' and request('op=check',False)[0]==401
        assert request('op=check',method='POST')[0]==405
        assert request('op=purge')[0]==400 and request('op=purge',method='POST')[0]==405
        assert request('op=image&q=65&side=1920&gray=0&src=https://cdn.example.com/a.jpg')[0]==400
        assert image('https://cdn.example.com/a.jpg','advanced')[0]==400
        assert image('https://127.0.0.1/a.png','standard')[0]==400
        assert request('op=html&url=http%3A%2F%2F127.0.0.1%2F')[0]==400
        assert state.read_bytes()==b'', 'Rejected/diagnostic calls consumed rate budget'
        if int(time.time())%60>=57:time.sleep(4)
        success('https://cdn.example.com/photo.png','standard');first=json.loads(state.read_text())
        success('https://cdn.example.com/photo.png','standard');second=json.loads(state.read_text())
        assert second['count']==first['count']+1 and second['window']==first['window'], 'Repeat must consume rate budget'
        success('https://cdn.example.com/image/123?width=800&q=80&format=webp')
        success('https://cdn.example.com/no-store.png',cc='no-store')
        success('https://cdn.example.com/no-transform.png',cc='private, max-age=120',reason='no-transform')
        code,h,body=image('https://cdn.example.com/unavailable.png');assert code==502 and h['X-FeatherTrim-Error']=='upstream-http-403' and h['Cache-Control']=='no-store'
        for tail in ['?webp&token=secret','?webp=1','?webp&scope=advanced','?token=secret','?width=800&op=purge','?width=800&gray=1','?width=800&signature=abc','?width=800&side=0']:
            assert image('https://cdn.example.com/a'+tail)[0]==400
        for source in ['https://thumb.wikimedia.org/wikipedia/commons/thumb/6/68/La_costa_di_Riccione.jpg/330px-La_costa_di_Riccione.jpg?utm_source=it.wikipedia.org&utm_campaign=parser&utm_content=thumbnail',
                       'https://thumb.wikimedia.org/wikipedia/commons/thumb/d/dc/Madonna_del_mare_Riccione.jpg/250px-Madonna_del_mare_Riccione.jpg?utm_source=it.wikipedia.org&utm_campaign=parser&utm_content=thumbnail',
                       'https://www.gedistatic.it/content/gnn/img/lastampa/2026/12/07/123114719-466896e8-ce04-4961-a4d8-bd5fb877f7c3.jpg?webp',
                       'https://www.gedistatic.it/content/gnn/img/lastampa/2026/12/07/070945397-5f35785c-b4a1-4d2d-9302-80649716ca83.jpg?webp',
                       'https://www.gedistatic.it/content/gnn/img/lastampa/2026/12/06/173107554-5bd07ab7-1f7c-43cc-ab37-2e83fc492c2e.jpg?webp',
                       'https://cdn.example.com/300x200/smart/https%3A//images.example.com/photo.jpg?',
                       'https://cdn.example.com/300x200/smart/https%3A%2F%2Fimages.example.com%2Fphoto.jpg']:
            success(source)
        fixtures=json.loads((root/'tests/user-url-regressions.json').read_text())
        for source in fixtures['wiki']:success(source)
        for source in fixtures['unsplash']:
            assert image(source)[0]==400
            success(source,'public')
        for path in ['a%2fprivate/photo.jpg','https%3A//127.0.0.1/photo.jpg','photo%252F.jpg','photo%3Ftoken%3Dsecret.jpg']:
            assert image('https://cdn.example.com/'+path)[0]==400
        success('https://cdn.example.com/image?crop=16%3A9&custom=opaque-value&q=tbn:ANd9GcT_example','public')
        for tail in ['?custom=opaque&token=secret','?x-amz-credential=abc','?foo=%26token%3Dabc','?foo=eyJabc.def.ghi','?op=purge','?scope=public']:
            code,h,_=image('https://cdn.example.com/image'+tail,'public');assert code==400 and h['X-FeatherTrim-Error']=='http-400'
        # Only the numeric counter is persisted, even for repeat image requests.
        assert {p.name for p in rate.iterdir()}=={'.rate'}
        assert set(json.loads(state.read_text()))=={'window','count'}
        assert not list(temp.rglob('*.bin')) and not list(temp.rglob('.gc'))
        if int(time.time())%60>=57:time.sleep(4)
        state.write_text(json.dumps({'window':int(time.time())//60,'count':180}))
        code,h,_=image('https://cdn.example.com/photo.png','standard');assert code==429 and 1<=int(h['Retry-After'])<=60
        assert image('https://cdn.example.com/uncached.png')[0]==429
        assert request('op=html&url=https%3A%2F%2Fexample.com%2F')[0]==429
        assert request('op=check')[0]==200
        state.write_text('broken');code,_,body=request('op=check');data=json.loads(body);assert code==200 and not data['rateLimiter'] and not data['ready']
        assert image('https://cdn.example.com/photo.png','standard')[0]==503
        print('HTTP API 12: auth, URL policies, browser-only cache headers, repeated fetch budget, no image files, rate limit and fail-closed state: OK (upstream fixture)')
    finally:proc.terminate();proc.wait(timeout=5)
