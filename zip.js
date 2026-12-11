const enc=new TextEncoder();
export async function read(key,file,base='media/',signal){
 for(let attempt=0;attempt<3;attempt++){
  try{
   const res=await fetch(new URL(base+file,import.meta.url),{signal,cache:attempt?'reload':'default',credentials:'omit'});
   if(!res.ok)throw Error('HTTP '+res.status);
   const b=new Uint8Array(await res.arrayBuffer());
   return new Uint8Array(await crypto.subtle.decrypt({name:'AES-GCM',iv:b.subarray(0,12),additionalData:enc.encode(file)},key,b.subarray(12)));
  }catch(e){if(signal?.aborted||e.name==='OperationError'||attempt===2)throw e;await new Promise(r=>setTimeout(r,850*(attempt+1)))}
 }
}
function bytes(n,fields){
 let b=new Uint8Array(n),v=new DataView(b.buffer),pos=0;
 for(let [type,x] of fields){if(type===4)v.setUint32(pos,x,true);else v.setUint16(pos,x,true);pos+=type}return b
}
export function archivePlan(files){
 let offset=0,tail=[],tailLen=0;
 const parts=files.map(f=>{
  const name=enc.encode(f.path||f.name),common=[[2,20],[2,2048],[2,0],[2,0],[2,((2026-1980)<<9)+(12<<5)+12],[4,f.crc],[4,f.len],[4,f.len],[2,name.length],[2,0]];
  const h=bytes(30+name.length,[[4,0x04034b50],...common]);h.set(name,30);
  const c=bytes(46+name.length,[[4,0x02014b50],[2,20],...common,[2,0],[2,0],[2,0],[4,0],[4,offset]]);c.set(name,46);
  offset+=h.length+f.len;tailLen+=c.length;tail.push(c);return {h,f}
 });
 tail.push(bytes(22,[[4,0x06054b50],[2,0],[2,0],[2,files.length],[2,files.length],[4,tailLen],[4,offset],[2,0]]));
 return {parts,tail,sz:offset+tailLen+22}
}
export async function* generate(key,plan,signal,tick){
 let i=0;
 for(const {h,f} of plan.parts){
  tick(i,plan.parts.length);const b=await read(key,f.f+'.bin',f.base,signal);
  if(b.byteLength!==f.len||signal.aborted)throw Error('Incomplete file');
  yield h;yield b;i++
 }
 for(const t of plan.tail)yield t;
}
