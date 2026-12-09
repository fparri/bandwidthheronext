'use strict';
// Exercise the actual generated DNR priorities, independent JS policy and PHP
// validator, including every public key/value, arbitrary mixed orders, and
// one-character mutations of dictionary words (no external dependencies).
const assert=require('node:assert/strict');
const {spawnSync}=require('node:child_process');
const H=require('../extension/core.js');
const domain='cdn.example.com', prefix=`https://${domain}/render?`;
const config={enabled:true,mode:'compress',server:'https://proxy.other.net/index.php',token:'a'.repeat(64),cdnDomains:[domain]};
const cases=[];
const retiredKeys='bg background rect orient trim pad rotation rotate lossless progressive sharp sharpen blur scale zoom maxwidth maxheight f c a fl gravity g s t imageid fill fill-color fp-x fp-y fp-z facepad'.split(' ');
const add=(query,extended)=>cases.push([prefix+query,extended]);
for(const key of H.commonKeys){
 for(const val of [...H.publicWords,'1','123456789012','800,600','1.5','0-12'])add(`${key}=${val}`,true);
 for(const val of ['secret','web','webpx','1x','1234567890123','1..2','1-','-1','a','00ab','foo,bar'])add(`${key}=${val}`,false);
}
for(const key of retiredKeys){add(`${key}=1&width=800&format=webp`,false);add(`${key}=secret`,false);}
for(const key of [...H.commonKeys,...retiredKeys]){
 for(const invalid of [key+'z','z'+key,key.slice(0,-1)])if(invalid&&!H.commonKeys.includes(invalid)&&!retiredKeys.includes(invalid))add(`${invalid}=1&width=800`,false);
}
for(const word of H.publicWords){for(const invalid of [word+'z','z'+word,word.slice(0,-1)])if(invalid&&!H.publicWords.includes(invalid))add(`format=${invalid}&width=800`,false);}
for(const key of ['token','auth','authorization','signature','sig','session','jwt','access_token','x-amz-signature','op','scope','gray','side'])add(`width=800&${key}=123&format=webp`,false);
for(const flag of ['webp','avif','jpg','jpeg','png','gif']){
 for(const key of H.commonKeys){add(`${flag}&${key}=800`,true);add(`${key}=800&${flag}`,true);}
 for(const key of retiredKeys){add(`${flag}&${key}=800`,false);}
 for(const bad of [`${flag}=1`,`${flag}&token`,`${flag}&signature=abc`,`${flag}x`,`${flag}&op=purge`])add(bad,false);
}
// Deterministic varied mixed combinations, not just individual parameter types.
let seed=123456;const pick=a=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return a[seed%a.length];};
for(let i=0;i<500;i++){const parts=Array.from({length:2+i%8},()=>`${pick(H.commonKeys)}=${pick([...H.publicWords,'800','1.5','800,600'])}`);add(parts.join('&'),true);if(i%3===0){parts.splice(i%parts.length,0,'token=123');add(parts.join('&'),false);}}
for(const [index,coverage] of ['extended'].entries()){
 const rules=H.rules({...config,coverage}).filter(r=>r.action.type==='allow'||r.action.type==='redirect').map(r=>({...r,re:new RegExp(r.condition.regexFilter,'i')}));
 for(const row of cases){const [url]=row,expected=row[index+1];const winner=rules.filter(r=>(!r.condition.requestDomains||H.matches(H.host(url),r.condition.requestDomains))&&(!r.condition.excludedRequestDomains||!H.matches(H.host(url),r.condition.excludedRequestDomains))&&r.re.test(url)).sort((a,b)=>b.priority-a.priority)[0];assert.equal(winner?.action.type==='redirect',expected,`DNR ${coverage}: ${url}`);assert.equal(Boolean(H.imageScope(url,coverage,[domain])),expected,`JS ${coverage}: ${url}`);}
}
const php=spawnSync('php',['-r',`require 'server/lib.php'; $cases=json_decode(stream_get_contents(STDIN),true,512,JSON_THROW_ON_ERROR);foreach($cases as [$url,$extended]){foreach(['extended'=>$extended] as $scope=>$expected){try{validateUrl($url,$scope);$actual=true;}catch(FeatherTrimError){$actual=false;}if($actual!==$expected){fwrite(STDERR,"PHP $scope: $url\\n");exit(1);}}}echo count($cases);`],{input:JSON.stringify(cases),encoding:'utf8'});
assert.equal(php.status,0,php.stderr);assert.equal(Number(php.stdout),cases.length);console.log(`General query grammar: ${cases.length} URLs (Estesa); DNR / JS / PHP parity OK`);
