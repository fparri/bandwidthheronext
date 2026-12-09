'use strict';
(() => {
 const api=globalThis.browser||chrome;
 let cfg=null;const retried=new WeakMap();const restored=new WeakMap();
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
 async function restore(img,fallback=false){
  const url=source(img);if(!url||!candidate(img))return;
  let attempts=retried.get(img);if(!attempts){attempts=new Set();retried.set(img,attempts);}
  if(attempts.has(url)||attempts.size>=8)return;
  attempts.add(url);
  try{await send({type:'allow',url,fallback});if(source(img)!==url||!img.isConnected)return;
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
 document.addEventListener('click',e=>{const img=e.target;if(img instanceof HTMLImageElement&&img.getAttribute('data-feathertrim-placeholder')==='click'){e.preventDefault();e.stopImmediatePropagation();void restore(img);}},true);
 function begin(){if(!document.documentElement)return;gray();scan(document);new MutationObserver(records=>{for(const r of records){if(r.type==='attributes'){if(r.target instanceof HTMLImageElement){mark(r.target);}}else for(const n of r.addedNodes)if(n.nodeType===1)scan(n);}}).observe(document.documentElement,{subtree:true,childList:true,attributes:true,attributeFilter:['src','srcset']});}
 api.runtime.onMessage.addListener((m,sender,reply)=>{if(m?.type!=='restore-all'||sender.id!==api.runtime.id)return false;(async()=>{const imgs=[...document.querySelectorAll('img[data-feathertrim-placeholder]')];for(const img of imgs)await restore(img);return imgs.length;})().then(count=>reply({count}),()=>reply({count:0}));return true;});
 send({type:'page'}).then(r=>{cfg=r;if(cfg.active&&['compress','gray'].includes(cfg.mode)&&cfg.proxyReady){for(const img of document.images)if(img.complete&&!img.naturalWidth&&eligible(img))void restore(img,true);}if(document.documentElement)begin();else document.addEventListener('DOMContentLoaded',begin,{once:true});}).catch(()=>{});
})();
