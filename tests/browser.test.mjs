// Real Chromium smoke test using only Node's native HTTP, WebSocket and process APIs.
import {spawn,execFileSync} from 'node:child_process';
import {mkdtemp,readFile,rm,realpath} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {createServer} from 'node:http';
import {createServer as createTLS} from 'node:https';
import assert from 'node:assert/strict';
const bin=process.env.CHROMIUM||'chromium';const ext=await realpath(resolve('extension'));const profile=await mkdtemp(join(tmpdir(),'feathertrim-chrome-'));
let requests=0;const fixture=createServer((req,res)=>{if(req.url==='/img.png'){requests++;res.setHeader('Content-Type','image/png');res.end(Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a0yQAAAAASUVORK5CYII=','base64'));}else{res.setHeader('Content-Type','text/html');res.end('<!doctype html><img id="image" src="/img.png" width="240" height="120" alt="test">');}});await new Promise(r=>fixture.listen(0,'127.0.0.1',r));
const originHost='origin.feathertrim.example.com',proxyHost='proxy.feathertrim.example.net';
const token='a'.repeat(64),png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a0yQAAAAASUVORK5CYII=','base64');
const origins=[],proxies=[];
const wikiHost='thumb.wikimedia.org';
const wikiAllowed=["https://thumb.wikimedia.org/wikipedia/commons/thumb/6/68/La_costa_di_Riccione.jpg/330px-La_costa_di_Riccione.jpg?utm_source=it.wikipedia.org&utm_campaign=parser&utm_content=thumbnail", "https://thumb.wikimedia.org/wikipedia/commons/thumb/d/dc/Madonna_del_mare_Riccione.jpg/250px-Madonna_del_mare_Riccione.jpg?utm_source=it.wikipedia.org&utm_campaign=parser&utm_content=thumbnail"];
wikiAllowed.push(...JSON.parse(await readFile('tests/user-url-regressions.json','utf8')).wiki);
const wikiDenied=[wikiAllowed[0]+'&token=secret',wikiAllowed[0].replace('it.wikipedia.org','private.internal')];
const allowed=['/photo.jpg?width=800&format=webp&fit=scale&v=1','/render?id=123&dpr=1.5&auto=format,compress','/still.gif','/background?width=800&fit=cover&format=jpeg','/frame-photo?id=42&v=7','/thimg/demo=/290x163/smart/https%3A//images.example.com/photo.jpg?','/thumb/https%3A%2F%2Fimages.example.com%2Fphoto.jpg','/akamai.jpg?imwidth=300&imdensity=2','/imgix?fit=fillmax&fm=webp&w=300','/photo-gedi.jpg?webp','/photo-flag.jpg?width=800&webp','/photo%27name%2Ctest%21.jpg'];
const denied=['/private-photo.jpg?token=secret','/unrecognized?format=secret','/advanced?rect=0,0,800,600','/a%2Fprivate/photo.jpg','/thumb/https%3A//127.0.0.1/photo.jpg','/photo%252F.jpg','/signed.jpg?webp&token=secret','/not-flag.jpg?webp=1','/photo%2527.jpg','/photo%26name.jpg'];
const publicAllowed=['/render?crop=16%3A9&custom=opaque-value','/thumbnail?q=tbn:ANd9GcT_example','/render?utm_source=public.news&width=800','/photo-1796714575757-8a263aa9ef04?w=500&auto=format&fit=crop&q=60&ixlib=rb-4.1.0&ixid=NHwxMjA3fDA%3D','/render?id=abc%3d%3D&width=500'];
const publicFailure='/failed-photo?custom=opaque';
const responsiveFailure='/failed-responsive.jpg?custom=opaque';
const cancelledPath='/aborted-responsive.jpg?width=200';
const lazyPath='/offscreen-lazy.jpg?width=200';
const publicDenied=['/render?width=800&access_token=secret','/render?x-amz-credential=secret','/render?format=webp&src=private','/render?foo=%26token%3Dsecret','/render?id=abc%3Ddef','/render?id=abc%3D%3D%3D','/render?id=abc%3D&token=secret'];
const key=join(profile,'fixture.key'),cert=join(profile,'fixture.crt');
execFileSync('openssl',['req','-x509','-newkey','rsa:2048','-nodes','-days','1','-subj',`/CN=${proxyHost}`,'-addext',`subjectAltName=DNS:${originHost},DNS:${proxyHost},DNS:${wikiHost}`,'-keyout',key,'-out',cert],{stdio:'ignore'});
const tls=createTLS({key:await readFile(key),cert:await readFile(cert)},(req,res)=>{
 res.setHeader('Cache-Control','no-store');
 if(req.headers.host===proxyHost){
  const url=req.url||'';const start=url.indexOf('&src=');
  proxies.push({source:start<0?'':url.slice(start+5),token:req.headers['x-feathertrim-token'],cookie:req.headers.cookie,referer:req.headers.referer});
  if(start<0||req.headers['x-feathertrim-token']!==token){res.statusCode=401;res.end();return;}
  if(/\/busy-[123]\.jpg\?width=200$/.test(url)){res.statusCode=509;res.setHeader('Content-Type','text/plain');res.end('Busy');return;}
  if(url.endsWith(publicFailure)||url.endsWith(responsiveFailure)){res.statusCode=502;res.setHeader('Content-Type','application/json');res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('X-FeatherTrim-Error','upstream-http-403');res.end(JSON.stringify({error:'Origin HTTP 403'}));return;}
  res.setHeader('Content-Type','image/png');res.setHeader('Cross-Origin-Resource-Policy','cross-origin');res.setHeader('X-FeatherTrim-Original','1000');res.setHeader('X-FeatherTrim-Result',String(png.length));res.setHeader('X-FeatherTrim-Reason','compressed');res.end(png);return;
 }
 if(req.url==='/public-test'){
  const imgs=[...publicAllowed,...publicDenied,publicFailure].map(src=>`<img src="${src}" width="40" height="40">`).join('');
  res.setHeader('Content-Type','text/html');res.end('<!doctype html>'+imgs+`<picture><source media="(min-width: 1px)" srcset="${responsiveFailure} 1x"><img id="responsive" src="/fallback.jpg" srcset="/fallback.jpg 1x" sizes="40px" width="40" height="40"></picture>`);return;
 }
 if(req.url==='/csp-check'){
  res.setHeader('Content-Security-Policy',"img-src 'self'");
  res.setHeader('Content-Type','text/html');res.end('<!doctype html><img id="csp-image" src="/csp-original.jpg" width="40" height="40">');return;
 }
 if(req.url==='/gallery-recovery'){
  res.setHeader('Content-Type','text/html');res.end(`<!doctype html><picture><source media="(min-width: 1px)" srcset="${cancelledPath} 1x"><img id="aborted" src="/gallery-fallback.jpg" width="80" height="80"></picture><img id="healthy" src="${wikiAllowed[0]}" width="80" height="80"><div style="height:10000px"></div><img id="lazy" loading="lazy" src="${lazyPath}" width="80" height="80">`);return;
 }
 if(req.url?.startsWith('/capacity-page')){res.setHeader('Content-Type','text/html');res.end('<!doctype html><main id="capacity"></main>');return;}
 if(req.url==='/test-page'){
  const imgs=[...allowed.slice(0,3),...allowed.slice(5),...denied,...wikiAllowed,...wikiDenied].map((src,i)=>`<img id="image${i}" src="${src}" width="40" height="40">`).join('');
  res.setHeader('Content-Type','text/html');res.end(`<!doctype html>${imgs}<div style="width:40px;height:40px;background-image:url('${allowed[3]}')"></div><iframe src="/frame"></iframe>`);return;
 }
 if(req.url==='/frame'){res.setHeader('Content-Type','text/html');res.end(`<!doctype html><img src="${allowed[4]}" width="40" height="40">`);return;}
 if(req.url==='/favicon.ico'){res.statusCode=404;res.end();return;}
 origins.push(req.url);res.setHeader('Content-Type','image/png');res.end(png);
});
await new Promise(r=>tls.listen(0,'127.0.0.1',r));
const child=spawn(bin,['--headless=new','--no-sandbox','--disable-dev-shm-usage','--no-first-run','--no-default-browser-check','--no-proxy-server',`--host-resolver-rules=MAP fixture.feathertrim.example.com 127.0.0.1, MAP ${originHost}:443 127.0.0.1:${tls.address().port}, MAP ${proxyHost}:443 127.0.0.1:${tls.address().port}, MAP ${wikiHost}:443 127.0.0.1:${tls.address().port}`,'--ignore-certificate-errors','--disable-background-networking','--remote-debugging-port=0',`--user-data-dir=${profile}`,`--disable-extensions-except=${ext}`,`--load-extension=${ext}`,'about:blank'],{stdio:'ignore'});
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function until(fn){let e;for(let i=0;i<80;i++){try{const r=await fn();if(r)return r;}catch(err){e=err;}await sleep(150);}throw e||Error('timeout: browser/extension not reachable (check executable and policy)');}
async function cdp(url){const w=new WebSocket(url);await new Promise((ok,no)=>{w.onopen=ok;w.onerror=no;});let id=0;const pending=new Map(),listeners=new Map();w.onmessage=e=>{const m=JSON.parse(e.data);if(m.id&&pending.has(m.id)){const [ok,no]=pending.get(m.id);pending.delete(m.id);m.error?no(Error(m.error.message)):ok(m.result);}else if(m.method)listeners.get(m.method)?.(m.params);};return {on(method,fn){listeners.set(method,fn);},send(method,params={}){return new Promise((ok,no)=>{const i=++id;pending.set(i,[ok,no]);w.send(JSON.stringify({id:i,method,params}));});},close(){w.close();}};}
// Chromium derives the ID of an unpacked, keyless extension from its path.
// This smoke test runs on Linux; never choose an arbitrary background.js target.
const manifest=JSON.parse(await readFile(join(ext,'manifest.json'),'utf8'));
const id=createHash('sha256').update(manifest.key?Buffer.from(manifest.key,'base64'):ext).digest('hex').slice(0,32).replace(/./g,c=>String.fromCharCode(97+parseInt(c,16)));
let control,pg,ui, testFailure;
try {
 const port=await until(async()=>Number((await readFile(join(profile,'DevToolsActivePort'),'utf8')).split('\n')[0]));
 const root=`http://127.0.0.1:${port}`;
 const targets=async()=>await (await fetch(root+'/json/list')).json();
 const evaluate=async(c,expression)=>{const r=await c.send('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true});if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description||r.exceptionDetails.text);return r.result.value;};
 const openPage=async url=>{const r=await fetch(root+'/json/new?'+encodeURIComponent(url),{method:'PUT'});if(!r.ok)throw Error(`CDP new page: HTTP ${r.status}`);return cdp((await r.json()).webSocketDebuggerUrl);};
 const page=await until(async()=>(await targets()).find(x=>x.type==='page'&&x.url==='about:blank'));
 control=await openPage(`chrome-extension://${id}/options.html`);
 await until(async()=>{
  const actual=await evaluate(control,`globalThis.chrome?.runtime?.getManifest?.()?.name===${JSON.stringify(manifest.name)} && chrome.runtime.id===${JSON.stringify(id)} && chrome.runtime.getManifest().version===${JSON.stringify(manifest.version)} && typeof FeatherTrim==='object'`);
  return actual===true;
 }).catch(e=>{throw Error(`Extension page unavailable (${id}): check installation, policy and browser executable. ${e.message}`);});
 const message=async m=>{
  const r=await evaluate(control,`chrome.runtime.sendMessage(${JSON.stringify(m)})`);
  if(!r?.ok)throw Error(`Extension ${m.type}: ${r?.error||'no response'}`);
  return r;
 };
 // A real extension message wakes the correct service worker and waits for its
 // serialized handlers, rather than evaluating private functions in CDP.
 await until(()=>message({type:'get'}));
 const save=async settings=>{
  const expected=await evaluate(control,`FeatherTrim.normalize(${JSON.stringify(settings)})`);
  const {settings:applied}=await message({type:'save',settings});
  assert.deepEqual(applied,expected,'applied settings');
  const persisted=await message({type:'get'});
  assert.deepEqual(persisted.settings,applied,'saved settings');
  const rules=await evaluate(control,`(async()=>({actual:(await chrome.declarativeNetRequest.getDynamicRules()).map(r=>r.id).sort((a,b)=>a-b),expected:FeatherTrim.rules(${JSON.stringify(applied)}).map(r=>r.id).sort((a,b)=>a-b)}))()`);
  assert.deepEqual(rules.actual,rules.expected,'installed DNR rules');
  return rules.actual.length;
 };
 const stats=async()=>(await message({type:'get'})).stats;
 // Verify DNR accepts the proxy rules on a real Chromium (no remote requests).
 const proxy={enabled:true,server:'https://example.com/feathertrim/index.php',token:'a'.repeat(64),mode:'compress'};
 for(const coverage of ['standard','extended','public']){
  console.log(`Installing ${coverage} rules via extension messaging`);
  const count=await save({...proxy,coverage,cdnDomains:['cdn.example.com']});
  assert(count>1,`${coverage}: proxy rules must be installed`);
 }
console.log('Real DNR validation: standard, extended and public OK');
if (!process.argv.includes('--rules-only')) {
// End-to-end browser network fixture: local HTTPS, mixed public queries,
// no-extension resources, iframe and CSS background; privacy cases bypass.
const networkSettings={enabled:true,mode:'compress',coverage:'extended',server:`https://${proxyHost}/index.php`,token};
console.log('Testing proxy redirects on HTTPS fixture');
await save(networkSettings);
await message({type:'reset'});
pg=await cdp(page.webSocketDebuggerUrl);await pg.send('Page.enable');
await pg.send('Page.navigate',{url:`https://${originHost}/test-page`});
await until(()=>proxies.length>=allowed.length+wikiAllowed.length&&denied.every(x=>origins.includes(x))&&wikiDenied.every(x=>origins.includes(x.slice(x.indexOf('/wikipedia/')))));
for(const src of allowed){const full=`https://${originHost}${src}`;assert(proxies.some(x=>x.source===full&&x.token===token&&!x.cookie&&!x.referer),`proxy/auth: ${src}`);assert(!origins.includes(src),`original fetched: ${src}`);}
for(const src of denied){assert(origins.includes(src),`privacy bypass: ${src}`);assert(!proxies.some(x=>x.source.endsWith(src)),`unexpected proxy: ${src}`);}
for(const src of wikiAllowed){assert(proxies.some(x=>x.source===src&&x.token===token&&!x.cookie&&!x.referer),`wiki proxy: ${src}`);assert(!origins.includes(src.slice(src.indexOf('/wikipedia/'))));}
for(const src of wikiDenied){assert(!proxies.some(x=>x.source===src),`wiki privacy bypass: ${src}`);}
await until(async()=>await evaluate(pg,`[...document.images].length===${allowed.length-2+denied.length+wikiAllowed.length+wikiDenied.length}&&[...document.images].every(i=>i.complete&&i.naturalWidth>0)`));
const networkStats=await until(async()=>{const s=await stats();return s.compressed>=allowed.length+wikiAllowed.length?s:null;});
assert(networkStats.trackedRedirects>=allowed.length);assert(networkStats.settledRedirects<=networkStats.trackedRedirects);assert(networkStats.settledRedirects>0,'native requestId correlation must observe some outcomes');console.log('Native request correlation:',JSON.stringify({tracked:networkStats.trackedRedirects,settled:networkStats.settledRedirects,starts:networkStats.proxyStarts,unpaired:networkStats.unpairedProxyOutcomes}));assert(networkStats.original>=allowed.length*1000);assert(networkStats.received>=allowed.length*png.length);console.log('Real proxy redirects, headers, mixed query, CSS/iframe and private bypass: OK');
await save({...networkSettings,coverage:'public',cdnDomains:[originHost]});
await pg.send('Page.navigate',{url:`https://${originHost}/public-test`});
await until(()=>publicAllowed.every(src=>proxies.some(x=>x.source===`https://${originHost}${src}`))&&publicDenied.every(src=>origins.includes(src)));
for(const src of publicDenied)assert(!proxies.some(x=>x.source===`https://${originHost}${src}`),`public query privacy: ${src}`);
for(const src of publicAllowed){assert(!origins.includes(src),`unexpected original: ${src}`);assert(proxies.some(x=>x.source===`https://${originHost}${src}`&&x.token===token));}
await until(async()=>await evaluate(pg,`[...document.images].length===${publicAllowed.length+publicDenied.length+2}&&[...document.images].every(i=>i.complete&&i.naturalWidth>0)`));
assert(origins.includes(publicFailure),'failed image must fall back to origin');
assert(origins.includes(responsiveFailure),'responsive image must fall back to origin');
assert.equal(await evaluate(pg,`document.querySelector('picture source').getAttribute('srcset')`),responsiveFailure+' 1x');
assert.equal(await evaluate(pg,`document.querySelector('#responsive').getAttribute('srcset')`),'/fallback.jpg 1x');
assert.equal(await evaluate(pg,`document.querySelector('#responsive').getAttribute('sizes')`),'40px');
assert(proxies.some(x=>x.source===`https://${originHost}${publicFailure}`),'failed image must first reach proxy');
await until(async()=>{const s=await stats();return s.errors>=1&&s.fallback>=1;});
console.log('Public CDN opt-in, sensitive bypass, JSON-error fallback and responsive attribute preservation: OK');
// Force an actual browser-level abort after a DNR redirect, not a PHP error.
// This also exercises a gallery with a responsive candidate and an offscreen lazy image.
await save(networkSettings);await message({type:'reset'});
let forcedAborts=0,interceptError;
pg.on('Fetch.requestPaused',e=>{void (async()=>{
 if(e.request.url.includes(cancelledPath)&&forcedAborts===0){forcedAborts++;await pg.send('Fetch.failRequest',{requestId:e.requestId,errorReason:'Aborted'});}
 else await pg.send('Fetch.continueRequest',{requestId:e.requestId});
 })().catch(e=>{interceptError=e;});});
await pg.send('Fetch.enable',{patterns:[{urlPattern:`https://${proxyHost}/*aborted-responsive.jpg*`,requestStage:'Request'}]});
await pg.send('Page.navigate',{url:`https://${originHost}/gallery-recovery`});
await until(async()=>{if(interceptError)throw interceptError;return forcedAborts===1&&await evaluate(pg,`['aborted','healthy'].every(id=>{const i=document.getElementById(id);return i?.complete&&i.naturalWidth>0})`);});
await pg.send('Fetch.disable');
assert.equal(forcedAborts,1);assert(origins.includes(cancelledPath),'aborted image must recover original');
assert.equal(await evaluate(pg,`document.querySelector('picture source').getAttribute('srcset')`),cancelledPath+' 1x');
assert(!origins.includes(lazyPath)&&!proxies.some(p=>p.source.endsWith(lazyPath)),'offscreen lazy candidate should not be forced');
await until(async()=>{const s=await stats();return s.fallback>=1;});
console.log('Native aborted responsive gallery, original recovery and lazy preservation: OK');
// A burst of real 509 responses opens a tab-scoped session bypass. Sequential
// images avoid timing assumptions about already dispatched concurrent requests.
await pg.send('Page.navigate',{url:`https://${originHost}/capacity-page`});
await until(async()=>await evaluate(pg,`!!document.getElementById('capacity')`));await message({type:'reset'});
async function appendImage(path,name){await evaluate(pg,`(()=>{const img=document.createElement('img');img.id=${JSON.stringify(name)};img.src=${JSON.stringify(path)};document.getElementById('capacity').append(img);return true;})()`);await until(async()=>await evaluate(pg,`(()=>{const i=document.getElementById(${JSON.stringify(name)});return !!(i?.complete&&i.naturalWidth>0)})()`));}
for(let i=1;i<=3;i++){await appendImage(`/busy-${i}.jpg?width=200`,`busy${i}`);await until(async()=>{const s=await stats();return s.errors>=i;});}
await until(async()=>{const s=await stats();return s.proxyPauses===1;});
const after='/after-busy.jpg?width=200';await appendImage(after,'after');assert(origins.includes(after));assert(!proxies.some(p=>p.source.endsWith(after)));
await pg.send('Page.navigate',{url:`https://${originHost}/capacity-page?reload=1`});await until(async()=>await evaluate(pg,`location.search==='?reload=1'&&!!document.getElementById('capacity')`));
const resume='/after-navigation.jpg?width=200';await appendImage(resume,'resume');assert(proxies.some(p=>p.source.endsWith(resume)),'compression must resume after navigation');
console.log('Native 509 burst, direct originals during pause and navigation reset: OK');
// CSP must remain enforced, including on an explicitly excluded page.
await save(networkSettings);
await pg.send('Page.navigate',{url:`https://${originHost}/csp-check`});
await until(async()=>await evaluate(pg,`location.pathname==='/csp-check'&&!!document.getElementById('csp-image')`));
const csp=async()=>await evaluate(pg,`(async()=>({header:(await fetch('/csp-check',{cache:'no-store'})).headers.get('Content-Security-Policy'),blocked:await new Promise(resolve=>{const img=new Image();img.onload=()=>resolve(false);img.onerror=()=>resolve(true);img.src='data:image/png;base64,${png.toString('base64')}';})}))()`);
assert.deepEqual(await csp(),{header:"img-src 'self'",blocked:true});
await save({...networkSettings,excluded:[originHost]});
const prevOrigins=origins.filter(x=>x==='/csp-original.jpg').length,prevProxies=proxies.filter(x=>x.source===`https://${originHost}/csp-original.jpg`).length;
await pg.send('Page.reload');
await until(async()=>origins.filter(x=>x==='/csp-original.jpg').length>prevOrigins&&await evaluate(pg,`(()=>{const i=document.getElementById('csp-image');return !!(i?.complete&&i.naturalWidth>0)})()`));
assert.equal(proxies.filter(x=>x.source===`https://${originHost}/csp-original.jpg`).length,prevProxies);
assert.deepEqual(await csp(),{header:"img-src 'self'",blocked:true});
console.log('CSP preserved and manual site exclusion loads originals: OK');

assert.equal(await save({enabled:true,mode:'block',preserve:true,click:true}),1);
await pg.send('Page.navigate',{url:`http://fixture.feathertrim.example.com:${fixture.address().port}/`});const dims=await until(async()=>{const r=await evaluate(pg,`(()=>{const i=document.querySelector('#image');return i?.complete&&i.naturalWidth?{w:i.width,h:i.height,n:i.naturalWidth,mark:i.getAttribute('data-feathertrim-placeholder')}:null})()`);return r?.mark==='click'?r:null;});assert.deepEqual(dims,{w:240,h:120,n:300,mark:'click'});assert.equal(requests,0,'original should not be downloaded');
await evaluate(pg,`document.querySelector('#image').click()`);await until(()=>requests===1);await until(async()=>await evaluate(pg,`document.querySelector('#image').naturalWidth===1`));
const status=await stats();console.log('Real DNR and click restore: OK; redirect counter:',status.blocked);assert(status.blocked>=1,'redirect counter');
ui=await openPage(`chrome-extension://${id}/popup.html`);await until(async()=>await evaluate(ui,`document.querySelector('#enabled')?.checked===true`));console.log('Popup initialization: OK');
// A narrow initial viewport must not shrink the content's intrinsic width.
// Exercise every mode: Block has more visible controls than Compress or Gray.
for (const mode of ['block','compress','gray','original']) {
  if(mode!=='block'){
    await save({enabled:true,mode,profile:'balanced',preserve:true,click:true,server:'https://example.com/feathertrim/index.php',token});
    await ui.send('Page.reload');
  }
  await until(async()=>await evaluate(ui,`document.querySelector('#enabled')?.checked===true && document.querySelector('#mode input:checked')?.value===${JSON.stringify(mode)} && document.querySelector('#blockArea')?.hidden===${mode!=='block'} && document.querySelector('#grayArea')?.hidden===${mode!=='gray'}`));
  for (const width of [190,376]) {
    await ui.send('Emulation.setDeviceMetricsOverride',{width,height:600,deviceScaleFactor:1,mobile:false});
    const layout=await evaluate(ui,`(async()=>{await document.fonts.ready;const main=document.querySelector('main');main.scrollTop=0;return {root:document.documentElement.offsetWidth,body:document.body.offsetWidth,overflow:main.scrollWidth>main.clientWidth,header:document.querySelector('h1').getBoundingClientRect().height,mode:document.querySelector('#mode').getBoundingClientRect().width,actions:document.querySelector('.actions').getBoundingClientRect().bottom,choices:[...document.querySelectorAll('#mode .mode-choice span')].map(e=>({width:e.getBoundingClientRect().width,height:e.getBoundingClientRect().height}))}})()`);
    const context=`${mode}, viewport ${width}: ${JSON.stringify(layout)}`;
    console.log('Popup layout:',context);
    assert.equal(layout.root,376,context);assert.equal(layout.body,376,context);assert.equal(layout.overflow,false,context);assert(layout.header<26,context);assert(layout.mode>=130,context);assert.equal(await evaluate(ui,`document.querySelectorAll('#mode input[type=radio]').length`),4,context);assert.equal(layout.choices.length,4,context);assert(layout.choices.every(c=>c.width>=24&&c.height>=24),context);assert(layout.actions<=580,context);
  }
}
await ui.send('Emulation.clearDeviceMetricsOverride');console.log('Popup intrinsic width and compact layout: OK (all four modes)');

}
}catch(error){
 testFailure=error;
 throw error;
}finally{
 try{
  for(const c of [control,pg,ui])c?.close();
  fixture.close();tls.close();
  if(child.exitCode===null&&child.signalCode===null){
   const exited=new Promise(r=>child.once('exit',r));
   child.kill();await exited;
  }
  // Chromium helpers may finish writing after the main process exits.
  // Use Node's bounded recursive-removal retries; never ignore a persistent error.
  await rm(profile,{recursive:true,force:true,maxRetries:8,retryDelay:200});
  console.log('Temporary Chromium profile cleanup: OK');
 }catch(cleanupError){
  if(testFailure)throw new AggregateError([testFailure,cleanupError],'Browser test and cleanup both failed');
  throw cleanupError;
 }
}
