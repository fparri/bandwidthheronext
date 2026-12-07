'use strict';
const {api, $, call, status, run} = UI;
let state, tab, busy = false;
const controls = ['enabled','media','fonts','preserve','click','grayDisplay','mode','profile','coverage','excluded'];
const compression = () => ['compress','gray'].includes(state.mode);
const hints = {
  standard: 'Solo file HTTPS con estensione.',
  extended: 'Immagini pubbliche, percorsi CDN codificati e parametri noti.',
  advanced: 'Più parametri sulle CDN autorizzate.'
};
function showStats(s) {
  const saved = Math.max(0, s.original-s.received), pct = s.original ? 100*saved/s.original : 0;
  $('saved').textContent = Hero.bytes(saved);
  $('percent').textContent = Math.round(pct)+'%';
  $('bar').style.width = pct+'%';
  $('traffic').textContent = `${Hero.bytes(s.original)} originali · ${Hero.bytes(s.received)} ricevuti`;
  for (const k of ['compressed','blocked']) $(k).textContent = s[k].toLocaleString('it-IT');
  const entries = [['Tentativi redirect',s.attempted],['Escluse dalla politica',s.skipped],['Originali dirette (incl. ripristini)',s.direct],['Originali da cache',s.originalCache],['Invariate',s.unchanged],['Invariate per limiti/formato*',s.unchangedFormat],['Cache proxy nel browser',s.cached],['Errori proxy',s.errors],['Limite richieste (429)',s.rateLimited],['Input troppo grande (413)',s.tooLarge],['CSP rilevate',s.csp],['Intestazioni mancanti',s.missingHeaders],['Ripristini tentati',s.fallback],['Ultimo HTTP',s.lastHttp||'—'],['Ultimo esito PHP',s.lastReason||'—'],['Ultimo errore rete',s.lastNetworkError||'—']];
  $('imageStats').replaceChildren(...entries.flatMap(([label,value]) => {
    const dt=document.createElement('dt'), dd=document.createElement('dd');
    dt.textContent=label; dd.textContent=String(value); return [dt,dd];
  }));
  $('htmlStats').textContent = `HTML Lite: ${s.html} pagine · ${Hero.bytes(s.htmlOriginal)} sorgente → ${Hero.bytes(s.htmlResult)} JSON prima di gzip. Contatori diagnostici non additivi. *Incluse immagini invariate senza motivazione nota.`;
}
function showDomains(domains=[]){
  const rows=domains.map(({host,reasons,total})=>{
    const item=document.createElement('li'),row=document.createElement('div');
    const name=document.createElement('strong'),count=document.createElement('span');
    name.textContent=host;count.textContent=String(total);row.append(name,count);
    const detail=document.createElement('small');
    detail.textContent=Object.entries(reasons).sort((a,b)=>b[1]-a[1]).map(([reason,n])=>`${Hero.reasonLabel(reason)}: ${n}`).join(' · ');
    item.append(row,detail);return item;
  });
  if(!rows.length){const item=document.createElement('li');item.textContent='Nessun evento in memoria';rows.push(item);}
  $('domainStats').replaceChildren(...rows);
}
function render() {
  for (const k of controls.filter(k=>k!=='excluded')) {
    const el=$(k); if(el.type==='checkbox') el.checked=state[k]; else el.value=state[k];
  }
  // The profile remains available in block mode so that changing from Extreme is straightforward.
  $('coverageArea').hidden=!compression(); $('grayArea').hidden=state.mode!=='gray'; $('blockArea').hidden=state.mode!=='block';
  $('coverageHint').textContent=hints[state.coverage]+(state.coverage==='advanced'&&!state.advancedDomains.length?' Nessuna CDN configurata: equivale a Estesa.':'');
  const h=Hero.host(tab?.url), web=/^https?:/.test(tab?.url||'');
  $('excluded').disabled=!Hero.domain(h); $('excluded').checked=Hero.matches(h,state.excluded);
  $('reader').disabled=!state.server||!state.token||!web; $('reload').disabled=!web; $('restoreAll').disabled=!web||!state.enabled;
  if(state.enabled&&compression()&&(!state.server||!state.token))status('Configura il server per comprimere.');
  else if(Hero.matches(h,state.excluded)||h&&h===Hero.host(state.server))status('Sito escluso dal risparmio.');
  else if(state.only.length&&!Hero.matches(h,state.only))status('Sito fuori dall’elenco consentito.');
  else status(state.enabled?'Regole attive · ricarica per applicarle.':'Risparmio sospeso.');
}
async function save(key) {
  if(busy){render();return;}
  busy=true;
  try {
    const next={...state};
    if(key==='excluded'){
      const h=Hero.host(tab?.url);
      next.excluded=$('excluded').checked?[...state.excluded,h]:state.excluded.filter(x=>!(h===x||h.endsWith('.'+x)));
    } else next[key]=$(key).type==='checkbox'?$(key).checked:$(key).value;
    if(key==='profile'){
      if(next.profile!=='extreme'&&next.mode==='block'&&state.profile==='extreme')next.mode='compress';
      if(next.profile==='extreme')Object.assign(next,{mode:'block',preserve:true,media:true,fonts:true});
      else if(next.profile==='saving')Object.assign(next,{media:true,fonts:false});
      else if(['light','balanced'].includes(next.profile))Object.assign(next,{media:false,fonts:false});
    }
    state=(await call('save',{settings:next})).settings; render();
  } catch(e){render();status(e.message,true);} finally{busy=false;}
}
async function init(){
  [tab]=await api.tabs.query({active:true,currentWindow:true});
  const r=await call('get',{tabId:tab?.id});state=r.settings;render();showStats(r.stats);showDomains(r.domains);
  const refreshDomains=async()=>{const r=await call('get',{tabId:tab?.id});showStats(r.stats);showDomains(r.domains);};
  $('domainDetails').addEventListener('toggle',()=>{if($('domainDetails').open)void refreshDomains().catch(e=>status(e.message,true));});
  $('refreshDomains').addEventListener('click',()=>run($('refreshDomains'),refreshDomains));
  for(const k of controls)$(k).addEventListener('change',()=>save(k));
  $('reset').addEventListener('click',()=>{if(confirm('Azzerare i contatori? Cache e impostazioni restano invariate.'))run($('reset'),async()=>{await call('reset');showStats(Hero.empty);showDomains();});});
  $('restoreAll').addEventListener('click',()=>run($('restoreAll'),async()=>{await api.tabs.sendMessage(tab.id,{type:'restore-all'});status('Ripristino richiesto nelle pagine e nei frame raggiungibili.');}));
  $('reload').addEventListener('click',()=>run($('reload'),async()=>{await api.tabs.reload(tab.id);window.close();}));
  $('options').addEventListener('click',()=>api.runtime.openOptionsPage());
  $('reader').addEventListener('click',()=>api.tabs.create({url:api.runtime.getURL('reader.html')+'#'+encodeURIComponent(tab.url)}));
  api.storage.onChanged.addListener((c,area)=>{if(area==='local'&&c.stats)showStats({...Hero.empty,...c.stats.newValue});});
}
init().catch(e=>status(e.message,true));
