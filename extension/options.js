'use strict';
const {$, call, status, run} = UI;
let state;
const lists=['only','excluded','cdnDomains'];
const fields=['server','token','quality','maxSide','coverage'];
function showCdn(){$('cdnArea').hidden=$('coverage').value!=='public';}
function render(){
  for(const k of fields)$(k).value=state[k];
  for(const k of lists)$(k).value=state[k].join('\n');
  $('grayDisplay').checked=state.grayDisplay;showCdn();status('',false,'diagnostics');
}
function read(){
  const next={...state};
  for(const k of fields)next[k]=$(k).value.trim();
  next.quality=Number(next.quality);next.maxSide=Number(next.maxSide);next.grayDisplay=$('grayDisplay').checked;
  if(next.server&&!FeatherTrim.endpoint(next.server))throw Error('Enter an HTTPS endpoint ending in /index.php, without a query or custom port.');
  if(next.token&&!/^[a-f0-9]{64}$/i.test(next.token))throw Error('Invalid token: 64 hexadecimal characters required.');
  for(const k of lists){next[k]=$(k).value.split(/\s+/).filter(Boolean);if(next[k].some(x=>!FeatherTrim.domain(x)))throw Error('Enter valid domain names only.');}
  if(next.quality!==state.quality||next.maxSide!==state.maxSide)next.profile='custom';
  return FeatherTrim.normalize(next);
}
async function init(){
  state=(await call('get')).settings;render();$('coverage').addEventListener('change',showCdn);
  $('form').addEventListener('submit',e=>{e.preventDefault();run($('save'),async()=>{const next=read();if(next.coverage==='public'&&state.coverage!=='public'&&!confirm('Allow broader queries on these CDNs? Use public image domains only.'))return;state=(await call('save',{settings:next})).settings;render();status('Settings saved. Reload open pages.');});});
  function showConnection(r, connection){
    if(connection.server!==$('server').value.trim()||connection.token!==$('token').value.trim())return;
    const ok=r.ready&&r.apiVersion===11&&r.rateLimiter;
    status(`PHP ${r.php} · API ${r.apiVersion||'—'} · WebP ${r.webp?'OK':'missing'} · cURL ${r.curl?'OK':'missing'} · DOM ${r.dom?'OK':'missing'} · ${ok?`${r.requestsPerMinute} requests/min. Ready.`:r.apiVersion!==11?'Install the matching PHP package (API 11).':(r.rateError||'Check PHP modules and rate limiter.')}`,!ok,'diagnostics');
  }
  $('check').addEventListener('click',()=>run($('check'),async()=>{
    status('Checking…',false,'diagnostics');const connection=read();showConnection(await call('check',{settings:connection}),connection);
  },'diagnostics'));
  for(const key of ['server','token'])$(key).addEventListener('input',()=>status('',false,'diagnostics'));
  $('testImage').addEventListener('click',()=>run($('testImage'),async()=>{
    status('Testing…',false,'imageDiagnostics');
    const r=await call('image-test',{settings:read(),url:$('testImageUrl').value.trim()});
    status(`HTTP 200 · ${r.mime} · ${FeatherTrim.bytes(r.original)} → ${FeatherTrim.bytes(r.received)} · saved ${FeatherTrim.bytes(r.original-r.received)} (${Math.round(100*(r.original-r.received)/r.original)}%) · result ${r.reason}${r.unchanged?' · unchanged image':''}`,false,'imageDiagnostics');
  },'imageDiagnostics'));
  $('export').addEventListener('click',()=>run($('export'),async()=>{
    const data=read();delete data.token;
    const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));
    const a=document.createElement('a');a.href=url;a.download='feathertrim-settings.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
  }));
  $('import').addEventListener('click',()=>$('file').click());
  $('file').addEventListener('change',()=>run(null,async()=>{
    const file=$('file').files[0];if(!file||file.size>65536)throw Error('Invalid file');
    const raw=JSON.parse(await file.text());if(!raw||typeof raw!=='object'||Array.isArray(raw))throw Error('Invalid JSON');
    const imported=FeatherTrim.normalize({...raw,token:raw.server===state.server?state.token:''});if(imported.coverage==='public'&&!confirm('Import authorization for broader queries on these CDNs too?'))return;state=imported;render();status('Settings imported. Select Save settings to apply.');$('file').value='';
  }));
}
init().catch(e=>status(e.message,true));
