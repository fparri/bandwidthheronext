"""Concurrent rate budget: independent PHP processes share exactly one state file."""
from pathlib import Path
import json, subprocess, tempfile, time
root=Path(__file__).resolve().parents[1]
code='''require $argv[1].'/server/lib.php';require $argv[1].'/server/rate.php';
try{(new FeatherTrimRateLimiter(['rate_dir'=>$argv[2],'requests_per_minute'=>3]))->consume();echo '200';}
catch(FeatherTrimError $e){echo $e->status;}'''
with tempfile.TemporaryDirectory() as temp:
    directory=Path(temp)/'rate'
    # Precreate private directory so the test isolates concurrent updates, not mkdir.
    directory.mkdir(mode=0o700)
    for _ in range(2):
        if int(time.time())%60>=55:time.sleep(6)
        state=directory/'.rate'
        state.unlink(missing_ok=True)
        before=int(time.time())//60
        processes=[subprocess.Popen(['php','-r',code,str(root),str(directory)],stdout=subprocess.PIPE,stderr=subprocess.PIPE,text=True) for i in range(12)]
        results=[]
        for p in processes:
            out,err=p.communicate(timeout=10);assert p.returncode==0,(out,err);results.append(out)
        if int(time.time())//60!=before:continue
        assert results.count('200')==3 and results.count('429')==9,results
        assert json.loads(state.read_text())=={'window':before,'count':3}
        assert list(directory.iterdir())==[state]
        print('Concurrent PHP rate limiter: 3 allowed, 9 rejected, one numeric state file: OK')
        break
    else:raise AssertionError('Could not test within a single minute')
