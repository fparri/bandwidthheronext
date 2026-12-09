'use strict';
const {api, $, call, status, run} = UI;
let state, tab, busy = false, proxyPaused=false;
const controls = ['enabled','media','fonts','preserve','click','grayDisplay','profile','excluded'];
const compression = () => ['compress','gray'].includes(state.mode);
function showStats(s) {
  const saved = Math.max(0, s.original-s.received), pct = s.original ? 100*saved/s.original : 0;
  $('saved').textContent = FeatherTrim.bytes(saved);
  $('percent').textContent = Math.round(pct)+'%';
  $('bar').style.width = pct+'%';
  $('traffic').textContent = `${FeatherTrim.bytes(s.original)} original · ${FeatherTrim.bytes(s.received)} received`;
  for (const k of ['compressed','blocked']) $(k).textContent = s[k].toLocaleString('en-US');
  const entries = [['Redirect attempts',s.attempted],['Tracked redirects (0.8+)',s.trackedRedirects],['Redirects with observed outcome',s.settledRedirects],['Redirects without observed outcome',Math.max(0,s.trackedRedirects-s.settledRedirects)],['Other redirect outcomes',s.otherRedirectOutcomes],['Proxy request starts',s.proxyStarts],['Unpaired proxy outcomes',s.unpairedProxyOutcomes],['Cancelled requests',s.cancelled],['Excluded by policy',s.skipped],['Direct originals (incl. fallbacks)',s.direct],['Cached originals',s.originalCache],['Unchanged',s.unchanged],['Unchanged: limits/policy/format*',s.unchangedFormat],['Browser proxy cache',s.cached],['Proxy errors',s.errors],['Rate limit (429)',s.rateLimited],['Input too large (413)',s.tooLarge],['CSP violations observed',s.csp],['Missing headers',s.missingHeaders],['Fallback attempts',s.fallback],['Network-triggered fallbacks',s.networkFallback],['Temporary proxy pauses',s.proxyPauses],['Last HTTP',s.lastHttp||'—'],['Last PHP result',s.lastReason||'—'],['Last HTTP error',s.lastErrorHttp||'—'],['Last error reason',s.lastErrorReason||'—'],['Last network error',s.lastNetworkError||'—']];
  $('imageStats').replaceChildren(...entries.flatMap(([label,value]) => {
    const dt=document.createElement('dt'), dd=document.createElement('dd');
    dt.textContent=label; dd.textContent=String(value); return [dt,dd];
  }));
  $('htmlStats').textContent = `HTML Lite: ${s.html} pages · ${FeatherTrim.bytes(s.htmlOriginal)} source → ${FeatherTrim.bytes(s.htmlResult)} JSON before gzip. Diagnostic counters overlap. Unobserved redirects include in-flight requests and gaps in browser events; not failures. *Unchanged includes unknown reasons.`;
}
function showDomains(domains=[]){
  const rows=domains.map(({host,reasons,total})=>{
    const item=document.createElement('li'),row=document.createElement('div');
    const name=document.createElement('strong'),count=document.createElement('span');
    name.textContent=host;count.textContent=String(total);row.append(name,count);
    const detail=document.createElement('small');
    detail.textContent=Object.entries(reasons).sort((a,b)=>b[1]-a[1]).map(([reason,n])=>`${FeatherTrim.reasonLabel(reason)}: ${n}`).join(' · ');
    item.append(row,detail);return item;
  });
  if(!rows.length){const item=document.createElement('li');item.textContent='No events in memory';rows.push(item);}
  $('domainStats').replaceChildren(...rows);
}
function render() {
  for (const k of controls.filter(k=>k!=='excluded')) {
    const el=$(k); if(el.type==='checkbox') el.checked=state[k]; else el.value=state[k];
  }
  // The profile remains available in block mode so that changing from Extreme is straightforward.
  $('enabledLabel').textContent=state.enabled?'On':'Off';
  for(const el of $('mode').querySelectorAll('input'))el.checked=el.value===state.mode; $('grayArea').hidden=state.mode!=='gray'; $('blockArea').hidden=state.mode!=='block';
  const h=FeatherTrim.host(tab?.url), web=/^https?:/.test(tab?.url||'');
  $('excluded').disabled=!FeatherTrim.domain(h); $('excluded').checked=FeatherTrim.matches(h,state.excluded);
  $('reader').disabled=!state.server||!state.token||!web; $('reload').disabled=!web; $('restoreAll').disabled=!web||!state.enabled;
  if(state.enabled&&compression()&&(!state.server||!state.token))status('Set up your server to compress images.');
  else if(FeatherTrim.matches(h,state.excluded)||h&&h===FeatherTrim.host(state.server))status('Data saving excluded on this site.');
  else if(state.only.length&&!FeatherTrim.matches(h,state.only))status('Site not on the allowlist.');
  else if(state.enabled&&compression()&&proxyPaused)status('Proxy busy · originals until reload.');
  else if(state.enabled&&compression()&&state.coverage==='public'&&!state.cdnDomains.length)status('No public CDNs configured. Using Extended.');
  else status(state.enabled?'Active · reload to apply.':'Paused.');
}
async function save(key) {
  if(busy){render();return;}
  busy=true;
  try {
    const next={...state};
    if(key==='excluded'){
      const h=FeatherTrim.host(tab?.url);
      next.excluded=$('excluded').checked?[...state.excluded,h]:state.excluded.filter(x=>!(h===x||h.endsWith('.'+x)));
    } else if(key==='mode')next.mode=$('mode').querySelector('input:checked')?.value||state.mode;
    else next[key]=$(key).type==='checkbox'?$(key).checked:$(key).value;
    if(key==='profile'){
      if(next.profile!=='extreme'&&next.mode==='block'&&state.profile==='extreme')next.mode='compress';
      if(next.profile==='extreme')Object.assign(next,{mode:'block',preserve:true,media:true,fonts:true});
      else if(next.profile==='saving')Object.assign(next,{media:true,fonts:false});
      else if(['light','balanced'].includes(next.profile))Object.assign(next,{media:false,fonts:false});
    }
    state=(await call('save',{settings:next})).settings; proxyPaused=false;render();
  } catch(e){render();status(e.message,true);} finally{busy=false;}
}
async function init(){
  [tab]=await api.tabs.query({active:true,currentWindow:true});
  const r=await call('get',{tabId:tab?.id});state=r.settings;proxyPaused=r.proxyPaused;render();showStats(r.stats);showDomains(r.domains);
  const refreshDomains=async()=>{const r=await call('get',{tabId:tab?.id});proxyPaused=r.proxyPaused;render();showStats(r.stats);showDomains(r.domains);};
  $('domainDetails').addEventListener('toggle',()=>{if($('domainDetails').open)void refreshDomains().catch(e=>status(e.message,true));});
  $('refreshDomains').addEventListener('click',()=>run($('refreshDomains'),refreshDomains));
  for(const k of controls)$(k).addEventListener('change',()=>save(k));
  $('mode').addEventListener('change',()=>save('mode'));
  $('exportDiagnostics').addEventListener('click',()=>run($('exportDiagnostics'),async()=>{const r=await call('get');const data={version:api.runtime.getManifest().version,apiVersion:12,coverage:r.settings.coverage,mode:r.settings.mode,counters:FeatherTrim.anonymousStats(r.stats)};const url=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='feathertrim-diagnostics.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}));
  $('reset').addEventListener('click',()=>{if(confirm('Reset counters? Browser cache and settings will be kept.'))run($('reset'),async()=>{await call('reset');showStats(FeatherTrim.empty);showDomains();});});
  $('restoreAll').addEventListener('click',()=>run($('restoreAll'),async()=>{await api.tabs.sendMessage(tab.id,{type:'restore-all'});status('Restore requested in reachable pages and frames.');}));
  $('reload').addEventListener('click',()=>run($('reload'),async()=>{await api.tabs.reload(tab.id);window.close();}));
  $('options').addEventListener('click',()=>api.runtime.openOptionsPage());
  $('reader').addEventListener('click',()=>api.tabs.create({url:api.runtime.getURL('reader.html')+'#'+encodeURIComponent(tab.url)}));
  api.storage.onChanged.addListener((c,area)=>{if(area==='local'&&c.stats)showStats({...FeatherTrim.empty,...c.stats.newValue});});
}
init().catch(e=>status(e.message,true));
