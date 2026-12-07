/* Native WebExtensions helpers. MIT; see LICENSE. */
'use strict';
const Hero = (() => {
  const defaults = {enabled:false, mode:'compress', profile:'balanced', quality:65, maxSide:1920, preserve:true, click:true, media:false, fonts:false, server:'', token:'', excluded:[], only:[], coverage:'extended', advancedDomains:[], grayDisplay:true};
  const profiles = {light:[85,2560], balanced:[65,1920], saving:[45,1280], extreme:[25,800]};
  const empty = {original:0, received:0, compressed:0, unchanged:0, blocked:0, html:0, htmlOriginal:0, htmlResult:0, attempted:0, errors:0, cached:0, fallback:0, missingHeaders:0, skipped:0, direct:0, originalCache:0, rateLimited:0, tooLarge:0, unchangedFormat:0, csp:0, lastHttp:0, lastNetworkError:'',lastReason:''};
  const host = s => {try {return new URL(s).hostname.toLowerCase();} catch {return '';}};
  const domain = s => /^[a-z0-9](?:[a-z0-9.-]*[a-z0-9])?$/i.test(s) && s.includes('.') && !s.includes('..');
  const list = a => [...new Set((Array.isArray(a)?a:[]).map(x=>String(x).trim().toLowerCase()).filter(domain))].slice(0,200);
  const matches = (h,a) => a.some(d=>h===d||h.endsWith('.'+d));
  const endpoint = s => {try {const u=new URL(s); return u.protocol==='https:' && !u.username && !u.password && !u.search && !u.hash && !u.port && /\/index\.php$/.test(u.pathname) && /^[a-z0-9._~/-]+$/i.test(u.pathname) ? u.href : ''; } catch {return '';}};
  const integer=(n,min,max,f)=>Number.isInteger(Number(n))&&n!==''&&Number(n)>=min&&Number(n)<=max?Number(n):f;
  function normalize(x={}) {
    const s={...defaults,...x};
    for(const k of ['enabled','preserve','click','media','fonts','grayDisplay']) s[k]=s[k]===true;
    s.mode=['original','compress','gray','block'].includes(s.mode)?s.mode:'compress';
    s.profile=Object.hasOwn(profiles,s.profile)||s.profile==='custom'?s.profile:'balanced';
    [s.quality,s.maxSide]=s.profile==='custom'?[integer(s.quality,10,95,65),integer(s.maxSide,0,4096,1920)]:profiles[s.profile];
    s.server=endpoint(s.server); s.token=/^[a-f0-9]{64}$/i.test(s.token)?s.token:'';
    s.excluded=list(s.excluded); s.only=list(s.only); s.advancedDomains=list(s.advancedDomains); s.coverage=['standard','extended','advanced'].includes(s.coverage)?s.coverage:'extended'; return Object.fromEntries(Object.keys(defaults).map(k=>[k,s[k]]));
  }
  const esc = s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
  // DNR treats every network image as a candidate. The policy is a small
  // grammar, not a catalog of combinations of CDN parameters.
  const commonKeys='w h q v x y width height quality id dpr size resize version ver format fm fit auto crop image img'.split(' ');
  const extraKeys='bg background rect orient trim pad rotation rotate lossless progressive sharp sharpen blur scale zoom maxwidth maxheight f c a fl gravity g s t imageid'.split(' ');
  const publicWords='jpg jpeg png webp avif gif auto format compress format,compress compress,format crop clip fill scale max min contain cover inside outside center entropy faces top bottom left right true false lossless progressive low medium high default original'.split(' ');
  const localDomains=['localhost','local','internal','lan','home','test','invalid','example','onion'];
  const origin='^https?://[a-z0-9.-]+\\.[a-z]+/';
  const standard='^https://[a-z0-9.-]+\\.[a-z]+/[^?#]+\\.(?:jpe?g|png|webp|avif|gif)$';
  const extended=origin+'[^?#]+(?:\\?(?:[a-z][a-z0-9_-]*=[a-z0-9.,-]+(?:&|$))+)?$';
  const bypassRegex=[
    '^https?://[^/]+/(?:[^?#]*/)?(?:private|secure|auth|oauth|login)(?:/|[?]|$)',
    '^https?://[^/]+/(?:[^?#]*/)?(?:account|session|token|signed|download-token)(?:/|[?]|$)',
    '\\.(?:svgz?|ico)(?:[?]|$)',
    '^[^?]+%(?:2f|3f|23|26|3d|25|5c|00|0a|0d)',
    '^[^?]+(?:token|signature|session|auth|password|credential|secret|jwt|sig|key)=',
    // Reject ambiguous source tails, encoded ASCII aliases, and tracking paths.
    '^https?://[^/]+/[^?]*(?:&|[\\\\<>]|%(?:[0134567][0-9a-f]|2[1-9a-f]))',
    '^https?://[^/]+/(?:[^?]*/)?(?:favicon[^/?]*|pixel[^/?]*|cleardot[^/?]*|collect)(?:/|[?]|$)',
    '^https?://(?:[^/]+\\.)?(?:google-analytics\\.com|doubleclick\\.net)/',
    '^https?://[^/]+/(?:[^?]*/)?(?:pagead|generate_204|log204)(?:/|[?]|$)',
    '^https?://[^/]+/[^?#]*\\.\\.(?:/|[?]|$)',
    '^https?://[^/]+/[^?#]*[^a-z0-9._~%+!,;=:@/()?\\-]'
  ];
  const anyRegex=(patterns,source)=>patterns.some(p=>new RegExp(p,'i').test(source));
  const numberValue=/^[0-9]{1,12}(?:[.,-][0-9]{1,12})*$/;
  function imageScope(source,coverage='extended',domains=[]){
    if(typeof source!=='string'||source.length>1800||anyRegex(bypassRegex,source))return '';
    let u;try{u=new URL(source);}catch{return '';}
    if(!domain(u.hostname)||matches(u.hostname,localDomains)||!/[a-z]{2,63}$/i.test(u.hostname.split('.').at(-1))||u.username||u.password||u.port||u.hash)return '';
    if(coverage==='standard')return new RegExp(standard,'i').test(source)?'standard':'';
    if(!new RegExp(extended,'i').test(source))return '';
    const advanced=coverage==='advanced'&&matches(u.hostname,domains);
    const keys=advanced?[...commonKeys,...extraKeys]:commonKeys;
    const raw=u.search.slice(1).replace(/&$/,'');
    if(raw&&!raw.split('&').every(pair=>{const [key,value]=pair.toLowerCase().split('=');return keys.includes(key)&&(numberValue.test(value)||publicWords.includes(value));}))return '';
    return advanced?'advanced':'extended';
  }
  // RE2 lacks lookahead, and a monolithic allowlist exceeds Chrome's 2 KiB
  // limit. A trie describes the complement of a finite dictionary. Each
  // short guard allows an invalid query to go straight to its origin.
  // This permits *every* combination of public keys and values, with no
  // combinatorial rules or arbitrary query strings sent to PHP.
  function dictionaryGuards(words,marker,end,extraAtRoot=''){
    const root={end:false,children:new Map()};
    for(const word of words){let node=root;for(const c of word){if(!node.children.has(c))node.children.set(c,{end:false,children:new Map()});node=node.children.get(c);}node.end=true;}
    const fragments=[];
    const visit=(node,prefix)=>{
      const chars=[...node.children.keys()].map(c=>c==='-'?'\\-':c).join('');
      const divergent='[^'+chars+(prefix?'':extraAtRoot)+ (end==='='?'=&#?':'&#?')+']';
      fragments.push(esc(prefix)+(prefix&&!node.end?'(?:'+end+'|'+divergent+')':divergent));
      for(const [c,child] of node.children)visit(child,prefix+c);
    };
    visit(root,'');
    // Group very small fragments; browser CI checks every compiled rule.
    const groups=[];let chunk=[];
    for(const part of fragments){if(chunk.join('|').length+part.length>82&&chunk.length){groups.push(chunk);chunk=[];}chunk.push(part);}
    if(chunk.length)groups.push(chunk);
    return groups.map(parts=>marker+'(?:'+parts.join('|')+')');
  }
  const keyMarker='[?&]';
  const valueMarker='[?&][a-z][a-z0-9_-]*=';
  const commonKeyGuards=dictionaryGuards(commonKeys,keyMarker,'=');
  const advancedKeyGuards=dictionaryGuards([...commonKeys,...extraKeys],keyMarker,'=');
  const valueGuards=[...dictionaryGuards(publicWords,valueMarker,'(?:&|$)','0-9'),
    valueMarker+'[0-9][^&]*[a-z]',
    valueMarker+'[0-9][^&]*[.,-](?:[.,-]|&|$)',
    valueMarker+'[^&]*[0-9]{13}'
  ];
  const imagePrefix=(s,scope)=>`${s.server}?op=image&q=${s.quality}&side=${s.maxSide}&gray=${Number(s.mode==='gray')}&scope=${scope}&src=`;
  function imageRequest(s,source) {
    s=normalize(s);if(!s.server||!s.token)throw Error('Configura prima il server HTTPS e il token');
    const scope=imageScope(source,s.coverage,s.advancedDomains);
    if(!scope)throw Error('URL non ammesso dalla copertura selezionata: usa una foto pubblica HTTPS con parametri consentiti.');
    if(matches(host(source),[host(s.server)]))throw Error('Usa un’immagine su un dominio diverso dal server PHP.');
    return imagePrefix(s,scope)+source;
  }
  function imageSizes(a,b){
    if(a==null||b==null||!/^\d+$/.test(String(a))||!/^\d+$/.test(String(b)))return null;
    a=Number(a);b=Number(b);return Number.isSafeInteger(a)&&Number.isSafeInteger(b)&&a>0&&b>0&&b<=a?{original:a,received:b,compressed:Number(b<a),unchanged:Number(b===a)}:null;
  }
  const httpRegex = '^https?://';
  function rules(s) {
    s=normalize(s); if(!s.enabled)return [];
    const excluded=[...new Set([...s.excluded,...(s.server?[host(s.server)]:[]),...localDomains])];
    const base={excludedInitiatorDomains:excluded,excludedRequestDomains:excluded,...(s.only.length?{initiatorDomains:s.only}:{}),requestMethods:['get']};
    const out=[];
    if(s.mode==='block') out.push({id:1,priority:10,action:{type:'redirect',redirect:{extensionPath:s.preserve?'/placeholder.svg':'/blank.svg'}},condition:{...base,regexFilter:httpRegex,resourceTypes:['image']}});
    if(['compress','gray'].includes(s.mode)&&s.server&&s.token){
      const mode=s.coverage==='standard'?'standard':'extended';
      const redirect=(id,scope,regexFilter,condition,priority=10)=>({id,priority,action:{type:'redirect',redirect:{regexSubstitution:imagePrefix(s,scope)+'\\0'}},condition:{...base,...condition,regexFilter,resourceTypes:['image']}});
      out.push(redirect(20,mode,mode==='standard'?standard:extended,{}));
      const advanced=s.coverage==='advanced'&&s.advancedDomains.length>0;
      if(advanced)out.push(redirect(40,'advanced',extended,{requestDomains:s.advancedDomains},11));
      let id=1000;
      const guards=(patterns,condition={})=>{for(const regexFilter of patterns)out.push({id:id++,priority:30,action:{type:'allow'},condition:{...base,...condition,regexFilter,resourceTypes:['image']}});};
      guards(bypassRegex);
      if(mode==='extended'){
        guards(valueGuards);
        guards(commonKeyGuards,advanced?{excludedRequestDomains:[...new Set([...excluded,...s.advancedDomains])]}:{});
        if(advanced)guards(advancedKeyGuards,{requestDomains:s.advancedDomains});
      }
      out.push({id:3,priority:20,action:{type:'modifyHeaders',requestHeaders:[{header:'X-Hero-Token',operation:'set',value:s.token},{header:'Cookie',operation:'remove'},{header:'Referer',operation:'remove'},{header:'Authorization',operation:'remove'}]},condition:{regexFilter:`^${esc(s.server)}\\?op=image&`,resourceTypes:['image'],...(s.only.length?{initiatorDomains:s.only}:{}),excludedInitiatorDomains:excluded,requestMethods:['get']}});
    }
    if(s.media||s.fonts)out.push({id:4,priority:10,action:{type:'block'},condition:{...base,regexFilter:httpRegex,resourceTypes:[...(s.media?['media']:[]),...(s.fonts?['font']:[])]}});
    return out;
  }
  const bytes=n=>{let i=0;n=Math.max(0,Number(n)||0);while(n>=1000&&i<4){n/=1000;i++;}return `${new Intl.NumberFormat('it-IT',{maximumFractionDigits:i?1:0}).format(n)} ${['B','KB','MB','GB','TB'][i]}`;};
  return {defaults,profiles,empty,host,domain,list,matches,normalize,rules,esc,bytes,endpoint,imageRequest,imageScope,imageSizes,commonKeys,extraKeys,publicWords,localDomains};
})();
if(typeof module!=='undefined')module.exports=Hero;
