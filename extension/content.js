'use strict';
(() => {
 const api=globalThis.browser||chrome;
 let cfg=null;const retried=new WeakMap();const restored=new WeakMap();
 // Only URLs with observed terminal network failures, in this document's memory.
 const failed=new Map();let checkTimer=null,checkAt=0;
 const compressing=()=>cfg?.active&&cfg.proxyReady&&['compress','gray'].includes(cfg.mode);
 const visible=img=>{const r=img.getBoundingClientRect();return document.visibilityState!=='hidden'&&r.width>0&&r.height>0&&r.bottom>0&&r.right>0&&r.top<innerHeight&&r.left<innerWidth;};
 function scheduleCheck(delay=150){const at=Date.now()+delay;if(checkTimer!==null){if(checkAt<=at)return;clearTimeout(checkTimer);}checkAt=at;checkTimer=setTimeout(()=>{checkTimer=null;checkFailed();},delay);}
 function checkFailed(){
  const now=Date.now();let next=Infinity;
  for(const [url,t] of failed)if(now-t>=30000)failed.delete(url);else next=Math.min(next,now-t<3000?3000-(now-t):30000-(now-t));
  if(compressing()&&failed.size)for(const img of document.images){
   const t=failed.get(source(img));if(t===undefined||img.naturalWidth||!eligible(img))continue;
   // A selected candidate with an observed terminal failure may be stuck
   // without an error event. Give responsive replacement loads time first.
   if(img.complete||(now-t>=3000&&visible(img)))void restore(img,true,true);
  }
  if(next!==Infinity)scheduleCheck(Math.max(100,next));
 }
 function networkFailure(url){if(typeof url!=='string'||url.length>1800)return;
  if(!failed.has(url)){if(failed.size>=256)failed.delete(failed.keys().next().value);failed.set(url,Date.now());}
  scheduleCheck();
 }
 const send=async m=>{const r=await api.runtime.sendMessage(m);if(!r?.ok)throw Error(r?.error||'Extension unavailable');return r;};
 const source=img=>img.currentSrc||img.src;
 const eligible=img=>candidate(img)&&!!FeatherTrim.imageScope(source(img),cfg.coverage,cfg.cdnDomains);
 function gray(){document.documentElement?.toggleAttribute('data-feathertrim-gray',!!(cfg?.active&&cfg.mode==='gray'&&cfg.grayDisplay));}
 function candidate(img){try{const u=new URL(source(img));return /^https?:$/.test(u.protocol)&&u.hostname!==cfg?.proxyHost&&!cfg?.excluded?.some(d=>u.hostname===d||u.hostname.endsWith('.'+d));}catch{return false;}}
 // Preserve responsive candidates and attributes. A same-value relevant
 // attribute mutation asks the browser to select/load the image again.
 function retryImage(img){
  const picture=img.parentElement?.tagName==='PICTURE'?img.parentElement:null;
  if(picture||img.hasAttribute('srcset')){
   // Re-select without replacing the selected URL or discarding candidates.
   if(img.hasAttribute('src'))img.setAttribute('src',img.getAttribute('src'));
   else if(img.hasAttribute('srcset'))img.setAttribute('srcset',img.getAttribute('srcset'));
   else {const source=picture?.querySelector('source[srcset]');if(source)source.setAttribute('srcset',source.getAttribute('srcset'));}
  }else if(img.hasAttribute('src')){const value=img.getAttribute('src');img.removeAttribute('src');img.setAttribute('src',value);}
 }
 async function restore(img,fallback=false,fromNetwork=false){
  const url=source(img);if(!url||!candidate(img))return;
  let attempts=retried.get(img);if(!attempts){attempts=new Set();retried.set(img,attempts);}
  if(attempts.has(url)||attempts.size>=8)return;
  attempts.add(url);
  try{await send({type:'allow',url,fallback,fromNetwork});if(source(img)!==url||!img.isConnected||fallback&&img.naturalWidth)return;
   restored.set(img,url);img.removeAttribute('data-feathertrim-placeholder');retryImage(img);
  }catch{/* Bounded retries; do not loop. */}
 }
 function mark(img){if(!cfg?.active||cfg.mode!=='block')return;if(restored.get(img)===source(img)||!candidate(img)){img.removeAttribute('data-feathertrim-placeholder');return;}img.setAttribute('data-feathertrim-placeholder',cfg.preserve?(cfg.click?'click':'keep'):'collapse');}
 function scan(root){if(root instanceof HTMLImageElement)mark(root);if(root.querySelectorAll)for(const img of root.querySelectorAll('img'))mark(img);}
 document.addEventListener('securitypolicyviolation',e=>{
  if(cfg?.active&&cfg.proxyReady&&['compress','gray'].includes(cfg.mode)&&e.effectiveDirective==='img-src'&&FeatherTrim.host(e.blockedURI)===cfg.proxyHost)void send({type:'csp'}).catch(()=>{});
 });
 document.addEventListener('error',e=>{if(e.target instanceof HTMLImageElement&&cfg?.active){if(['compress','gray'].includes(cfg.mode)&&cfg.proxyReady&&eligible(e.target))void restore(e.target,true);else if(cfg.mode==='block')mark(e.target);}},true);
 document.addEventListener('load',e=>{if(e.target instanceof HTMLImageElement)mark(e.target);},true);
 // Recheck only previously failed candidates; no polling of ordinary lazy images.
 document.addEventListener('scroll',()=>{if(failed.size)scheduleCheck();},{passive:true,capture:true});
 document.addEventListener('visibilitychange',()=>{if(failed.size)scheduleCheck();});
 // A terminal message may precede content-script readiness. At document milestones
 // recover completed broken candidates only; never force an unstarted lazy image.
 function checkCompleted(){if(compressing())for(const img of document.images)if(img.complete&&!img.naturalWidth&&img.currentSrc&&eligible(img))void restore(img,true);}
 document.addEventListener('DOMContentLoaded',checkCompleted,{once:true});
 window.addEventListener('load',()=>{checkCompleted();if(failed.size)scheduleCheck();},{once:true});
 document.addEventListener('click',e=>{const img=e.target;if(img instanceof HTMLImageElement&&img.getAttribute('data-feathertrim-placeholder')==='click'){e.preventDefault();e.stopImmediatePropagation();void restore(img);}},true);
 function begin(){if(!document.documentElement)return;gray();scan(document);new MutationObserver(records=>{for(const r of records){if(r.type==='attributes'){if(r.target instanceof HTMLImageElement){mark(r.target);}}else for(const n of r.addedNodes)if(n.nodeType===1)scan(n);}if(failed.size)scheduleCheck();}).observe(document.documentElement,{subtree:true,childList:true,attributes:true,attributeFilter:['src','srcset']});}
 api.runtime.onMessage.addListener((m,sender,reply)=>{if(sender.id!==api.runtime.id)return false;if(m?.type==='image-terminal'){networkFailure(m.url);return false;}if(m?.type!=='restore-all')return false;(async()=>{const imgs=[...document.querySelectorAll('img[data-feathertrim-placeholder]')];for(const img of imgs)await restore(img);return imgs.length;})().then(count=>reply({count}),()=>reply({count:0}));return true;});
 send({type:'page'}).then(r=>{cfg=r;if(failed.size)scheduleCheck();checkCompleted();if(document.documentElement)begin();else document.addEventListener('DOMContentLoaded',begin,{once:true});}).catch(()=>{});
})();
