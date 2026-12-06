"""Exercise the local PHP endpoint, not external websites. Stdlib only."""
import json, tempfile, shutil, subprocess, socket, time, urllib.request, urllib.error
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
        req=urllib.request.Request(f'http://127.0.0.1:{port}/index.php?'+query,headers={'X-Hero-Token':token} if auth else {},method=method)
        try:
            with urllib.request.urlopen(req,timeout=3) as r: return r.status,json.load(r)
        except urllib.error.HTTPError as e: return e.code,json.load(e)
    try:
        for _ in range(50):
            try: status,data=request('op=check');break
            except OSError:time.sleep(.1)
        else: raise RuntimeError('PHP did not start')
        assert status==200 and data['cache'] and 'webp' in data, (status,data)
        assert request('op=check',False)[0]==401
        assert request('op=purge')[0]==405
        assert request('op=purge',method='POST')==(200,{'removed':0})
        # Reject dangerous targets before any outgoing network call.
        assert request('op=image&q=65&side=1920&gray=0&src=https://127.0.0.1/a.png')[0]==400
        assert request('op=html&url=http%3A%2F%2F127.0.0.1%2F')[0] in (400,503) # 503 if cURL is absent
        print('HTTP auth, method, diagnostics, purge, URL rejection: OK')
    finally:proc.terminate();proc.wait(timeout=5)
