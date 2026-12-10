'use strict';
// Native Node test: exercise the background handlers with a minimal WebExtensions mock.
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const handlers={};
const on=name=>({addListener:fn=>{handlers[name]=fn;}});
let rejectStorage=false,rejectStatsRead=false,rejectStatsWrite=false;
const db={settings:{coverage:'extended',cdnDomains:['cdn.example.com'],enabled:true,mode:'compress',server:'https://example.com/feathertrim/index.php',token:'a'.repeat(64)}};
const chrome={runtime:{getURL:p=>'chrome-extension://test/'+p,onInstalled:on('installed'),onStartup:on('startup'),onMessage:on('message')},tabs:{onRemoved:on('removed'),onUpdated:on('updated')},webRequest:{onBeforeRequest:on('before'),onBeforeRedirect:on('redirect'),onHeadersReceived:on('headers'),onCompleted:on('completed'),onErrorOccurred:on('error')},storage:{local:{get:async k=>{if(k==='stats'&&rejectStatsRead){rejectStatsRead=false;throw Error('Stats read unavailable');}return {[k]:db[k]};},set:async o=>{if(o.stats&&rejectStatsWrite){rejectStatsWrite=false;throw Error('Stats write unavailable');}if(rejectStorage&&o.settings)throw Error('Storage unavailable');Object.assign(db,o);}}}};
let dynamicRules=[], sessionRules=[], rejectRegex=false;
const notices=[];chrome.tabs.sendMessage=async(tab,msg,target)=>{notices.push({tab,msg,target});};
chrome.declarativeNetRequest={
 getDynamicRules:async()=>dynamicRules,
 isRegexSupported:async()=>({isSupported:!rejectRegex,reason:rejectRegex?'memoryLimitExceeded':undefined}),
 updateDynamicRules:async({removeRuleIds,addRules})=>{dynamicRules=[...dynamicRules.filter(r=>!removeRuleIds.includes(r.id)),...addRules];},
 getSessionRules:async()=>sessionRules,
 updateSessionRules:async({removeRuleIds=[],addRules=[]})=>{sessionRules=[...sessionRules.filter(r=>!removeRuleIds.includes(r.id)),...addRules];}
};
chrome.action={setBadgeText:async()=>{},setBadgeBackgroundColor:async()=>{}};
let response=new Response(new Uint8Array(100),{headers:{'X-FeatherTrim-Original':'1000','X-FeatherTrim-Result':'100','Content-Type':'image/webp'}});
let lastFetch;
const ctx=vm.createContext({chrome,console,URL,AbortSignal,TextEncoder,TextDecoder,setTimeout,clearTimeout,fetch:async(url,opts)=>{lastFetch={url,opts};return response;}});
for(const f of ['core.js','background.js'])vm.runInContext(fs.readFileSync('extension/'+f,'utf8'),ctx);
const message=m=>new Promise(resolve=>handlers.message(m,{url:'chrome-extension://test/options.html'},resolve));
(async()=>{
 dynamicRules=[{id:40,action:{type:'redirect',redirect:{regexSubstitution:'obsolete-rule'}}}];
 await handlers.installed();assert.equal(db.settings.coverage,'extended');assert.equal(db.settings.cdnDomains[0],'cdn.example.com');assert(dynamicRules.length>1);assert(!dynamicRules.some(r=>r.id===40));
 // Regression: legacy response-header modifications are removed even if new DNR
 // regex validation fails. Existing safe rules and settings are not discarded.
 const oldSafe=dynamicRules.slice(),oldSettings=JSON.stringify(db.settings);
 const legacy={id:999,action:{type:'modifyHeaders',responseHeaders:[{header:'Content-Security-Policy',operation:'remove'}]},condition:{regexFilter:'^https:'}};
 const oldAllow={id:998,action:{type:'allow'},condition:{tabIds:[4]}};
 dynamicRules.push(legacy);sessionRules=[legacy,oldAllow];rejectRegex=true;
 await assert.rejects(handlers.installed(),/memoryLimitExceeded/);
 assert.deepEqual(dynamicRules,oldSafe);assert.deepEqual(sessionRules,[oldAllow]);assert.equal(JSON.stringify(db.settings),oldSettings);
 rejectRegex=false;await handlers.startup();assert(dynamicRules.every(r=>!r.action.responseHeaders?.length));sessionRules=[];
 console.log('Legacy response-header rules removed before rule validation: OK (mock)');
 // A future rule-generator regression must fail before installing unsafe rules.
 const safeBefore=JSON.stringify(dynamicRules),settingsBefore=JSON.stringify(db.settings);
 const originalRules=vm.runInContext('FeatherTrim.rules',ctx);
 vm.runInContext(`FeatherTrim.rules=()=>[{id:999,action:{type:'modifyHeaders',responseHeaders:[{header:'Content-Security-Policy',operation:'remove'}]},condition:{regexFilter:'^https:'}}]`,ctx);
 const unsafe=await message({type:'save',settings:{...db.settings,coverage:'standard'}});
 assert.equal(unsafe.ok,false);assert.match(unsafe.error,/Response-header modification is forbidden/);
 assert.equal(JSON.stringify(dynamicRules),safeBefore);assert.equal(JSON.stringify(db.settings),settingsBefore);
 vm.runInContext('FeatherTrim',ctx).rules=originalRules;
 console.log('Unsafe generated response-header rules rejected before installation: OK (mock)');
 const before=lastFetch;let denied=await message({type:'purge',server:'https://other.example.net/index.php',token:db.settings.token});assert.equal(denied.ok,false);assert.equal(lastFetch,before);assert.match(denied.error,/Unknown operation/);
 const url='https://cdn.example.net/photo.jpg';
 let r=await message({type:'image-test',url});assert.equal(r.ok,true);assert.equal(r.original,1000);assert.equal(r.received,100);assert.equal(r.mime,'image/webp');assert.equal(r.cache,undefined);assert.equal(lastFetch.opts.cache,'no-store');assert.equal(lastFetch.opts.credentials,'omit');assert.equal(lastFetch.opts.redirect,'error');assert.equal(lastFetch.opts.headers['X-FeatherTrim-Token'],'a'.repeat(64));assert.equal(db.stats,undefined);
 response=new Response(JSON.stringify({error:'Origin unavailable'}),{status:502});r=await message({type:'image-test',url});assert.equal(r.ok,false);assert.match(r.error,/HTTP 502/);
 response=new Response(new Uint8Array(101),{headers:{'X-FeatherTrim-Original':'1000','X-FeatherTrim-Result':'100','Content-Type':'image/webp'}});r=await message({type:'image-test',url});assert.equal(r.ok,false);assert.match(r.error,/size mismatch/);
 const proxy=lastFetch.url;
 handlers.redirect({requestId:'paired',redirectUrl:proxy});
 handlers.before({requestId:'paired',url:proxy});
 handlers.completed({requestId:'paired',url:proxy,statusCode:200,responseHeaders:[{name:'X-FeatherTrim-Original',value:'1000'},{name:'X-FeatherTrim-Result',value:'100'}]});
 handlers.completed({url:proxy,statusCode:200,responseHeaders:[{name:'X-FeatherTrim-Original',value:'100'},{name:'X-FeatherTrim-Result',value:'100'}]});
 handlers.completed({url:proxy,statusCode:200,fromCache:true});
 handlers.completed({url:proxy,statusCode:401});
 handlers.completed({url:proxy,statusCode:200});
 handlers.error({url:proxy});
 handlers.completed({url:'https://other.example.net/photo.jpg',statusCode:200,tabId:1,method:'GET'});
 handlers.completed({url:'https://other.example.net/photo.jpg?token=abc',statusCode:200,tabId:1,method:'GET'});
 handlers.completed({url:proxy,statusCode:429});
 handlers.completed({url:proxy,statusCode:413});
 r=await message({type:'get',tabId:1});assert.equal(r.domains.length,1);assert.equal(r.domains[0].host,'other.example.net');assert.equal(r.domains[0].reasons.direct,1);assert.equal(r.domains[0].reasons['query-policy'],1);assert(!JSON.stringify(r.domains).includes('token=abc'));assert.equal(r.stats.attempted,1);assert.equal(r.stats.original,1100);assert.equal(r.stats.received,200);assert.equal(r.stats.compressed,1);assert.equal(r.stats.unchanged,1);assert.equal(r.stats.unchangedFormat,1);assert.equal(r.stats.cached,1);assert.equal(r.stats.errors,4);assert.equal(r.stats.rateLimited,1);assert.equal(r.stats.tooLarge,1);assert.equal(r.stats.direct,1);assert.equal(r.stats.skipped,1);assert.equal(r.stats.missingHeaders,1);
 handlers.headers({requestId:'orb',url:proxy,statusCode:502,responseHeaders:[{name:'X-FeatherTrim-Error',value:'upstream-http-403'}]});
 handlers.error({requestId:'orb',url:proxy,error:'net::ERR_BLOCKED_BY_ORB'});
 handlers.completed({requestId:'success',url:proxy,statusCode:200,responseHeaders:[{name:'X-FeatherTrim-Original',value:'1000'},{name:'X-FeatherTrim-Result',value:'100'},{name:'X-FeatherTrim-Reason',value:'compressed'}]});
 r=await message({type:'get'});assert.equal(r.stats.lastHttp,200);assert.equal(r.stats.lastErrorHttp,502);assert.equal(r.stats.lastErrorReason,'upstream-http-403');assert.equal(r.stats.lastNetworkError,'net::ERR_BLOCKED_BY_ORB');assert.equal(r.stats.errors,5);assert.equal(r.stats.trackedRedirects,1);assert.equal(r.stats.settledRedirects,1);assert.equal(r.stats.proxyStarts,1);assert.equal(r.stats.excludedParameters,1);
 handlers.redirect({requestId:'cancel',redirectUrl:proxy});handlers.error({requestId:'cancel',url:'https://cdn.example.net/photo.jpg',error:'net::ERR_ABORTED'});
 handlers.redirect({requestId:'other',redirectUrl:proxy});handlers.completed({requestId:'other',url:'https://cdn.example.net/photo.jpg',statusCode:200,tabId:1});
 handlers.redirect({requestId:'pending',redirectUrl:proxy});
 handlers.redirect({requestId:'proxy-cancel',redirectUrl:proxy});handlers.error({requestId:'proxy-cancel',url:proxy,error:'NS_BINDING_ABORTED'});
 r=await message({type:'get'});assert.equal(r.stats.trackedRedirects,5);assert.equal(r.stats.settledRedirects,4);assert.equal(r.stats.otherRedirectOutcomes,2);assert.equal(r.stats.cancelled,2);assert.equal(r.stats.errors,5);assert.equal(r.stats.unpairedProxyOutcomes,9);
 assert.equal(vm.runInContext('FeatherTrim.anonymousStats({trackedRedirects:5,settledRedirects:4}).unobservedRedirects',ctx),1);
 handlers.redirect({requestId:'hosting-limit',redirectUrl:proxy});handlers.headers({requestId:'hosting-limit',url:proxy,statusCode:509,responseHeaders:[]});handlers.error({requestId:'hosting-limit',url:proxy,error:'net::ERR_BLOCKED_BY_ORB'});
 r=await message({type:'get'});assert.equal(r.stats.lastErrorHttp,509);assert.equal(r.stats.lastErrorReason,'http-509');assert.equal(r.stats.errors,6);assert.equal(r.stats.settledRedirects,5);
 const anonReasons=vm.runInContext('FeatherTrim.anonymousStats({excludedSyntax:8,excludedEncoding:3,excludedParameters:24,requestId:"private",domains:["example.com"]})',ctx);assert.equal(anonReasons.excludedSyntax,8);assert.equal(anonReasons.excludedEncoding,3);assert.equal(anonReasons.excludedParameters,24);assert(!JSON.stringify(anonReasons).includes('private'));assert(!JSON.stringify(anonReasons).includes('example.com'));
 const countBefore=r.stats.compressed;
 const successEvent={url:proxy,statusCode:200,responseHeaders:[{name:'X-FeatherTrim-Original',value:'1000'},{name:'X-FeatherTrim-Result',value:'100'}]};
 handlers.completed({...successEvent,requestId:'read-fail'});rejectStatsRead=true;
 assert.equal((await message({type:'get'})).ok,false);assert.equal((await message({type:'get'})).stats.compressed,countBefore+1);
 handlers.completed({...successEvent,requestId:'write-fail'});rejectStatsWrite=true;
 assert.equal((await message({type:'get'})).ok,false);assert.equal((await message({type:'get'})).stats.compressed,countBefore+2);
 rejectStatsWrite=true;assert.equal((await message({type:'reset'})).ok,false);assert.equal((await message({type:'get'})).stats.compressed,countBefore+2);
 await message({type:'reset'});r=await message({type:'get',tabId:1});assert.equal(r.domains.length,0);assert.equal(r.stats.attempted,0);assert.equal(r.stats.original,0);assert.equal(r.stats.errors,0);
 response=new Response('x'.repeat(1000001));r=await message({type:'check'});assert.equal(r.ok,false);assert.match(r.error,/Response too large/);
 const baseline={...db.settings};
 const pageMessage=(m,url='https://news.example.org/article')=>new Promise(resolve=>handlers.message(m,{url,tab:{id:5}},resolve));
 let allowed=await pageMessage({type:'allow',url:'https://cdn.example.net/photo.jpg',fallback:true});assert.equal(allowed.ok,true);assert.equal(sessionRules.length,1);
 for(const source of ['https://cdn.example.net/photo.jpg?token=secret','https://example.com/feathertrim/index.php','https://foo.local/photo.jpg']){const denied=await pageMessage({type:'allow',url:source,fallback:true});assert.equal(denied.ok,false);}
 assert.equal((await pageMessage({type:'allow',url:'https://cdn.example.net/photo.jpg'})).ok,false);
 assert.equal(sessionRules.length,1);
 const anon=vm.runInContext(`FeatherTrim.anonymousStats({original:100,received:20,lastReason:'private.example',lastNetworkError:'private.example',token:'secret',domains:['example.com']})`,ctx);assert.equal(anon.original,100);assert.equal(anon.received,20);assert(!JSON.stringify(anon).includes('example'));assert(!JSON.stringify(anon).includes('secret'));assert.equal(anon.lastReason,undefined);

 for(const coverage of ['standard','extended','public']){
  const requested={...baseline,coverage,cdnDomains:['cdn.example.com']};
  const saved=await message({type:'save',settings:requested});assert.equal(saved.ok,true);assert.equal(saved.settings.coverage,coverage);
  assert.deepEqual(JSON.parse(JSON.stringify((await message({type:'get'})).settings)),JSON.parse(JSON.stringify(saved.settings)));
  assert(dynamicRules.length>1);assert(dynamicRules.some(rule=>rule.action.type==='redirect'));
 }
 const previous=dynamicRules;rejectRegex=true;
 r=await message({type:'save',settings:{...baseline,coverage:'standard'}});assert.equal(r.ok,false);assert.match(r.error,/memoryLimitExceeded/);assert.equal(dynamicRules,previous);assert.equal((await message({type:'get'})).settings.coverage,'public');
 rejectRegex=false;
 rejectStorage=true;const rollbackBefore=JSON.stringify(dynamicRules);r=await message({type:'save',settings:{...baseline,coverage:'standard'}});assert.equal(r.ok,false);assert.match(r.error,/previous rules restored/);assert.equal(JSON.stringify(dynamicRules),rollbackBefore);assert.equal((await message({type:'get'})).settings.coverage,'public');rejectStorage=false;
 // Correlated terminal signals target only the original document/candidate.
 const actual='https://cdn.example.net/photo.jpg', dest=proxy;
 const frame={tabId:8,frameId:2,documentId:'doc-a',initiator:'https://news.example.org',method:'GET'};
 const redirect=(id,source=actual,extra={})=>handlers.redirect({...frame,requestId:id,url:source,redirectUrl:dest,...extra});
 redirect('recovery');handlers.error({...frame,requestId:'recovery',url:actual,error:'net::ERR_ABORTED'});
 await message({type:'get'});assert.equal(notices.length,1);assert.equal(notices[0].msg.url,actual);assert.equal(notices[0].target.documentId,'doc-a');assert.equal(notices[0].tab,8);
 handlers.error({...frame,requestId:'unrelated',url:actual,error:'net::ERR_ABORTED'});
 redirect('wrong-frame');handlers.error({...frame,frameId:3,requestId:'wrong-frame',url:actual,error:'net::ERR_ABORTED'});
 redirect('wrong-document');handlers.error({...frame,documentId:'doc-b',requestId:'wrong-document',url:actual,error:'net::ERR_ABORTED'});
 redirect('private','https://cdn.example.net/photo.jpg?token=secret');handlers.error({...frame,requestId:'private',url:dest,error:'net::ERR_ABORTED'});
 await message({type:'get'});assert.equal(notices.length,1);
 // No pause for ordinary upstream errors; 3 paired 509s pause only tab 8.
 redirect('upstream');handlers.completed({...frame,requestId:'upstream',url:dest,statusCode:502});
 for(let i=0;i<2;i++){redirect('capacity-'+i);handlers.completed({...frame,requestId:'capacity-'+i,url:dest,statusCode:509});}
 r=await message({type:'get',tabId:8});assert.equal(r.proxyPaused,false);
 redirect('capacity-2');handlers.headers({...frame,requestId:'capacity-2',url:dest,statusCode:509,responseHeaders:[]});handlers.error({...frame,requestId:'capacity-2',url:dest,error:'net::ERR_BLOCKED_BY_ORB'});
 r=await message({type:'get',tabId:8});assert.equal(r.proxyPaused,true);assert.equal(r.stats.proxyPauses,1);
 const pause=sessionRules.find(x=>x.priority===90);assert.equal(pause.action.type,'allow');assert.equal(pause.condition.tabIds[0],8);assert.equal(pause.condition.resourceTypes[0],'image');assert.equal(pause.condition.excludedRequestDomains[0],'example.com');
 assert.equal((await message({type:'get',tabId:9})).proxyPaused,false);
 redirect('capacity-3');handlers.completed({...frame,requestId:'capacity-3',url:dest,statusCode:509});
 assert.equal((await message({type:'get',tabId:8})).stats.proxyPauses,1);
 const network=await pageMessage({type:'allow',url:actual,fallback:true,fromNetwork:true});assert.equal(network.ok,true);assert.equal((await message({type:'get'})).stats.networkFallback,1);
 handlers.updated(8,{status:'loading'});assert.equal((await message({type:'get',tabId:8})).proxyPaused,false);
 for(let i=0;i<3;i++)redirect('old-'+i);handlers.updated(8,{status:'loading'});for(let i=0;i<3;i++)handlers.completed({...frame,requestId:'old-'+i,url:dest,statusCode:509});assert.equal((await message({type:'get',tabId:8})).proxyPaused,false);
 console.log('Correlated frame recovery, private bypass, capacity pause, navigation reset: OK');
 r=await message({type:'save',settings:{enabled:true,mode:'block',preserve:true,click:true}});assert.equal(r.ok,true);assert.equal(dynamicRules.length,1);
 console.log('Background image diagnostics and save through messaging (mocked WebExtensions): OK');
})().catch(e=>{console.error(e);process.exitCode=1;});
