'use strict';
// Exhaustive single-byte escape matrix, not a list of site exceptions.
const assert=require('node:assert/strict');
const {spawnSync}=require('node:child_process');
const H=require('../extension/core.js');
const host='cdn.example.com';
const config={enabled:true,mode:'compress',server:'https://proxy.other.net/index.php',token:'a'.repeat(64),cdnDomains:[host]};
const safeAscii=new Set([0x20,0x21,0x27,0x28,0x29,0x2c,0x2f,0x3a]);
const cases=Array.from({length:256},(_,byte)=>[`https://${host}/photo%${byte.toString(16).padStart(2,'0')}.jpg`,byte>=128||safeAscii.has(byte)]);
for(const coverage of ['standard','extended','public']){
 const rules=H.rules({...config,coverage}).filter(r=>['allow','redirect'].includes(r.action.type)&&(!r.condition.requestDomains||H.matches(host,r.condition.requestDomains))).map(r=>({...r,re:new RegExp(r.condition.regexFilter,'i')}));
 for(const [url,ok] of cases){
  assert.equal(Boolean(H.imageScope(url,coverage,[host])),ok,`JS ${coverage}: ${url}`);
  const winner=rules.filter(r=>r.re.test(url)).sort((a,b)=>b.priority-a.priority)[0];
  assert.equal(winner?.action.type==='redirect',ok,`DNR ${coverage}: ${url}`);
  if(ok)assert.equal(H.imageRequest({...config,coverage},url).split('&src=')[1],url);
 }
}
const php=spawnSync('php',['-r',`require 'server/lib.php'; foreach(json_decode(stream_get_contents(STDIN),true) as [$url,$expected]){foreach(['standard','extended','public'] as $scope){try{validateUrl($url,$scope);$actual=true;}catch(FeatherTrimError){$actual=false;}if($actual!==$expected){fwrite(STDERR,$scope.' '.$url);exit(1);}}}`],{input:JSON.stringify(cases),encoding:'utf8'});
assert.equal(php.status,0,php.stderr);
console.log('Path percent escapes: 256 bytes × 3 policies; JS / simulated DNR / PHP parity and raw URL OK');
