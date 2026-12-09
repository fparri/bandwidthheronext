'use strict';
// Deterministic isolated DOM/clock harness: no network or native browser claim.
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const FeatherTrim=require('../extension/core.js');
let now=1000,seq=0;const timers=new Map();const sent=[],events={},winEvents={};let listener,mutate;
const url=n=>`https://cdn.example.net/${n}.jpg?width=200`;
class Img{
 constructor(n,{complete=false,naturalWidth=0,visible=true,responsive=false}={}){this.src=url(n);this.currentSrc=this.src;this.complete=complete;this.naturalWidth=naturalWidth;this.isConnected=true;this.visible=visible;this.attrs=new Map([['src',this.src]]);if(responsive)this.attrs.set('srcset',this.src+' 1x');this.writes=0;}
 getBoundingClientRect(){return this.visible?{width:50,height:50,left:0,top:0,right:50,bottom:50}:{width:50,height:50,left:0,top:5000,right:50,bottom:5050};}
 getAttribute(k){return this.attrs.get(k)??null;} hasAttribute(k){return this.attrs.has(k);}
 setAttribute(k,v){this.attrs.set(k,v);if(k==='src'||k==='srcset')this.writes++;} removeAttribute(k){this.attrs.delete(k);}
}
const images=[];const document={images,visibilityState:'visible',documentElement:{toggleAttribute(){}},querySelectorAll:()=>images,addEventListener:(k,fn)=>{events[k]=fn;}};
const chrome={runtime:{id:'test',onMessage:{addListener:fn=>{listener=fn;}},sendMessage:async m=>{if(m.type==='page')return {ok:true,active:true,proxyReady:true,mode:'compress',coverage:'extended',cdnDomains:[],proxyHost:'proxy.example.net',excluded:[]};sent.push(m);return {ok:true};}}};
const ctx=vm.createContext({chrome,FeatherTrim,HTMLImageElement:Img,document,window:{addEventListener:(k,f)=>{winEvents[k]=f;}},innerHeight:600,innerWidth:800,URL,Date:{now:()=>now},MutationObserver:class{constructor(f){mutate=f;}observe(){}},setTimeout:(fn,delay)=>{timers.set(++seq,{fn,at:now+delay});return seq;},clearTimeout:id=>timers.delete(id)});
const drain=async()=>{for(let i=0;i<8;i++)await Promise.resolve();};
async function advance(ms){const end=now+ms;while(true){const next=[...timers].filter(([,t])=>t.at<=end).sort((a,b)=>a[1].at-b[1].at)[0];if(!next)break;timers.delete(next[0]);now=next[1].at;next[1].fn();await drain();}now=end;await drain();}
const notice=(img,id='test')=>listener({type:'image-terminal',url:img.currentSrc},{id},()=>{});
(async()=>{
 vm.runInContext(fs.readFileSync('extension/content.js','utf8'),ctx);await drain();
 const broken=new Img('broken',{complete:true,responsive:true}),healthy=new Img('healthy',{complete:true,naturalWidth:20}),lazy=new Img('lazy',{visible:false}),stuck=new Img('stuck'),ordinary=new Img('ordinary');
 images.push(broken,healthy,lazy,stuck,ordinary);
 for(const img of [broken,healthy,lazy,stuck])notice(img);notice(ordinary,'other-extension');
 await advance(200);assert.deepEqual(sent.map(x=>x.url),[broken.src]);assert.equal(sent[0].fromNetwork,true);assert.equal(broken.getAttribute('srcset'),broken.src+' 1x');assert.equal(broken.writes,1);
 await advance(3000);assert(sent.some(x=>x.url===stuck.src));assert(!sent.some(x=>x.url===lazy.src||x.url===healthy.src||x.url===ordinary.src));
 // A new signal must preempt the pending expiry timer.
 const late=new Img('late',{complete:true});images.push(late);notice(late);await advance(200);assert(sent.some(x=>x.url===late.src));
 lazy.visible=true;events.scroll();await advance(200);assert(sent.some(x=>x.url===lazy.src));
 notice(broken);mutate([]);await advance(200);assert.equal(sent.filter(x=>x.url===broken.src).length,1);
 const milestone=new Img('milestone',{complete:true});images.push(milestone);events.DOMContentLoaded();await drain();assert(sent.some(x=>x.url===milestone.src&&!x.fromNetwork));
 const expired=new Img('expired',{visible:false});images.push(expired);notice(expired);await advance(31000);expired.visible=true;events.scroll();await advance(200);assert(!sent.some(x=>x.url===expired.src));
 assert.equal(ordinary.writes,0);assert.equal(healthy.writes,0);
 console.log('Content recovery: silent terminal, responsive, visible stalled, healthy/lazy bypass, bounded retry, expiry: OK (simulated DOM)');
})().catch(e=>{console.error(e);process.exitCode=1;});
