'use strict';
const assert=require('node:assert/strict');const H=require('../extension/core.js');
assert.deepEqual(H.rules(H.defaults),[]);
const base=H.normalize({enabled:true,coverage:'standard',server:'https://example.com/feathertrim/index.php',token:'a'.repeat(64),excluded:['EXAMPLE.org','invalid/'],only:['news.example.net']});
assert.equal(base.quality,65);assert.deepEqual(base.excluded,['example.org']);assert.equal(H.endpoint('http://example.com/index.php'),'');assert.equal(H.endpoint('https://x.com/index.php?a=b'),'');
const rs=H.rules(base);assert(rs.length>=7);assert.equal(rs[0].action.redirect.regexSubstitution.endsWith('src=\\0'),true);assert.equal(rs[0].condition.initiatorDomains[0],'news.example.net');assert.equal(rs.find(r=>r.id===3).action.requestHeaders[0].value,'a'.repeat(64));
const re=new RegExp(rs[0].condition.regexFilter,'i');for(const u of ['https://cdn.example.net/img/a.jpg','https://cdn.example.net/img/a%20b.PNG','https://a.b/a.webp'])assert(re.test(u),u);
for(const u of ['http://cdn.example.net/a.jpg','https://cdn.example.net/a.jpg?key=123','https://user:pw@cdn.example.net/a.jpg','https://a.b/a.svg','https://a.b/a&b.png','https://a.b:8888/a.png'])assert(!re.test(u)||rs.some(r=>r.action.type==='allow'&&new RegExp(r.condition.regexFilter,'i').test(u)),u);
const b=H.rules({...base,mode:'block',preserve:true,media:true,fonts:true});assert.equal(b[0].action.redirect.extensionPath,'/placeholder.svg');assert.deepEqual(b[1].condition.resourceTypes,['media','font']);
assert.equal(H.normalize({profile:'custom',quality:101,maxSide:0}).maxSide,0);assert.equal(H.normalize({profile:'custom',quality:101}).quality,65);assert(H.matches('a.example.com',['example.com']));assert(!H.matches('notexample.com',['example.com']));
assert.equal(H.bytes(1000),'1 KB');console.log('JS core: OK');

assert.equal(H.imageRequest(base,'https://cdn.example.net/img/a.jpg'),'https://example.com/feathertrim/index.php?op=image&q=65&side=1920&gray=0&scope=standard&src=https://cdn.example.net/img/a.jpg');
assert.throws(()=>H.imageRequest(base,'https://cdn.example.net/img/a.jpg?token=123'));
assert.throws(()=>H.imageRequest(base,'https://example.com/a.jpg'));
assert.deepEqual(H.imageSizes('1000','100'),{original:1000,received:100,compressed:1,unchanged:0});
assert.deepEqual(H.imageSizes('100','100'),{original:100,received:100,compressed:0,unchanged:1});
for(const pair of [[null,'100'],['100','101'],['1e3','1'],['0','0']])assert.equal(H.imageSizes(...pair),null);
console.log('Image diagnostics helpers: OK');
const modes=['standard','extended','public'];
for(const [url,...expected] of require('./image-policy.json')){
 for(const [i,coverage] of modes.slice(0,2).entries()){
  const s={...base,server:'https://proxy.other.net/feathertrim/index.php',coverage,cdnDomains:['cdn.example.com']};
  assert.equal(!!H.imageScope(url,coverage,s.cdnDomains),expected[i],`${coverage}: ${url}`);
  const rules=H.rules(s);
  const eligible=rules.filter(r=>r.condition.resourceTypes.includes('image')&&['allow','redirect'].includes(r.action.type)&&(!r.condition.requestDomains||H.matches(H.host(url),r.condition.requestDomains))&&(!r.condition.excludedRequestDomains||!H.matches(H.host(url),r.condition.excludedRequestDomains))&&new RegExp(r.condition.regexFilter,'i').test(url)).sort((a,b)=>b.priority-a.priority)[0];
  assert.equal(eligible?.action.type==='redirect',expected[i],`DNR ${coverage}: ${url}`);
 }
}
assert.equal(H.imageRequest({...base,server:'https://proxy.other.net/index.php',coverage:'extended'},'https://cdn.example.com/image?width=800&q=80').split('&scope=')[1],'extended&src=https://cdn.example.com/image?width=800&q=80');
console.log('Coverage policy and DNR parity: OK');

// Regression: all sensitive URL exclusions remain separate mandatory rules.
for(const coverage of modes){
 const rules=H.rules({...base,coverage,cdnDomains:['cdn.example.com']});
 assert.equal(new Set(rules.map(r=>r.id)).size,rules.length);
 assert(rules.filter(r=>r.action.type==='allow').length>=10);assert(rules.length<1000);
 if(coverage!=='public')assert.equal(H.imageScope('https://cdn.example.com/a?width=800&format=secret',coverage,['cdn.example.com']),'');
 for(const source of ['https://cdn.example.com/private/a?width=800','https://cdn.example.com/a?width=800&auth=1','https://cdn.example.com/a?width=800&format=webp&token=secret'])assert.equal(H.imageScope(source,coverage,['cdn.example.com']),'');
}
assert.equal(H.imageScope('https://cdn.example.com/a?width=800&format=webp&fit=scale','extended'),'extended');
console.log('Compact DNR rules and fail-closed query policy: OK');

// Generated rules never modify site response headers, in any mode or coverage.
for(const mode of ['original','compress','gray','block'])for(const coverage of modes){
 const rules=H.rules(H.normalize({...base,mode,coverage,cdnDomains:['cdn.example.com'],media:true,fonts:true}));
 assert(rules.every(r=>!r.action.responseHeaders?.length));
 for(const r of rules.filter(r=>r.action.type==='redirect')){
  assert(r.condition.excludedInitiatorDomains.includes('example.org'));
  assert(r.condition.excludedRequestDomains.includes('example.org'));
 }
}
console.log('No response-header modification; manual exclusion guards: OK');
