'use strict';
if(typeof importScripts==='function')importScripts('core.js');
const api=globalThis.browser||chrome;
let queue=Promise.resolve();
const serial=fn=>{const p=queue.then(fn);queue=p.catch(()=>console.warn('FeatherTrim background operation failed'));return p;};
let currentSettings;
const settings=async()=>currentSettings??=FeatherTrim.normalize((await api.storage.local.get('settings')).settings);
let pending={},flushTimer=null;
const latestKeys=new Set(['lastHttp','lastNetworkError','lastReason','lastErrorHttp','lastErrorReason']);
// Volatile, bounded diagnosis for the current tab: no paths, queries,
// persistent browsing history, or telemetry. Cleared on navigation/reset.
const tabDomains=new Map();
// Error response metadata only; bounded and never persisted.
const responseErrors=new Map();
const redirects=new Map();
const MAX_TRACKED=1024;
// A short burst of capacity failures pauses compression in the affected tab
// until navigation/settings change. Session rules survive worker suspension.
const capacityFailures=new Map();
function signalFailure(s,d,tracked){
 if(!tracked||!Number.isInteger(d.tabId)||d.tabId<0||!Number.isInteger(d.frameId)||d.frameId<0)return;
 // Use the original event URL, not a decoded nested query string.
 if(tracked.tabId!==d.tabId||tracked.frameId!==d.frameId||tracked.prefix!==s.server+'?op=image&')return;
 if(tracked.documentId&&d.documentId&&tracked.documentId!==d.documentId)return;
 const url=tracked.source;
 if(!url||(!isProxy(s,d.url)&&d.url!==url)||!inScope(s,{...d,url})||!FeatherTrim.imageScope(url,s.coverage,s.cdnDomains))return;
 const documentId=tracked.documentId||d.documentId;const target=documentId?{documentId}:{frameId:d.frameId};
 // Never await a content-script response from the serialized worker queue.
 void api.tabs.sendMessage(d.tabId,{type:'image-terminal',url},target).catch(()=>{});
}
async function capacityFailure(s,d,status,tracked){
 if(!tracked?.source||tracked.tabId!==d.tabId||tracked.prefix!==s.server+'?op=image&'||![429,503,509].includes(status)||!isProxy(s,d.url)||!s.enabled||!['compress','gray'].includes(s.mode)||!Number.isInteger(d.tabId)||d.tabId<0)return;
 if(!inScope(s,{...d,url:tracked.source})||!FeatherTrim.imageScope(tracked.source,s.coverage,s.cdnDomains))return;
 const now=Date.now(),tab=d.tabId;
 let history=(capacityFailures.get(tab)||[]).filter(t=>now-t<30000);
 history.push(now);if(!capacityFailures.has(tab)&&capacityFailures.size>=64)capacityFailures.delete(capacityFailures.keys().next().value);
 capacityFailures.set(tab,history.slice(-3));if(history.length<3)return;
 const rules=await api.declarativeNetRequest.getSessionRules();
 if(rules.some(r=>r.priority===90&&r.condition.tabIds?.includes(tab)))return;
 // Do not suppress the token/header rule on the proxy itself, or other resource types.
 if(rules.length>=500)return;
 const used=new Set(rules.map(r=>r.id));let id=100;while(used.has(id))id++;
 await api.declarativeNetRequest.updateSessionRules({addRules:[{id,priority:90,action:{type:'allow'},condition:{tabIds:[tab],resourceTypes:['image'],requestMethods:['get'],regexFilter:'^https?://',excludedRequestDomains:[FeatherTrim.host(s.server)]}}]});
 add({proxyPauses:1});
}

function trackRedirect(d,prefix){
 if(typeof d.requestId!=='string')return;
 const previous=redirects.get(d.requestId);
 if(!previous&&redirects.size>=MAX_TRACKED)redirects.delete(redirects.keys().next().value);
 // Original candidate retained only while this request is tracked, never exported.
 redirects.set(d.requestId,{prefix,count:(previous?.count||0)+1,source:previous?.source||(typeof d.url==='string'&&d.url.length<=1800?d.url:undefined),tabId:d.tabId,frameId:d.frameId,documentId:d.documentId});
}
function settleRedirect(d,proxy){
 const tracked=redirects.get(d.requestId);redirects.delete(d.requestId);
 if(tracked)add({settledRedirects:tracked.count,...(!proxy?{otherRedirectOutcomes:tracked.count}:{})});
 else if(proxy)add({unpairedProxyOutcomes:1});
}
const cancelledError=error=>['net::ERR_ABORTED','NS_BINDING_ABORTED','NS_ERROR_ABORT'].includes(error);
function recordDomain(tabId,url,reason){
 if(!Number.isInteger(tabId)||tabId<0)return;
 const host=FeatherTrim.host(url);if(!FeatherTrim.domain(host))return;
 if(!tabDomains.has(tabId)){
  if(tabDomains.size>=16)tabDomains.delete(tabDomains.keys().next().value);
  tabDomains.set(tabId,new Map());
 }
 const domains=tabDomains.get(tabId);
 if(!domains.has(host)&&domains.size>=32)return;
 const counts=domains.get(host)||{};counts[reason]=(counts[reason]||0)+1;domains.set(host,counts);
}
function domainSummary(tabId){
 return [...(tabDomains.get(tabId)||new Map())].map(([host,reasons])=>({host,reasons,total:Object.values(reasons).reduce((a,b)=>a+b,0)})).sort((a,b)=>b.total-a.total).slice(0,8);
}
const proxySource=url=>{const i=url.indexOf('&src=');return i<0?'':url.slice(i+5);};
async function flushStats(){
 if(flushTimer!==null){clearTimeout(flushTimer);flushTimer=null;}
 if(!Object.keys(pending).length)return;
 const delta=pending;pending={};
 try{const s={...FeatherTrim.empty,...(await api.storage.local.get('stats')).stats};for(const [k,v] of Object.entries(delta))s[k]=latestKeys.has(k)?v:s[k]+v;await api.storage.local.set({stats:s});}
 catch(e){for(const [k,v] of Object.entries(delta))if(latestKeys.has(k)){if(!(k in pending))pending[k]=v;}else pending[k]=(pending[k]||0)+v;throw e;}
}
const stats=async()=>{await flushStats();return {...FeatherTrim.empty,...(await api.storage.local.get('stats')).stats};};
function add(delta,lastHttp,reason,networkError){
 for(const [k,v] of Object.entries(delta))if(k in FeatherTrim.empty&&Number.isSafeInteger(v)&&v>=0)pending[k]=(pending[k]||0)+v;
 if(Number.isInteger(lastHttp)&&lastHttp>=0&&lastHttp<=599)pending.lastHttp=lastHttp;
 if(!delta.errors&&typeof reason==='string'&&/^[a-z0-9-]{1,40}$/.test(reason))pending.lastReason=reason;
 if(delta.errors){pending.lastErrorHttp=Number.isInteger(lastHttp)?lastHttp:0;pending.lastErrorReason=typeof reason==='string'&&/^[a-z0-9-]{1,40}$/.test(reason)?reason:'network-error';}
 if(typeof networkError==='string')pending.lastNetworkError=/^(?:net::ERR_[A-Z0-9_]+|NS_ERROR_[A-Z0-9_]+|NS_BINDING_[A-Z0-9_]+)$/.test(networkError)?networkError:'network-error';
 if(flushTimer===null)flushTimer=setTimeout(()=>{serial(flushStats);},250);
}
async function clearOverrides(tabId){if(tabId===undefined)capacityFailures.clear();else capacityFailures.delete(tabId);for(const r of redirects.values())if(tabId===undefined||r.tabId===tabId)delete r.source;const rules=await api.declarativeNetRequest.getSessionRules();const ids=rules.filter(r=>tabId===undefined||r.condition.tabIds?.includes(tabId)).map(r=>r.id);if(ids.length)await api.declarativeNetRequest.updateSessionRules({removeRuleIds:ids});}
async function apply(s){
 const old=await api.declarativeNetRequest.getDynamicRules(),next=FeatherTrim.rules(s);
 // Defense in depth: generated rules must never modify response headers.
 if(next.some(r=>r.action?.responseHeaders?.length))throw Error('Response-header modification is forbidden.');
 const checks=await Promise.all(next.map(r=>api.declarativeNetRequest.isRegexSupported({regex:r.condition.regexFilter,isCaseSensitive:false,requireCapturing:r.action.type==='redirect'&&!!r.action.redirect.regexSubstitution})));
 const bad=checks.findIndex(r=>!r.isSupported);
 if(bad>=0)throw Error(`Rule ${next[bad].id} not supported by the browser (${checks[bad].reason||'reason unavailable'}). Change coverage or update the browser.`);
 await api.declarativeNetRequest.updateDynamicRules({removeRuleIds:old.map(r=>r.id),addRules:next});
 try{await api.action.setBadgeText({text:s.enabled?'ON':''});await api.action.setBadgeBackgroundColor({color:'#16543e'});}catch(e){console.warn('Badge update failed');}}
// FeatherTrim never modifies response headers. Dynamic rules can survive upgrades;
// remove legacy response-header rules before reading settings or validating new rules.
async function removeLegacyResponseRules(){
 const dnr=api.declarativeNetRequest;
 const ids=rules=>rules.filter(r=>r.action?.type==='modifyHeaders'&&r.action.responseHeaders?.length).map(r=>r.id);
 const dynamic=ids(await dnr.getDynamicRules());
 if(dynamic.length)await dnr.updateDynamicRules({removeRuleIds:dynamic,addRules:[]});
 const session=ids(await dnr.getSessionRules());
 if(session.length)await dnr.updateSessionRules({removeRuleIds:session});
}
const init=()=>serial(async()=>{await removeLegacyResponseRules();const s=await settings();await apply(s);await api.storage.local.set({settings:s});});
api.runtime.onInstalled.addListener(init);api.runtime.onStartup.addListener(init);
api.tabs.onRemoved.addListener(id=>{serial(async()=>{tabDomains.delete(id);await clearOverrides(id);});});
api.tabs.onUpdated.addListener((id,change)=>{if(change.status==='loading')serial(async()=>{tabDomains.delete(id);await clearOverrides(id);});});
function isPage(sender){return !!sender.tab&&/^https?:/.test(sender.url||'');}
async function allow(tabId,url){const u=new URL(url);if(!['http:','https:'].includes(u.protocol)||u.href.length>1800)throw Error('Unsupported URL');u.hash='';const regex='^'+FeatherTrim.esc(u.href)+'$';const check=await api.declarativeNetRequest.isRegexSupported({regex,isCaseSensitive:true});if(!check.isSupported)throw Error('URL too complex');const rules=await api.declarativeNetRequest.getSessionRules();if(rules.some(r=>r.condition.tabIds?.includes(tabId)&&r.condition.regexFilter===regex))return;let id=100;const used=new Set(rules.map(r=>r.id));while(used.has(id))id++;if(rules.length>=500)throw Error('Too many temporary exceptions: reload the page');await api.declarativeNetRequest.updateSessionRules({addRules:[{id,priority:100,action:{type:'allow'},condition:{tabIds:[tabId],resourceTypes:['image'],regexFilter:regex,isUrlFilterCaseSensitive:true}}]});}
// Enforce byte limits while receiving JSON, not after buffering the entire body.
async function readJson(r,max){
 const reader=r.body?.getReader();if(!reader)throw Error('Empty response');
 const decoder=new TextDecoder();let text='',length=0;
 try{while(true){const {done,value}=await reader.read();if(done)break;length+=value.byteLength;if(length>max)throw Error('Response too large');text+=decoder.decode(value,{stream:true});}text+=decoder.decode();}
 finally{await reader.cancel().catch(()=>{});}
 return {data:JSON.parse(text),length};
}
async function imageTest(s,source){
 const url=FeatherTrim.imageRequest(s,source);
 const r=await fetch(url,{headers:{'X-FeatherTrim-Token':s.token},credentials:'omit',cache:'no-store',redirect:'error',signal:AbortSignal.timeout(25000)});
 if(!r.ok){let msg='';try{const {data}=await readJson(r,16384);if(typeof data.error==='string')msg=' · '+data.error.slice(0,200);}catch{}throw Error(`Server HTTP ${r.status}${msg}`);}
 const sizes=FeatherTrim.imageSizes(r.headers.get('X-FeatherTrim-Original'),r.headers.get('X-FeatherTrim-Result'));
 const mime=(r.headers.get('Content-Type')||'').split(';')[0];
 if(!sizes||!/^image\/(jpeg|png|webp|avif|gif)$/.test(mime))throw Error('Response lacks valid image headers.');
 if(sizes.received>32*1024*1024)throw Error('Response too large for the test.');
 const reader=r.body?.getReader();if(!reader)throw Error('Empty response');let length=0;
 try{while(true){const {done,value}=await reader.read();if(done)break;length+=value.byteLength;if(length>sizes.received)throw Error('Response size mismatch.');}}finally{await reader.cancel().catch(()=>{});}
 if(length!==sizes.received)throw Error('Response size mismatch.');
 return {...sizes,mime,reason:r.headers.get('X-FeatherTrim-Reason')||'—'};
}
async function serverCall(s,op,source){if(!s.server||!s.token)throw Error('Set up the HTTPS server and token first');const url=new URL(s.server);url.searchParams.set('op',op);if(source)url.searchParams.set('url',source);const r=await fetch(url,{headers:{'X-FeatherTrim-Token':s.token},credentials:'omit',cache:'no-store',redirect:'error',signal:AbortSignal.timeout(25000)});if(!r.ok)throw Error(`Server HTTP ${r.status}`);return readJson(r,1000000);}
api.runtime.onMessage.addListener((m,sender,reply)=>{
 if(!m||typeof m.type!=='string')return false;
 const page=isPage(sender);const trusted=typeof sender.url==='string'&&sender.url.startsWith(api.runtime.getURL(''));
 if(!page&&!trusted)return false;
 if(page&&!['page','allow','csp'].includes(m.type))return false;
 serial(async()=>{
  const s=await settings();
  switch(m.type){
   case 'get':return {settings:s,stats:await stats(),domains:domainSummary(m.tabId),proxyPaused:Number.isInteger(m.tabId)&&(await api.declarativeNetRequest.getSessionRules()).some(r=>r.priority===90&&r.condition.tabIds?.includes(m.tabId))};
   case 'page':{const h=FeatherTrim.host(sender.url);return {active:s.enabled&&!FeatherTrim.matches(h,[...s.excluded,...FeatherTrim.localDomains,FeatherTrim.host(s.server)])&&(!s.only.length||FeatherTrim.matches(h,s.only)),mode:s.mode,coverage:s.coverage,cdnDomains:s.cdnDomains,grayDisplay:s.grayDisplay,preserve:s.preserve,click:s.click,proxyHost:FeatherTrim.host(s.server),proxyReady:!!(s.server&&s.token),excluded:[...s.excluded,...FeatherTrim.localDomains]};}
   case 'save':{const next=FeatherTrim.normalize(m.settings);await apply(next);try{await clearOverrides();await api.storage.local.set({settings:next});}catch(e){try{await apply(s);}catch{throw Error('Settings rollback failed. Disable and reload the extension.');}throw Error('Settings not saved; previous rules restored.');}currentSettings=next;return {settings:next};}
   case 'reset':await api.storage.local.set({stats:{...FeatherTrim.empty}});if(flushTimer!==null)clearTimeout(flushTimer);flushTimer=null;pending={};tabDomains.clear();responseErrors.clear();redirects.clear();return {};
   case 'allow':if(!page||typeof m.url!=='string')throw Error('Page context and URL required');if(!s.enabled)throw Error('Data saving is paused');const origin=FeatherTrim.host(sender.url),source=FeatherTrim.host(m.url);const exclusions=[...s.excluded,...FeatherTrim.localDomains,FeatherTrim.host(s.server)];if(FeatherTrim.matches(origin,exclusions)||FeatherTrim.matches(source,exclusions)||s.only.length&&!FeatherTrim.matches(origin,s.only))throw Error('Site excluded');if(m.fallback===true){if(!['compress','gray'].includes(s.mode)||!s.server||!s.token||!FeatherTrim.imageScope(m.url,s.coverage,s.cdnDomains))throw Error('Fallback not applicable');}else if(s.mode!=='block')throw Error('Restore not applicable');await allow(sender.tab.id,m.url);if(m.fallback===true)add({fallback:1,...(m.fromNetwork===true?{networkFallback:1}:{})});return {};
   case 'csp':if(page&&s.enabled&&['compress','gray'].includes(s.mode))add({csp:1});return {};
   case 'image-test':return await imageTest(m.settings?FeatherTrim.normalize(m.settings):s,m.url);
   case 'check':return (await serverCall(m.settings?FeatherTrim.normalize(m.settings):s,'check')).data;
   case 'reader':{const {data,length}=await serverCall(s,'html',m.url);await add({html:1,htmlOriginal:Number(data.originalBytes)||0,htmlResult:length});return data;}
   default:throw Error('Unknown operation');
  }
 }).then(data=>reply({ok:true,...data}),e=>reply({ok:false,error:String(e.message||e)}));return true;
});
const filter={urls:['http://*/*','https://*/*'],types:['image']};
const isProxy=(s,url)=>!!s.server&&typeof url==='string'&&url.startsWith(s.server+'?op=image&');
const proxyEvent=(s,d)=>isProxy(s,d.url)||!!(redirects.get(d.requestId)&&d.url?.startsWith(redirects.get(d.requestId).prefix));
api.webRequest.onBeforeRedirect.addListener(d=>{
 if(d.redirectUrl===api.runtime.getURL('placeholder.svg')||d.redirectUrl===api.runtime.getURL('blank.svg'))serial(()=>add({blocked:1}));
 else serial(async()=>{const s=await settings();if(isProxy(s,d.redirectUrl)){trackRedirect(d,s.server+'?op=image&');add({attempted:1,trackedRedirects:1});}});
},filter);
api.webRequest.onBeforeRequest.addListener(d=>{if(!d.url?.includes('/index.php?op=image&'))return;serial(async()=>{if(proxyEvent(await settings(),d))add({proxyStarts:1});});},filter);
function inScope(s,d){
 if(!s.enabled||!['compress','gray'].includes(s.mode)||!s.server||!s.token||d.tabId<0||d.method&&d.method!=='GET')return false;
 const initiator=FeatherTrim.host(d.initiator||d.documentUrl||d.originUrl||'');
 const excluded=[...s.excluded,...FeatherTrim.localDomains,FeatherTrim.host(s.server)];
 return !FeatherTrim.matches(initiator,excluded)&&!FeatherTrim.matches(FeatherTrim.host(d.url),excluded)&&(!s.only.length||FeatherTrim.matches(initiator,s.only));
}
api.webRequest.onHeadersReceived.addListener(d=>{
 if(d.statusCode<400)return;
 serial(async()=>{if(!proxyEvent(await settings(),d))return;
  const reason=(d.responseHeaders||[]).find(h=>h.name.toLowerCase()==='x-feathertrim-error')?.value;
  if(responseErrors.size>=256)responseErrors.delete(responseErrors.keys().next().value);
  responseErrors.set(d.requestId,{status:d.statusCode,reason});
 });
},filter,['responseHeaders']);
api.webRequest.onCompleted.addListener(d=>{
 serial(async()=>{
  const s=await settings();
  const observedError=responseErrors.get(d.requestId);responseErrors.delete(d.requestId);
  const proxy=proxyEvent(s,d),tracked=redirects.get(d.requestId);settleRedirect(d,proxy);
  if(!proxy){
    if(inScope(s,d)){
      const decision=FeatherTrim.imageDecision(d.url,s.coverage,s.cdnDomains);
      const counter=FeatherTrim.exclusionCounters[decision.reason];
      add({[decision.scope?'direct':'skipped']:1,...(!decision.scope&&counter?{[counter]:1}:{}),...(d.fromCache?{originalCache:1}:{})});
      recordDomain(d.tabId,d.url,decision.scope?'direct':decision.reason);
    }
    return;
  }
  const record=reason=>recordDomain(d.tabId,proxySource(d.url),reason);
  const failure=observedError?.reason||'http-'+d.statusCode;
  if(d.statusCode!==200&&d.statusCode!==304){record(/^((upstream-)?http-[1-5][0-9]{2})$/.test(failure)?'error-'+failure:'errors');add({errors:1,...(d.statusCode===429?{rateLimited:1}:{}),...(d.statusCode===413?{tooLarge:1}:{})},d.statusCode,failure);signalFailure(s,d,tracked);await capacityFailure(s,d,d.statusCode,tracked);return;}
  if(d.fromCache||d.statusCode===304){record('cached');add({cached:1},d.statusCode);return;}
  const headers=Object.fromEntries((d.responseHeaders||[]).map(h=>[h.name.toLowerCase(),h.value]));
  const sizes=FeatherTrim.imageSizes(headers['x-feathertrim-original'],headers['x-feathertrim-result']);
  if(!sizes){record('missingHeaders');add({missingHeaders:1},d.statusCode);return;}
  const reason=headers['x-feathertrim-reason'];
  record(sizes.compressed?'compressed':'unchanged');
  add({...sizes,...(sizes.unchanged&&reason!=='no-gain'?{unchangedFormat:1}:{})},d.statusCode,reason);
 });
},filter,['responseHeaders']);
api.webRequest.onErrorOccurred.addListener(d=>{serial(async()=>{
 const observed=responseErrors.get(d.requestId);responseErrors.delete(d.requestId);
 const s=await settings(),proxy=proxyEvent(s,d),tracked=redirects.get(d.requestId);
 settleRedirect(d,proxy);
 if(!proxy&&!tracked)return;
 if(!observed&&cancelledError(d.error)){add({cancelled:1});recordDomain(d.tabId,proxy?proxySource(d.url):d.url,'cancelled');signalFailure(s,d,tracked);return;}
 if(!proxy)return; // A terminal event on another URL is not a proxy failure.
 const reason=observed?.reason||(observed?.status?'http-'+observed.status:'network-error');recordDomain(d.tabId,proxySource(d.url),/^((upstream-)?http-[1-5][0-9]{2})$/.test(reason)?'error-'+reason:'errors');
 const status=observed?.status||0;add({errors:1,...(status===429?{rateLimited:1}:{}),...(status===413?{tooLarge:1}:{})},status,reason,d.error);signalFailure(s,d,tracked);await capacityFailure(s,d,status,tracked);
 });},filter);
