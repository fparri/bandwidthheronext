'use strict';
const {$, call, status, run} = UI;
let state;
const lists=['only','excluded','advancedDomains'];
const fields=['server','token','quality','maxSide','coverage'];
function showAdvanced(){$('advancedArea').hidden=$('coverage').value!=='advanced';}
function render(){
  for(const k of fields)$(k).value=state[k];
  for(const k of lists)$(k).value=state[k].join('\n');
  $('grayDisplay').checked=state.grayDisplay;showAdvanced();
}
function read(){
  const next={...state};
  for(const k of fields)next[k]=$(k).value.trim();
  next.quality=Number(next.quality);next.maxSide=Number(next.maxSide);next.grayDisplay=$('grayDisplay').checked;
  if(next.server&&!Hero.endpoint(next.server))throw Error('Indica un endpoint HTTPS che termini con /index.php, senza query o porta personalizzata.');
  if(next.token&&!/^[a-f0-9]{64}$/i.test(next.token))throw Error('Token non valido: servono 64 caratteri esadecimali.');
  for(const k of lists){next[k]=$(k).value.split(/\s+/).filter(Boolean);if(next[k].some(x=>!Hero.domain(x)))throw Error('Inserisci solo nomi di dominio validi.');}
  if(next.quality!==state.quality||next.maxSide!==state.maxSide)next.profile='custom';
  return Hero.normalize(next);
}
async function init(){
  state=(await call('get')).settings;render();$('coverage').addEventListener('change',showAdvanced);
  $('form').addEventListener('submit',e=>{e.preventDefault();run($('save'),async()=>{state=(await call('save',{settings:read()})).settings;render();status('Impostazioni salvate. Ricarica le pagine aperte.');});});
  $('check').addEventListener('click',()=>run($('check'),async()=>{
    status('Verifica in corso…',false,'diagnostics');const r=await call('check',{settings:read()});
    const ok=r.ready&&r.apiVersion>=5;
    status(`PHP ${r.php} · API ${r.apiVersion||1} · WebP ${r.webp?'OK':'NO'} · AVIF ${r.avif?'OK':'opzionale'} · cURL ${r.curl?'OK':'NO'} · DOM ${r.dom?'OK':'NO'} · cache ${r.cache?'OK':'NO'} · cache ${Hero.bytes(r.maxCache)} · input ${Hero.bytes(r.maxInput)} · ${r.requestsPerMinute||'—'} richieste origine/min. ${ok?'Server compatibile.':r.apiVersion<5||!r.apiVersion?'Aggiorna il motore PHP alla 0.2.1.':'Controlla i moduli PHP.'}`,!ok,'diagnostics');
  },'diagnostics'));
  $('testImage').addEventListener('click',()=>run($('testImage'),async()=>{
    status('Prova in corso…',false,'imageDiagnostics');
    const r=await call('image-test',{settings:read(),url:$('testImageUrl').value.trim()});
    status(`HTTP 200 · ${r.mime} · ${Hero.bytes(r.original)} → ${Hero.bytes(r.received)} · risparmio ${Hero.bytes(r.original-r.received)} (${Math.round(100*(r.original-r.received)/r.original)}%) · cache ${r.cache} · esito ${r.reason}${r.unchanged?' · immagine invariata':''}`,false,'imageDiagnostics');
  },'imageDiagnostics'));
  $('purge').addEventListener('click',()=>{if(confirm('Svuotare la cache sul server salvato?'))run($('purge'),async()=>{const r=await call('purge');status(`Cache svuotata: ${r.removed} file.`,false,'diagnostics');},'diagnostics');});
  $('export').addEventListener('click',()=>run($('export'),async()=>{
    const data=read();delete data.token;
    const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));
    const a=document.createElement('a');a.href=url;a.download='bandwidth-hero-settings.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
  }));
  $('import').addEventListener('click',()=>$('file').click());
  $('file').addEventListener('change',()=>run(null,async()=>{
    const file=$('file').files[0];if(!file||file.size>65536)throw Error('File non valido');
    const raw=JSON.parse(await file.text());if(!raw||typeof raw!=='object'||Array.isArray(raw))throw Error('JSON non valido');
    state=Hero.normalize({...raw,token:raw.server===state.server?state.token:''});render();status('Configurazione importata. Premi Salva per applicarla.');$('file').value='';
  }));
}
init().catch(e=>status(e.message,true));
