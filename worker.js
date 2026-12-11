import {archivePlan,generate} from './zip.js';
self.addEventListener('install',e=>e.waitUntil(self.skipWaiting()));
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
const queue=new Map(),home=new URL(self.registration.scope);
self.addEventListener('message',e=>{
 const s=e.source?.url;if(!s||!s.startsWith(home.href))return;
 const {key,files,name,id,type}=e.data||{};
 for(const [k,v] of queue)if(v.until<Date.now()&&!v.active)queue.delete(k);
 if(type==='abort'){queue.get(id)?.ctl.abort();queue.delete(id);return}
 if(type!=='zip'||!e.ports[0]||!/^Na_Zatorce_[a-z0-9_]+\.zip$/.test(name)||!Array.isArray(files))return;
 const item={key,plan:archivePlan(files),name,active:false,port:e.ports[0],until:Date.now()+60000,ctl:new AbortController()};
 queue.set(id,item);item.port.postMessage({url:new URL('download/'+id+'/'+name,home).href});
});
self.addEventListener('fetch',e=>{
 const pref=home.href+'download/';if(!e.request.url.startsWith(pref))return;
 const [id,name]=e.request.url.slice(pref.length).split('/'),r=queue.get(id);
 if(!r||r.name!==name||r.active||r.until<Date.now()){e.respondWith(new Response('Spusťte stažení znovu z galerie.',{status:404}));return}
 r.active=true;
 let finish;const done=new Promise(res=>finish=res);e.waitUntil(done);
 const g=generate(r.key,r.plan,r.ctl.signal,(n,total)=>r.port.postMessage({n,total}));
 const close=event=>{queue.delete(id);r.port.postMessage(event);finish()};
 const stream=new ReadableStream({async pull(controller){
  try{const item=await g.next();if(item.done){controller.close();close({done:true})}else controller.enqueue(item.value)}
  catch(e){controller.error(e);close({error:true})}
 },cancel(){r.ctl.abort();close({cancelled:true})}});
 e.respondWith(new Response(stream,{headers:{'Content-Type':'application/zip','Content-Disposition':'attachment; filename="'+name+'"','Content-Length':String(r.plan.sz),'Cache-Control':'no-store'}}))
});
