'use strict';
const assert=require('node:assert/strict');
const {spawnSync}=require('node:child_process');
const H=require('../extension/core.js');
const host='cdn.example.com', base='https://'+host+'/render';
const s={enabled:true,mode:'compress',server:'https://proxy.other.net/index.php',token:'a'.repeat(64),coverage:'public',cdnDomains:[host]};
const fixtures=[
 ['?custom=opaque-value',true],['?crop=16%3A9',true],['?q=tbn:ANd9GcT_example',true],['?xform=fill%2Cscale&width=800',true],['?utm_source=public.news&utm_campaign=parser&utm_content=thumbnail',true],['?id=&webp',true],['?webp&custom=opaque-value&',true],['?name=public+photo',true],['?name=photo%20name',true],['?id=abc%3D',true],['?id=abc%3d%3D&width=800',true],['?id=abc%3D%3D%3D',false],['?id=%3D',false],['?id=abc%3Ddef',false],['?id=abc%253D',false],['?id=abc%3D&token=secret',false],['?id=abc%3D%26token%3Dsecret',false],['?id=abc=',false],
 ['?secret=1',false],['?access_token=123',false],['?Signature=abc',false],['?x-amz-signature=1',false],['?x-goog-algorithm=1',false],['?key=1',false],['?user=1',false],['?email=1',false],['?op=purge',false],['?scope=public',false],['?src=abc',false],['?url=abc',false],['?foo=eyJabc.def.ghi',false],['?foo=%26token%3Dabc',false],['?foo=%252F',false],['?foo=%2F',false],['?foo=a/b',false],['?foo=hello@world',false],['?foo=a=b',false],['?foo=1&&bar=2',false],['?unknownflag',false],['?foo=1&token',false],['?%74oken=1',false],['?width=800&auth=1',false],['?foo=1#fragment',false]
];
const cases=fixtures.map(([tail,ok])=>[base+tail,ok]);
for(const key of ['token','auth','sign','session','secret','password','credential','jwt','cookie','bearer','key','nonce','ticket','email','account','policy','expires','expiry'])for(const name of [key,'x-'+key,key+'_id'])cases.push([base+'?width=300&'+name+'=opaque&custom=1',false]);
for(const [url,ok] of cases){
 const rules=H.rules(s).filter(r=>['allow','redirect'].includes(r.action.type)&&(!r.condition.requestDomains||H.matches(H.host(url),r.condition.requestDomains))&&(!r.condition.excludedRequestDomains||!H.matches(H.host(url),r.condition.excludedRequestDomains))&&new RegExp(r.condition.regexFilter,'i').test(url)).sort((a,b)=>b.priority-a.priority);
 assert.equal(rules[0]?.action.type==='redirect',ok,`DNR ${url}`);
 assert.equal(Boolean(H.imageScope(url,'public',[host])),ok,`JS ${url}`);
 if(ok)assert.equal(H.imageScope(url,'public',[host]),'public');
}
assert.equal(H.imageScope(base+'?custom=opaque','extended',[host]),'');
assert.equal(H.imageScope(base+'?custom=opaque','public',['other.example.com']),'');
assert.equal(H.imageScope('https://notcdn.example.com/render?custom=opaque','public',[host]),'');
assert.equal(H.imageScope('https://img.cdn.example.com/render?custom=opaque','public',[host]),'public');
assert.equal(H.imageScope('http://'+host+'/render?custom=opaque','public',[host]),'');
assert.equal(H.imageScope('https://'+host+'/private/photo?custom=opaque','public',[host]),'');
assert.equal(H.imageScope('https://'+host+'/photo.svg?custom=opaque','public',[host]),'');
assert.equal(H.imageRequest(s,base+'?crop=16%3A9&custom=opaque-value').split('&src=')[1],base+'?crop=16%3A9&custom=opaque-value');
assert.equal(H.normalize({...s,coverage:'unsupported'}).coverage,'extended');
assert.deepEqual(H.normalize({...s,cdnDomains:[]}).cdnDomains,[]);
const php=spawnSync('php',['-r',`require 'server/lib.php'; foreach(json_decode(stream_get_contents(STDIN),true) as [$url,$expected]){try{validateUrl($url,'public');$actual=true;}catch(FeatherTrimError){$actual=false;}if($actual!==$expected){fwrite(STDERR,$url);exit(1);}}`],{input:JSON.stringify(cases),encoding:'utf8'});
assert.equal(php.status,0,php.stderr);
console.log('Public CDN policy: '+cases.length+' cases, opt-in, raw URL, sensitive-key guards and JS/DNR/PHP parity OK');
const {unsplash}=require('./user-url-regressions.json');
for(const url of unsplash){
 const hostname=H.host(url), cfg={...s,cdnDomains:[hostname]};
 assert.equal(H.imageScope(url,'extended',[hostname]),'');
 assert.equal(H.imageScope(url,'public',[]),'');
 assert.equal(H.imageScope(url,'public',[hostname]),'public');
 assert.equal(H.imageRequest(cfg,url).split('&src=')[1],url);
 const winner=H.rules(cfg).filter(r=>['allow','redirect'].includes(r.action.type)&&(!r.condition.requestDomains||H.matches(hostname,r.condition.requestDomains))&&(!r.condition.excludedRequestDomains||!H.matches(hostname,r.condition.excludedRequestDomains))&&new RegExp(r.condition.regexFilter,'i').test(url)).sort((a,b)=>b.priority-a.priority)[0];
 assert.equal(winner?.action.type,'redirect');
 assert.equal(winner.action.redirect.regexSubstitution.replace('\\0',url).split('&src=')[1],url);
}
const real=spawnSync('php',['-r',`require 'server/lib.php'; foreach(json_decode(stream_get_contents(STDIN),true) as $url){[$raw]=imageParameters('op=image&q=65&side=1920&gray=0&scope=public&src='.$url);if($raw!==$url)exit(1);try{validateUrl($url,'extended');exit(2);}catch(FeatherTrimError){}}`],{input:JSON.stringify(unsplash),encoding:'utf8'});
assert.equal(real.status,0,real.stderr);console.log('Unsplash real URLs: opt-in and raw tail parity OK');
