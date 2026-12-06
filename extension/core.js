/* Native WebExtensions helpers. MIT; see LICENSE. */
'use strict';
const Hero = (() => {
  const defaults = {enabled:false, mode:'compress', profile:'balanced', quality:65, maxSide:1920, preserve:true, click:true, media:false, fonts:false, server:'', token:'', excluded:[], only:[]};
  const profiles = {light:[85,2560], balanced:[65,1920], saving:[45,1280], extreme:[25,800]};
  const empty = {original:0, received:0, compressed:0, unchanged:0, blocked:0, html:0, htmlOriginal:0, htmlResult:0};
  const host = s => {try {return new URL(s).hostname.toLowerCase();} catch {return '';}};
  const domain = s => /^[a-z0-9](?:[a-z0-9.-]*[a-z0-9])?$/i.test(s) && s.includes('.') && !s.includes('..');
  const list = a => [...new Set((Array.isArray(a)?a:[]).map(x=>String(x).trim().toLowerCase()).filter(domain))].slice(0,200);
  const matches = (h,a) => a.some(d=>h===d||h.endsWith('.'+d));
  const endpoint = s => {try {const u=new URL(s); return u.protocol==='https:' && !u.username && !u.password && !u.search && !u.hash && !u.port && /\/index\.php$/.test(u.pathname) && /^[a-z0-9._~/-]+$/i.test(u.pathname) ? u.href : ''; } catch {return '';}};
  const integer=(n,min,max,f)=>Number.isInteger(Number(n))&&n!==''&&Number(n)>=min&&Number(n)<=max?Number(n):f;
  function normalize(x={}) {
    const s={...defaults,...x};
    for(const k of ['enabled','preserve','click','media','fonts']) s[k]=s[k]===true;
    s.mode=['original','compress','gray','block'].includes(s.mode)?s.mode:'compress';
    s.profile=Object.hasOwn(profiles,s.profile)||s.profile==='custom'?s.profile:'balanced';
    [s.quality,s.maxSide]=s.profile==='custom'?[integer(s.quality,10,95,65),integer(s.maxSide,0,4096,1920)]:profiles[s.profile];
    s.server=endpoint(s.server); s.token=/^[a-f0-9]{64}$/i.test(s.token)?s.token:'';
    s.excluded=list(s.excluded); s.only=list(s.only); return Object.fromEntries(Object.keys(defaults).map(k=>[k,s[k]]));
  }
  const esc = s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
  // Deliberately only unparameterized public-looking raster URLs; the server validates DNS independently.
  const imageRegex = '^https://[a-z0-9-]+(?:\\.[a-z0-9-]+)+/[^?#&\\\\]*\\.(?:jpe?g|png|webp|avif)$';
  const httpRegex = '^https?://';
  function rules(s) {
    s=normalize(s); if(!s.enabled)return [];
    const excluded=[...new Set([...s.excluded,...(s.server?[host(s.server)]:[]),'localhost','local','internal','lan','home','test','invalid'])];
    const base={excludedInitiatorDomains:excluded,excludedRequestDomains:excluded,...(s.only.length?{initiatorDomains:s.only}:{}),requestMethods:['get']};
    const out=[];
    if(s.mode==='block') out.push({id:1,priority:10,action:{type:'redirect',redirect:{extensionPath:s.preserve?'/placeholder.svg':'/blank.svg'}},condition:{...base,regexFilter:httpRegex,resourceTypes:['image']}});
    if(['compress','gray'].includes(s.mode)&&s.server&&s.token){
      out.push({id:2,priority:10,action:{type:'redirect',redirect:{regexSubstitution:`${s.server}?op=image&q=${s.quality}&side=${s.maxSide}&gray=${Number(s.mode==='gray')}&src=\\0`}},condition:{...base,regexFilter:imageRegex,resourceTypes:['image']}});
      out.push({id:3,priority:20,action:{type:'modifyHeaders',requestHeaders:[{header:'X-Hero-Token',operation:'set',value:s.token},{header:'Cookie',operation:'remove'},{header:'Referer',operation:'remove'},{header:'Authorization',operation:'remove'}]},condition:{regexFilter:`^${esc(s.server)}\\?op=image&`,resourceTypes:['image'],...(s.only.length?{initiatorDomains:s.only}:{}),excludedInitiatorDomains:excluded,requestMethods:['get']}});
    }
    if(s.media||s.fonts)out.push({id:4,priority:10,action:{type:'block'},condition:{...base,regexFilter:httpRegex,resourceTypes:[...(s.media?['media']:[]),...(s.fonts?['font']:[])]}});
    return out;
  }
  const bytes=n=>{let i=0;n=Math.max(0,Number(n)||0);while(n>=1000&&i<4){n/=1000;i++;}return `${new Intl.NumberFormat('it-IT',{maximumFractionDigits:i?1:0}).format(n)} ${['B','KB','MB','GB','TB'][i]}`;};
  return {defaults,profiles,empty,host,domain,list,matches,normalize,rules,esc,bytes,endpoint};
})();
if(typeof module!=='undefined')module.exports=Hero;
