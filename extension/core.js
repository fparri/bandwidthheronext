/* Native WebExtensions helpers. GPL-3.0-or-later; see LICENSE. */
'use strict';
const FeatherTrim = (() => {
  const defaults = {enabled:false, mode:'compress', profile:'balanced', quality:65, maxSide:1920, preserve:true, click:true, media:false, fonts:false, server:'', token:'', excluded:[], only:[], coverage:'extended', cdnDomains:[], grayDisplay:true};
  const profiles = {light:[85,2560], balanced:[65,1920], saving:[45,1280], extreme:[25,800]};
  const empty = {original:0, received:0, compressed:0, unchanged:0, blocked:0, html:0, htmlOriginal:0, htmlResult:0, attempted:0, trackedRedirects:0, settledRedirects:0, otherRedirectOutcomes:0, cancelled:0, networkFallback:0, proxyPauses:0, proxyStarts:0, unpairedProxyOutcomes:0, excludedLength:0, excludedInvalid:0, excludedAuthority:0, excludedSensitivePath:0, excludedEncoding:0, excludedFormat:0, excludedStandard:0, excludedSyntax:0, excludedParameters:0, excludedSensitiveQuery:0, errors:0, cached:0, fallback:0, missingHeaders:0, skipped:0, direct:0, originalCache:0, rateLimited:0, tooLarge:0, unchangedFormat:0, csp:0, lastHttp:0, lastNetworkError:'',lastReason:'',lastErrorHttp:0,lastErrorReason:''};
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
    s.excluded=list(s.excluded); s.only=list(s.only); s.cdnDomains=list(x.cdnDomains); s.coverage=['standard','extended','public'].includes(s.coverage)?s.coverage:'extended'; return Object.fromEntries(Object.keys(defaults).map(k=>[k,s[k]]));
  }
  const esc = s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
  // DNR treats every network image as a candidate. The policy is a small
  // grammar, not a catalog of combinations of CDN parameters.
  const commonKeys='w h q v x y width height quality id dpr size resize version ver format fm fit auto crop image img imwidth imdensity imformat'.split(' ');
  // Explicit public format selectors may be bare query flags (e.g. ?webp).
  const formatFlags=['webp','avif','jpg','jpeg','png','gif'];
  const publicWords='jpg jpeg png webp avif gif auto format compress format,compress compress,format crop clip fill scale max min contain cover inside outside center entropy faces top bottom left right true false lossless progressive low medium high default original clamp fillmax facearea facearea,fill scale-down pad pjpg solid transparent enhance enhance,compress compress,enhance'.split(' ');
  const localDomains=['localhost','local','internal','lan','home','test','invalid','example','onion'];
  const origin='^https?://[a-z0-9.-]+\\.[a-z]+/';
  const standard='^https://[a-z0-9.-]+\\.[a-z]+/[^?#]+\\.(?:jpe?g|png|webp|avif|gif)$';
  const extended=origin+'[^?#]+(?:\\?(?:(?:[a-z][a-z0-9_-]*=[a-z0-9.,-]+|'+formatFlags.join('|')+')(?:&|$))*)?$';
  // Explicit opt-in for public CDN hosts. Values are opaque; do not decode or
  // strip them. Permit up to two encoded padding equals at the end of a nonempty value.
  const publicPair='(?:[a-z][a-z0-9_-]*=(?:(?:[a-z0-9._~,+:-]|%2c|%3a|%20)+(?:%3d){0,2})?|'+formatFlags.join('|')+')';
  const publicQuery='^https://[a-z0-9.-]+\\.[a-z]+/[^?#]+\\?(?:'+publicPair+'(?:&|$))+$';
  const publicRE=new RegExp(publicQuery,'i');
  // Substring guards on keys (not values), plus exact protocol/identity keys.
  // An opaque value can still be private: this mode requires user consent.
  const publicGuards=[
    '[?&][a-z0-9_-]*(?:token|auth|sign|session|secret|password|credential|jwt|cookie|bearer)[a-z0-9_-]*=',
    '[?&][a-z0-9_-]*(?:key|nonce|ticket|email|account|policy|expires|expiry)[a-z0-9_-]*=',
    '[?&](?:sig|sid|uid|user|op|scope|side|gray|src|url|uri|redirect|redirect_uri|code|state|x-amz-[a-z0-9_-]*|x-goog-[a-z0-9_-]*|x-ms-[a-z0-9_-]*)=',
    '[?&][a-z0-9_-]+=eyj[a-z0-9_-]+\\.[a-z0-9_-]+\\.'
  ];
  const publicGuardRE=publicGuards.map(p=>new RegExp(p,'i'));
  // MediaWiki's public thumbnail provenance tuple, documented in File.php.
  // Match the complete query on known public media endpoints only; arbitrary
  // UTM values, extra fields and other destinations are not exempted.
  const provenanceHosts=['thumb.wikimedia.org','upload.wikimedia.org'];
  const provenanceSources=['[a-z]{2,3}\\.wikipedia\\.org','commons\\.wikimedia\\.org'];
  const provenance=provenanceSources.map(source=>'^https://[a-z]+\\.wikimedia\\.org/[^?#]+\\?utm_source='+source+'&utm_campaign=parser&utm_content=thumbnail$');
  const provenanceRE=provenance.map(p=>new RegExp(p,'i'));
  // RFC 3986: preserve the original escaped path. Permit space, colon, slash, parentheses, apostrophe, comma and exclamation
  // escapes (CDN transformations and file names), plus high
  // octets (as before). Reject encoded ASCII aliases, ambiguous delimiters and malformed
  // escapes before redirecting. Never decode the request sent to the origin.
  const sep='(?:/|%2f|;|%20)';
  const reserved='(?:private|secure|auth|oauth|login|account|session|token|signed|download-token)';
  const tracking='(?:favicon[^/?]*|pixel[^/?]*|cleardot[^/?]*|collect|pagead|generate_204|log204)';
  const nested='https?(?::|%3a)(?:/|%2f)(?:/|%2f)';
  const guardGroups={
    'sensitive-path':[
      '^[^?]*'+sep+reserved+'(?:'+sep+'|[?]|$)',
      '^[^?]+(?:token|signature|session|auth|password|credential|secret|jwt|sig|key)=',
      '^[^?]*@',
      // Embedded authorities are never dereferenced by FeatherTrim. Reject obvious
      // local/IP/port forms and userinfo as an additional privacy guard.
      '^https?://[^/]+/[^?]*'+nested+'(?:[0-9][0-9.]*|[a-z0-9-]+)(?:'+sep+'|[?]|$)',
      ...[localDomains.slice(0,4),localDomains.slice(4)].map(ds=>'^https?://[^/]+/[^?]*'+nested+'[a-z0-9.-]+\\.(?:'+ds.join('|')+')(?:'+sep+'|[?]|$)'),
      '^https?://[^/]+/[^?]*'+nested+'[^/%?]*(?::|%3a)'
    ],
    'path-encoding':[
      '^[^?]*%(?:[014567][0-9a-f]|3[0-9b-f]|2[2-6abde])',
      '^[^?]*%(?:[^0-9a-f]|[0-9a-f](?:[^0-9a-f]|$)|$)',
      '^https?://[^/]+/[^?]*(?:&|[\\\\<>])',
      '^[^?]*'+sep+'\\.\\.(?:'+sep+'|[?]|$)',
      '^https?://[^/]+/[^?#]*[^a-z0-9._~%+!,;=:/()?\'\\-]'
    ],
    'tracking-format':[
      '\\.(?:svgz?|ico)(?:[?]|$)',
      '^[^?]*'+sep+tracking+'(?:'+sep+'|[?]|$)',
      '^https?://(?:[^/]+\\.)?(?:google-analytics\\.com|doubleclick\\.net)/'
    ]
  };
  const bypassRegex=Object.values(guardGroups).flat();
  const compiledGuards=Object.entries(guardGroups).map(([reason,patterns])=>[reason,patterns.map(p=>new RegExp(p,'i'))]);
  const standardRE=new RegExp(standard,'i'),extendedRE=new RegExp(extended,'i');
  const numberValue=/^[0-9]{1,12}(?:[.,-][0-9]{1,12})*$/;
  function imageDecision(source,coverage='extended',domains=[]){
    const deny=reason=>({scope:'',reason});
    if(typeof source!=='string'||source.length>1800)return deny('url-length');
    let u;try{u=new URL(source);}catch{return deny('url-invalid');}
    if(!/^https?:$/.test(u.protocol)||!domain(u.hostname)||matches(u.hostname,localDomains)||!/[a-z]{2,63}$/i.test(u.hostname.split('.').at(-1))||u.username||u.password||u.port||u.hash)return deny('url-authority');
    for(const [reason,patterns] of compiledGuards)if(patterns.some(re=>re.test(source)))return deny(reason);
    if(coverage==='standard')return standardRE.test(source)?{scope:'standard',reason:''}:deny('standard');
    if(coverage==='public'&&matches(u.hostname,domains)){
      if(publicGuardRE.some(re=>re.test(source)))return deny('sensitive-query');
      if(publicRE.test(source))return {scope:'public',reason:''};
    }
    if(provenanceHosts.includes(u.hostname)&&provenanceRE.some(re=>re.test(source)))return {scope:'extended',reason:''};
    if(!extendedRE.test(source))return deny('query-syntax');
    const raw=u.search.slice(1).replace(/&$/,'');
    if(raw&&!raw.split('&').every(pair=>{const [key,value]=pair.toLowerCase().split('=');if(value===undefined)return formatFlags.includes(key);return commonKeys.includes(key)&&(numberValue.test(value)||publicWords.includes(value));}))return deny('query-policy');
    return {scope:'extended',reason:''};
  }
  const imageScope=(...args)=>imageDecision(...args).scope;
  const reasonLabel=reason=>/^error-upstream-http-[1-5][0-9]{2}$/.test(reason)?'Origin HTTP error '+reason.slice(-3):/^error-http-[1-5][0-9]{2}$/.test(reason)?'Proxy HTTP error '+reason.slice(-3):({'url-length':'URL too long','url-invalid':'Invalid URL','url-authority':'Host or credentials','sensitive-path':'Sensitive path','path-encoding':'Disallowed encoding','tracking-format':'Tracking or excluded format','standard':'Standard coverage','query-syntax':'Query syntax','query-policy':'Disallowed parameters','sensitive-query':'Potentially sensitive query',direct:'Direct original',cancelled:'Cancelled',compressed:'Compressed',unchanged:'Unchanged',cached:'Cache',errors:'Proxy error',missingHeaders:'Missing headers'}[reason]||'Other');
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
  const commonKeyGuards=dictionaryGuards([...commonKeys,...formatFlags],keyMarker,'=');
  const valueGuards=[...dictionaryGuards(publicWords,valueMarker,'(?:&|$)','0-9'),
    valueMarker+'[0-9][^&]*[a-z]',
    valueMarker+'[0-9][^&]*[.,-](?:[.,-]|&|$)',
    valueMarker+'[^&]*[0-9]{13}'
  ];
  const imagePrefix=(s,scope)=>`${s.server}?op=image&q=${s.quality}&side=${s.maxSide}&gray=${Number(s.mode==='gray')}&scope=${scope}&src=`;
  function imageRequest(s,source) {
    s=normalize(s);if(!s.server||!s.token)throw Error('Set up the HTTPS server and token first');
    const {scope,reason}=imageDecision(source,s.coverage,s.cdnDomains);
    if(!scope)throw Error('URL not allowed: '+reasonLabel(reason)+'. Use a public image with allowed parameters.');
    if(matches(host(source),[host(s.server)]))throw Error('Use an image on a different domain from the PHP server.');
    return imagePrefix(s,scope)+source;
  }
  function imageSizes(a,b){
    if(a==null||b==null||!/^\d+$/.test(String(a))||!/^\d+$/.test(String(b)))return null;
    a=Number(a);b=Number(b);return Number.isSafeInteger(a)&&Number.isSafeInteger(b)&&a>0&&b>0&&b<=a?{original:a,received:b,compressed:Number(b<a),unchanged:Number(b===a)}:null;
  }
  const exclusionCounters=Object.freeze({'url-length':'excludedLength','url-invalid':'excludedInvalid','url-authority':'excludedAuthority','sensitive-path':'excludedSensitivePath','path-encoding':'excludedEncoding','tracking-format':'excludedFormat',standard:'excludedStandard','query-syntax':'excludedSyntax','query-policy':'excludedParameters','sensitive-query':'excludedSensitiveQuery'});
  function anonymousStats(stats){
    const result=Object.fromEntries(Object.keys(empty).filter(k=>typeof empty[k]==='number').map(k=>[k,Number.isSafeInteger(stats?.[k])&&stats[k]>=0?stats[k]:0]));
    result.unobservedRedirects=Math.max(0,result.trackedRedirects-result.settledRedirects);
    return result;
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
      const publicCdn=s.coverage==='public'&&s.cdnDomains.length>0;
      if(publicCdn)out.push(redirect(45,'public',publicQuery,{requestDomains:s.cdnDomains},45));
      let id=1000;
      const guards=(patterns,condition={},priority=30)=>{for(const regexFilter of patterns)out.push({id:id++,priority,action:{type:'allow'},condition:{...base,...condition,regexFilter,resourceTypes:['image']}});};
      guards(bypassRegex,{},50);
      if(publicCdn)guards(publicGuards,{requestDomains:s.cdnDomains},60);
      if(mode==='extended'){
        // Above dictionary guards, below all path/security guards.
        provenance.forEach((pattern,i)=>out.push(redirect(41+i,'extended',pattern,{requestDomains:provenanceHosts},40)));
        guards(valueGuards);
        guards([keyMarker+'(?:'+formatFlags.join('|')+')=']);
        guards(commonKeyGuards);
      }
      out.push({id:3,priority:20,action:{type:'modifyHeaders',requestHeaders:[{header:'X-FeatherTrim-Token',operation:'set',value:s.token},{header:'Cookie',operation:'remove'},{header:'Referer',operation:'remove'},{header:'Authorization',operation:'remove'}]},condition:{regexFilter:`^${esc(s.server)}\\?op=image&`,resourceTypes:['image'],...(s.only.length?{initiatorDomains:s.only}:{}),excludedInitiatorDomains:excluded,requestMethods:['get']}});
    }
    if(s.media||s.fonts)out.push({id:4,priority:10,action:{type:'block'},condition:{...base,regexFilter:httpRegex,resourceTypes:[...(s.media?['media']:[]),...(s.fonts?['font']:[])]}});
    return out;
  }
  const bytes=n=>{let i=0;n=Math.max(0,Number(n)||0);while(n>=1000&&i<4){n/=1000;i++;}return `${new Intl.NumberFormat('en-US',{maximumFractionDigits:i?1:0}).format(n)} ${['B','KB','MB','GB','TB'][i]}`;};
  return {defaults,profiles,empty,host,domain,list,matches,normalize,rules,esc,bytes,endpoint,imageRequest,imageScope,imageDecision,reasonLabel,imageSizes,anonymousStats,exclusionCounters,commonKeys,publicWords,localDomains};
})();
if(typeof module!=='undefined')module.exports=FeatherTrim;
