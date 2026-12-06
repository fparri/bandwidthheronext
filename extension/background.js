'use strict';
if(typeof importScripts==='function')importScripts('core.js');
const api=globalThis.browser||chrome;
let queue=Promise.resolve();
const serial=fn=>{const p=queue.then(fn);queue=p.catch(console.error);return p;};
const settings=async()=>Hero.normalize((await api.storage.local.get('settings')).settings);
const stats=async()=>({...Hero.empty,...(await api.storage.local.get('stats')).stats});
async function add(delta){const s=await stats();for(const [k,v] of Object.entries(delta))if(k in Hero.empty&&Number.isSafeInteger(v)&&v>=0)s[k]+=v;await api.storage.local.set({stats:s});}
async function clearOverrides(tabId){const rules=await api.declarativeNetRequest.getSessionRules();const ids=rules.filter(r=>tabId===undefined||r.condition.tabIds?.includes(tabId)).map(r=>r.id);if(ids.length)await api.declarativeNetRequest.updateSessionRules({removeRuleIds:ids});}
async function apply(s){const old=await api.declarativeNetRequest.getDynamicRules();const next=Hero.rules(s);for(const r of next){const result=await api.declarativeNetRequest.isRegexSupported({regex:r.condition.regexFilter,isCaseSensitive:false,requireCapturing:r.action.type==='redirect'&&!!r.action.redirect.regexSubstitution});if(!result.isSupported)throw Error('Regola non supportata: '+result.reason);}
 await api.declarativeNetRequest.updateDynamicRules({removeRuleIds:old.map(r=>r.id),addRules:next});
 await api.action.setBadgeText({text:s.enabled?'ON':''});await api.action.setBadgeBackgroundColor({color:'#0d766e'});}
const init=()=>serial(async()=>{await apply(await settings());});
api.runtime.onInstalled.addListener(init);api.runtime.onStartup.addListener(init);
api.tabs.onRemoved.addListener(id=>{serial(()=>clearOverrides(id));});
api.tabs.onUpdated.addListener((id,change)=>{if(change.status==='loading')serial(()=>clearOverrides(id));});
function isPage(sender){return !!sender.tab&&/^https?:/.test(sender.url||'');}
async function allow(tabId,url){const u=new URL(url);if(!['http:','https:'].includes(u.protocol)||u.href.length>1800)throw Error('URL non supportato');u.hash='';const regex='^'+Hero.esc(u.href)+'$';const check=await api.declarativeNetRequest.isRegexSupported({regex,isCaseSensitive:true});if(!check.isSupported)throw Error('URL troppo complesso');const rules=await api.declarativeNetRequest.getSessionRules();if(rules.some(r=>r.condition.tabIds?.includes(tabId)&&r.condition.regexFilter===regex))return;let id=100;const used=new Set(rules.map(r=>r.id));while(used.has(id))id++;if(rules.length>=500)throw Error('Troppe eccezioni temporanee: ricarica la pagina');await api.declarativeNetRequest.updateSessionRules({addRules:[{id,priority:100,action:{type:'allow'},condition:{tabIds:[tabId],resourceTypes:['image'],regexFilter:regex,isUrlFilterCaseSensitive:true}}]});}
async function serverCall(s,op,source){if(!s.server||!s.token)throw Error('Configura prima il server HTTPS e il token');const url=new URL(s.server);url.searchParams.set('op',op);if(source)url.searchParams.set('url',source);const r=await fetch(url,{headers:{'X-Hero-Token':s.token},method:op==='purge'?'POST':'GET',credentials:'omit',cache:'no-store',redirect:'error',signal:AbortSignal.timeout(25000)});if(!r.ok)throw Error(`Server HTTP ${r.status}`);const text=await r.text();if(text.length>1000000)throw Error('Risposta troppo grande');return {data:JSON.parse(text),length:new TextEncoder().encode(text).length};}
api.runtime.onMessage.addListener((m,sender,reply)=>{
 if(!m||typeof m.type!=='string')return false;
 const page=isPage(sender);const trusted=typeof sender.url==='string'&&sender.url.startsWith(api.runtime.getURL(''));
 if(!page&&!trusted)return false;
 if(page&&!['page','allow'].includes(m.type))return false;
 serial(async()=>{
  const s=await settings();
  switch(m.type){
   case 'get':return {settings:s,stats:await stats()};
   case 'page':{const h=Hero.host(sender.url);return {active:s.enabled&&!Hero.matches(h,s.excluded)&&(!s.only.length||Hero.matches(h,s.only)),mode:s.mode,preserve:s.preserve,click:s.click,proxyHost:Hero.host(s.server),proxyReady:!!(s.server&&s.token),excluded:[...s.excluded,'localhost','local','internal','lan','home','test','invalid']};}
   case 'save':{const next=Hero.normalize(m.settings);await apply(next);await clearOverrides();await api.storage.local.set({settings:next});return {settings:next};}
   case 'reset':await api.storage.local.set({stats:{...Hero.empty}});return {};
   case 'allow':if(!page)throw Error('Solo dalla pagina');if(!s.enabled) return {};await allow(sender.tab.id,m.url);return {};
   case 'check':return (await serverCall(m.settings?Hero.normalize(m.settings):s,'check')).data;
   case 'purge':return (await serverCall(s,'purge')).data;
   case 'reader':{const {data,length}=await serverCall(s,'html',m.url);await add({html:1,htmlOriginal:Number(data.originalBytes)||0,htmlResult:length});return data;}
   default:throw Error('Operazione sconosciuta');
  }
 }).then(data=>reply({ok:true,...data}),e=>reply({ok:false,error:String(e.message||e)}));return true;
});
const filter={urls:['http://*/*','https://*/*'],types:['image']};
api.webRequest.onBeforeRedirect.addListener(d=>{if(d.redirectUrl===api.runtime.getURL('placeholder.svg')||d.redirectUrl===api.runtime.getURL('blank.svg'))serial(()=>add({blocked:1}));},filter);
api.webRequest.onCompleted.addListener(d=>{
 if(d.fromCache||d.statusCode!==200)return;
 const headers=Object.fromEntries((d.responseHeaders||[]).map(h=>[h.name.toLowerCase(),h.value]));
 if(!headers['x-hero-original']||!headers['x-hero-result'])return;
 serial(async()=>{const s=await settings();if(!s.server||!d.url.startsWith(s.server+'?op=image&'))return;const a=Number(headers['x-hero-original']),b=Number(headers['x-hero-result']);if(!Number.isSafeInteger(a)||!Number.isSafeInteger(b)||a<=0||b<=0||b>a)return;await add({original:a,received:b,compressed:Number(b<a),unchanged:Number(b===a)});});
},filter,['responseHeaders']);
