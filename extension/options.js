'use strict';
const {$, call, status, run} = UI;
let state;
const lists=['only','excluded','cdnDomains'];
const fields=['server','token','quality','maxSide','coverage'];
function showCdn(){$('cdnArea').hidden=$('coverage').value!=='public';}
function render(){
  for(const k of fields)$(k).value=state[k];
  for(const k of lists)$(k).value=state[k].join('\n');
  $('grayDisplay').checked=state.grayDisplay;showCdn();
}
function read(){
  const next={...state};
  for(const k of fields)next[k]=$(k).value.trim();
  next.quality=Number(next.quality);next.maxSide=Number(next.maxSide);next.grayDisplay=$('grayDisplay').checked;
  if(next.server&&!Hero.endpoint(next.server))throw Error('Enter an HTTPS endpoint ending in /index.php, without a query or custom port.');
  if(next.token&&!/^[a-f0-9]{64}$/i.test(next.token))throw Error('Invalid token: 64 hexadecimal characters required.');
  for(const k of lists){next[k]=$(k).value.split(/\s+/).filter(Boolean);if(next[k].some(x=>!Hero.domain(x)))throw Error('Enter valid domain names only.');}
  if(next.quality!==state.quality||next.maxSide!==state.maxSide)next.profile='custom';
  return Hero.normalize(next);
}
async function init(){
  state=(await call('get')).settings;render();$('coverage').addEventListener('change',showCdn);
  $('form').addEventListener('submit',e=>{e.preventDefault();run($('save'),async()=>{const next=read();if(next.coverage==='public'&&state.coverage!=='public'&&!confirm('Allow broader queries on these CDNs? Use public image domains only.'))return;state=(await call('save',{settings:next})).settings;render();status('Settings saved. Reload open pages.');});});
  $('check').addEventListener('click',()=>run($('check'),async()=>{
    status('Checking…',false,'diagnostics');const r=await call('check',{settings:read()});
    const ok=r.ready&&r.apiVersion>=8;
    status(`PHP ${r.php} · API ${r.apiVersion||1} · WebP ${r.webp?'OK':'NO'} · AVIF ${r.avif?'OK':'optional'} · cURL ${r.curl?'OK':'NO'} · DOM ${r.dom?'OK':'NO'} · cache ${r.cache?'OK':'NO'} · cache ${Hero.bytes(r.maxCache)} · input ${Hero.bytes(r.maxInput)} · ${r.requestsPerMinute||'—'} origin requests/min. ${ok?'Server compatible.':r.apiVersion<8||!r.apiVersion?'Update the PHP server to API 8 or later.':'Check the PHP extensions.'}`,!ok,'diagnostics');
  },'diagnostics'));
  $('testImage').addEventListener('click',()=>run($('testImage'),async()=>{
    status('Testing…',false,'imageDiagnostics');
    const r=await call('image-test',{settings:read(),url:$('testImageUrl').value.trim()});
    status(`HTTP 200 · ${r.mime} · ${Hero.bytes(r.original)} → ${Hero.bytes(r.received)} · saved ${Hero.bytes(r.original-r.received)} (${Math.round(100*(r.original-r.received)/r.original)}%) · cache ${r.cache} · result ${r.reason}${r.unchanged?' · unchanged image':''}`,false,'imageDiagnostics');
  },'imageDiagnostics'));
  $('purge').addEventListener('click',()=>{if(confirm('Clear the cache on the saved server?'))run($('purge'),async()=>{const r=await call('purge');status(`Cache cleared: ${r.removed} file.`,false,'diagnostics');},'diagnostics');});
  $('export').addEventListener('click',()=>run($('export'),async()=>{
    const data=read();delete data.token;
    const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));
    const a=document.createElement('a');a.href=url;a.download='feathertrim-settings.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
  }));
  $('import').addEventListener('click',()=>$('file').click());
  $('file').addEventListener('change',()=>run(null,async()=>{
    const file=$('file').files[0];if(!file||file.size>65536)throw Error('Invalid file');
    const raw=JSON.parse(await file.text());if(!raw||typeof raw!=='object'||Array.isArray(raw))throw Error('Invalid JSON');
    const imported=Hero.normalize({...raw,token:raw.server===state.server?state.token:''});if(imported.coverage==='public'&&!confirm('Import authorization for broader queries on these CDNs too?'))return;state=imported;render();status('Settings imported. Select Save settings to apply.');$('file').value='';
  }));
}
init().catch(e=>status(e.message,true));
