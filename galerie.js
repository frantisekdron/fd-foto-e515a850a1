import {read,archivePlan,generate} from './zip.js';
const $=id=>document.getElementById(id), create=(tag,text,cls)=>{const a=document.createElement(tag);if(text!=null)a.textContent=text;if(cls)a.className=cls;return a};
const paths={
 download:'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',down:'m6 9 6 6 6-6',image:'M3 4h18v16H3z M3 17l5-6 4 4 3-3 6 6 M16 8h.1',
 archive:'M3 5h18v4H3zM5 9v11h14V9M10 13h4',left:'m15 5-7 7 7 7',right:'m9 5 7 7-7 7',split:'m9 7-5 5 5 5m6-10 5 5-5 5',
 expand:'M4 9V4h5M15 4h5v5M4 15v5h5m6 0h5v-5',
 comment:'M20 14a4 4 0 0 1-4 4H9l-5 3v-6a4 4 0 0 1-1-3V8a4 4 0 0 1 4-4h9a4 4 0 0 1 4 4z',check:'m4 12 5 5L20 6',
 x:'M5 5l14 14m0-14L5 19',pin:'M19 10c0 5-7 12-7 12S5 15 5 10a7 7 0 1 1 14 0ZM15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0Z',
 send:'M3 4l18 8-18 8 3-8zM6 12h15',refresh:'M20 11a8 8 0 1 0-2 7M20 5v6h-6'};
function icon(el,name){el.innerHTML='<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="'+paths[name]+'"/></svg>'}
document.querySelectorAll('i[data-i]').forEach(i=>icon(i,i.dataset.i));
const labels=['Originál','Úprava'],titles=['original','uprava'],v=1,num=i=>String(i+1).padStart(2,'0'),compact=matchMedia('(max-width:740px)'),short=matchMedia('(max-width:930px)');
let shots,plan,api,key,auth,scope,i=0,mark=false,notes=[],loadingID=0,netID=0,toast,historyOn='',thumbVer=-1,ready=false,sending=false,approving=false;
const rev=k=>[0,6][k],shot=()=>shots[i],isPanel=()=>!$('panel').hidden,big=()=>document.body.classList.contains('big'),sel=()=>shot().versions[v],storeID=()=>scope+':'+shot().id+':'+rev(v),group=(j=i,k=v)=>notes.filter(n=>n.photo===shots[j].id&&n.revision===rev(k)),approved=(j=i,k=v)=>group(j,k).some(n=>n.state==='approved'),comments=(j=i,k=v)=>group(j,k).filter(n=>n.state!=='approved').reverse();
function notify(t,d=3400){clearTimeout(toast);$('notice').textContent=t;$('notice').hidden=false;toast=setTimeout(()=>$('notice').hidden=true,d)}
function uiBusy(b){$('loading').hidden=!b;$('loading').textContent='Načítám…';$('frame').setAttribute('aria-busy',b)}
function size(){
 if(!shots)return;
 const box=$('stage'),a=shot().width/shot().height;
 let w=box.clientWidth;if(!compact.matches||big())w=Math.min(w,box.clientHeight*a);
 $('frame').style.width=w+'px';$('frame').style.height=(w/a)+'px'
}
new ResizeObserver(size).observe($('stage'));window.addEventListener('resize',size);
const cache=new Map();
async function imgURL(f){
 if(cache.has(f))return cache.get(f);
 let p=read(key,f+'.bin').then(async data=>{
  const url=URL.createObjectURL(new Blob([data],{type:data[0]===137?'image/png':'image/jpeg'}));
  const img=new Image();img.src=url;await img.decode();return url
 }).catch(e=>{cache.delete(f);throw e});cache.set(f,p);return p
}
function refreshThumbs(){
 const ver=v;
 if(thumbVer!==v){
  thumbVer=ver;$('rail').replaceChildren();
  shots.forEach((s,j)=>{
   const el=create('button'),img=create('img'),n=create('span',null,'badge');
   img.alt='';el.title=num(j)+' · '+s.title;el.setAttribute('aria-label',el.title);
   el.append(img,n);el.onclick=()=>jump(j);$('rail').append(el);
   const get=()=>imgURL(s.versions[ver].f+'-s').then(url=>img.src=url).catch(()=>{img.alt=num(j);el.addEventListener('pointerenter',get,{once:true})});get();
  })
 }
 const rail=$('rail'),active=rail.children[i];
 [...rail.children].forEach((el,j)=>{el.setAttribute('aria-current',i===j);const b=el.lastChild;let n=comments(j).length;b.textContent=(approved(j)?'✓':'')+(n?n:'');b.hidden=!b.textContent});
 let r=active.getBoundingClientRect(),q=rail.getBoundingClientRect();
 if(r.left<q.left+1||r.right>q.right-1)rail.scrollLeft+=r.left+r.width/2-q.left-q.width/2
}
function jump(j){
 i=(j+shots.length)%shots.length;
 historyOn='';setMark(false);menu(false);draw()
}
const setAttr=(id,on)=>$(id).setAttribute('aria-pressed',String(on));
async function draw(){
 const cur=++loadingID;size();$('split').hidden=true;$('pins').hidden=true;
 $('shot').alt=shot().title+' · '+labels[v];
 $('counter').innerHTML=num(i)+' <span>/ '+shots.length+'</span>';
 $('title').textContent=shot().title;
 $('disclosure').textContent='Letní vizualizace · '+shot().width+' × '+shot().height+' px';
 $('under').alt=shot().title+' · Originál';
 const file=sel().f;
 const a=imgURL(file+'-p'),b=imgURL(shot().versions[0].f+'-p');
 if(!$('shot').src||$('shot').dataset.f!==file){uiBusy(true);$('shot').style.visibility='hidden'}
 refreshThumbs();renderNotes();renderDraft();dlMenu();
 try{
  const [url,under]=await Promise.all([a,b]);if(cur!==loadingID)return;
  $('shot').src=url;$('shot').dataset.f=file;$('shot').style.visibility='visible';
  $('under').src=under;
  $('split').hidden=mark;$('pins').hidden=!isPanel()||big();uiBusy(false);slide();
  const pos=i;setTimeout(()=>{if(cur!==loadingID)return;
   for(const [j,k] of [(pos+1)%shots.length,(pos+shots.length-1)%shots.length].flatMap(j=>[[j,0],[j,1]])){
    const pre=shots[j].versions[k].f+'-p';if(!cache.has(pre)&&!navigator.connection?.saveData)imgURL(pre).catch(()=>{})
   }
  },320)
 }catch{if(cur===loadingID){$('loading').hidden=false;const retry=create('button','Obnovit fotografii');retry.onclick=draw;$('loading').replaceChildren(retry)}}
}
function toggleZoom(){
 const on=!big();document.body.classList.toggle('big',on);icon($('zoom').firstChild,on?'x':'expand');
 $('zoom').setAttribute('aria-label',on?'Zavřít zvětšení':'Zvětšit fotografii');$('zoom').title=on?'Zavřít (Esc)':'Zvětšit fotografii (F)';
 if(on){setMark(false);window.scrollTo(0,0)}
 $('pins').hidden=big()||!isPanel();size()
}
function panel(on){
 document.body.classList.toggle('panel',on);$('panel').hidden=!on;$('comments').setAttribute('aria-expanded',on);
 if(!on){historyOn='';setMark(false)}

 $('pins').hidden=!on||big();size();renderNotes();
 if(on){sync();if(short.matches)setTimeout(()=>$('panel').scrollIntoView({block:'nearest',behavior:'smooth'}),30)}
 else if(short.matches)window.scrollTo(0,0)
}
const slider=$('slider');
function slide(){
 const pct=Number(slider.value),width=$('frame').clientWidth;
 $('split').style.setProperty('--p',pct+'%');
 $('labelBefore').hidden=width*pct/100<100;
 $('labelAfter').hidden=width*(100-pct)/100<94;
 $('handle').style.setProperty('--shift', (Math.min(width-23,Math.max(23,width*pct/100))-width*pct/100)+'px');
 slider.setAttribute('aria-valuetext','Originál '+pct+' %, úprava '+(100-pct)+' %');
}
new ResizeObserver(slide).observe($('frame'));
slider.oninput=slide;
let dragID;
function moveBar(e){
 const r=slider.getBoundingClientRect();
 slider.value=Math.round((e.clientX-r.left)*100/r.width);slide();
}
slider.onpointerdown=e=>{
 if(!e.isPrimary||e.button!==0)return;
 e.preventDefault();dragID=e.pointerId;slider.setPointerCapture(dragID);moveBar(e)
};
slider.onpointermove=e=>{if(e.pointerId===dragID)moveBar(e)};
slider.onpointerup=e=>{if(e.pointerId===dragID){moveBar(e);dragID=undefined;slider.blur()}};
slider.onlostpointercapture=slider.onpointercancel=()=>{dragID=undefined};
$('zoom').onclick=toggleZoom;
$('comments').onclick=()=>panel(!isPanel());$('close').onclick=()=>panel(false);
$('next').onclick=()=>jump(i+1);$('prev').onclick=()=>jump(i-1);
document.addEventListener('keydown',e=>{
 if(!ready||e.metaKey||e.ctrlKey||e.altKey||e.isComposing)return;
 if(e.key==='Escape'){if(!$('menu').hidden)menu(false);else if(big())toggleZoom();else if(mark)setMark(false);else if(isPanel())panel(false);return}
 if(/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)||e.target.isContentEditable)return;
 if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();jump(i+(e.key==='ArrowRight'?1:-1))}

 if(e.key.toLowerCase()==='f')toggleZoom()
});
const drafts=new Map();
function draft(id=storeID()){
 if(!drafts.has(id)){
  let data;try{data=JSON.parse(localStorage.getItem(id))}catch{}
  drafts.set(id,Array.isArray(data)&&data.length?data:[{id:crypto.randomUUID(),point:null,text:''}])
 }
 return drafts.get(id)
}
function keep(id=storeID()){
 try{const a=draft(id);if(a.length>1||a[0].text)localStorage.setItem(id,JSON.stringify(a));else localStorage.removeItem(id)}catch{}
}
function setMark(on){
 mark=on;setAttr('mark',on);$('mark').lastChild.textContent=on?'Zrušit výběr':'Označit místo';$('frame').classList.toggle('marking',on);
 $('split').hidden=on||!$('loading').hidden;
 if(on){
  if(short.matches)$('frame').scrollIntoView({block:'center',behavior:'smooth'});
  notify('Klepněte na místo ve fotografii.',2300)
 }
}
$('mark').onclick=()=>setMark(!mark);
$('frame').onclick=e=>{
 if(!mark||e.target.closest('button')||!$('loading').hidden)return;
 const r=$('frame').getBoundingClientRect(),point={x:Math.round((e.clientX-r.left)/r.width*1000),y:Math.round((e.clientY-r.top)/r.height*1000)};
 const row={id:crypto.randomUUID(),point,text:''};draft().push(row);keep();setMark(false);$('notice').hidden=true;
 renderDraft();renderPins();focusRow(row.id)
};
function focusRow(id){
 historyOn=id;renderPins();const el=$('note-'+id);
 if(el){el.scrollIntoView({block:'nearest'});if(el.tagName==='TEXTAREA')el.focus({preventScroll:true})}
}
function pinClick(id){
 historyOn=historyOn===id?'':id;renderPins();
 if(short.matches)$('frame').scrollIntoView({block:'center',behavior:'smooth'})
}
function renderPins(){
 $('pins').replaceChildren();if(!isPanel())return;
 const add=(n,t,local)=>{
  const p=create('button',t,'pin'+(local?' draft':'')+(historyOn===n.id?' on':''));
  p.style.left='clamp(16px,'+n.point.x/10+'%,100% - 16px)';p.style.top='clamp(16px,'+n.point.y/10+'%,100% - 16px)';
  p.setAttribute('aria-label','Bod '+t);p.title=n.text;p.onclick=e=>{e.stopPropagation();focusRow(n.id)};
  $('pins').append(p)
 };
 let z=0;comments().forEach(n=>{if(n.point)add(n,++z,false)});draft().forEach(n=>{if(n.point)add(n,++z,true)})
}
function renderDraft(){
 const id=storeID(),rows=draft(),z=comments().filter(n=>n.point).length;
 $('draft').replaceChildren();
 rows.forEach((row,j)=>{
  if(row.point){
   const line=create('div',null,'toprow pointrow'),a=create('button','Bod '+(j+z)),x=create('button','Odebrat');
   a.onclick=()=>pinClick(row.id);x.onclick=()=>{rows.splice(j,1);keep(id);renderDraft();renderPins()};x.disabled=sending;
   line.append(a,x);$('draft').append(line)
  }
  const input=create('textarea');input.id='note-'+row.id;input.rows=2;input.disabled=sending;
  input.placeholder=j?'Co upravit na tomto místě?':'Komentář k celé fotografii…';input.setAttribute('aria-label',j?'Komentář k bodu '+(z+j):'Komentář k celé fotografii');
  input.maxLength=1600;input.value=row.text;input.oninput=()=>{row.text=input.value;keep(id)};$('draft').append(input)
 });
 $('send').disabled=sending;$('mark').disabled=sending
}
function renderNotes(){
 const ok=approved(),rows=comments();$('who').textContent=num(i)+' · '+shot().title+' · '+labels[v];
 $('count').hidden=!rows.length;$('count').textContent=rows.length;
 $('approve').lastChild.textContent=ok?'Schváleno':'OK';$('approve').title=ok?'Zrušit schválení':'Schválit fotografii';
 $('approve').setAttribute('aria-label',$('approve').title);$('approve').disabled=approving;setAttr('approve',ok);
 $('summary').textContent=shots.filter((s,j)=>approved(j)).length+' / '+shots.length+' schváleno';
 $('history').replaceChildren();$('past').textContent='Historie'+(rows.length?' ('+rows.length+')':'');
 if(!rows.length&&!ok)$('history').append(create('p','Zatím bez komentářů.'));
 if(ok)$('history').append(create('p','✓ Úprava schválena.'));
 let z=0;
 for(const n of rows){
  const entry=create('article');entry.id='note-'+n.id;
  if(n.point){const b=create('button','Bod '+(++z));b.onclick=()=>pinClick(n.id);entry.append(b)}
  entry.append(create('small',new Date(n.created).toLocaleString('cs-CZ',{dateStyle:'short',timeStyle:'short'})),document.createTextNode(n.text));
  if(n.answer)entry.append(create('p','FD Studio · '+n.answer));$('history').append(entry)
 }
 renderPins();refreshThumbs()
}
async function request(data){
 const r=await fetch(api,{method:data?'POST':'GET',headers:{Authorization:'Bearer '+auth,...(data?{'Content-Type':'application/json'}:{})},body:data&&JSON.stringify(data),signal:AbortSignal.timeout(21000),cache:'no-store',credentials:'omit'});
 if(!r.ok)throw Error('HTTP '+r.status);return await r.json()
}
function offline(text){$('network').hidden=!text;$('network').textContent=text||''}
async function sync(){
 const id=++netID;
 try{const result=await request();if(id!==netID)return;
  notes=result.notes;offline('');renderNotes();
 }catch{if(id===netID)offline('Komentáře se nepodařilo načíst. Zkontrolujte připojení a obnovte historii.')}
}
$('refresh').onclick=sync;
$('send').onclick=async()=>{
 if(sending)return;
 const id=storeID(),rows=draft(id),photo=shot().id,revision=rev(v),submit=rows.filter(n=>n.text.trim());
 const empty=rows.find(n=>n.point&&!n.text.trim());
 if(empty||!submit.length){focusRow((empty||rows[0]).id);notify(empty?'Doplňte komentář k bodu.':'Napište komentář.');return}
 sending=true;setMark(false);renderDraft();offline('');
 let failed=false;
 for(const n of submit){
  try{
   await request({action:'add',photo,revision,id:n.id,text:n.text.trim(),point:n.point});
   if(n.point)rows.splice(rows.indexOf(n),1);else rows[0]={id:crypto.randomUUID(),point:null,text:''};
   keep(id)
  }catch{failed=true;break}
 }
 await sync();sending=false;renderDraft();renderPins();
 if(failed){offline('Některé komentáře se neuložily. Text zůstal rozepsaný, zkuste odeslání znovu.');notify('Odeslání se nezdařilo. Zkuste to znovu.')}
 else notify(submit.length===1?'Uloženo.':'Komentáře jsou uložené.')
};
$('approve').onclick=async()=>{
 if(approving)return;const ok=approved(),photo=shot().id,revision=rev(v);approving=true;renderNotes();
 try{
  const result=await request({action:ok?'unapprove':'approve',photo,revision});
  ++netID;notes=notes.filter(n=>!(n.photo===photo&&n.revision===revision&&n.state==='approved'));if(!ok)notes.push(result.note);
  notify(ok?'Schválení bylo zrušeno.':'Fotografie schválena.');await sync()
 }catch{notify('Schválení se nepodařilo uložit. Zkuste to znovu.')}
 finally{approving=false;renderNotes()}
};
window.addEventListener('focus',()=>{if(ready)sync()});window.addEventListener('online',()=>{if(ready)sync()});
function positionMenu(){
 if($('menu').hidden)return;
 const r=$('download').getBoundingClientRect(),h=innerHeight,w=innerWidth,box=$('menu');
 const topRoom=r.top-17,bottomRoom=h-r.bottom-17,above=topRoom>=bottomRoom;
 box.style.right=Math.max(10,w-r.right)+'px';
 box.style.maxHeight=Math.max(120,above?topRoom:bottomRoom)+'px';
 box.style.bottom=above?Math.max(10,h-r.top+7)+'px':'auto';
 box.style.top=above?'auto':Math.max(10,r.bottom+7)+'px'
}
function menu(open){$('menu').hidden=!open;$('download').setAttribute('aria-expanded',open);if(open)positionMenu()}
window.addEventListener('resize',positionMenu);window.addEventListener('scroll',positionMenu,{passive:true});
$('download').onclick=()=>menu($('menu').hidden);
document.addEventListener('pointerdown',e=>{if(!e.target.closest('.download'))menu(false)});
const mb=n=>n>1e9?(n/1e9).toLocaleString('cs-CZ',{maximumFractionDigits:2})+' GB':Math.round(n/1e6)+' MB';
let downloading=null;
function dlMenu(){
 $('nativePNG').hidden=i!==0;
 $('nativePNG').onclick=async()=>{
  menu(false);
  try{
   const url=await imgURL(shots[0].versions[v].f+'-p');
   const a=create('a');a.href=url;a.download='01_Na_Zatorce_0578.png';document.body.append(a);a.click();a.remove();
  } catch {notify('Náhled se nepodařilo stáhnout. Zkuste to znovu.')}
 };
 $('singleTitle').textContent='JPG · '+mb(sel().len);
 $('beforeTitle').textContent='JPG · '+mb(shot().versions[0].len);
 $('beforeFile').onclick=()=>download([shot().versions[0]],shot().versions[0].name);
 if($('sets').childElementCount)return;
 [1,0].forEach(k=>{const s=k?'Úpravy':'Originály';
  const a=create('button'),svg=create('i'),b=create('span',s);
  icon(svg,'archive');b.append(create('small',shots.length+' fotografií · '+mb(plan.size[k])));a.append(svg,b);
  a.onclick=()=>download(shots.map(t=>t.versions[k]),'Na_Zatorce_'+titles[k]+'.zip');$('sets').append(a)
 });
 $('allSize').textContent=(shots.length*2)+' fotografií · '+mb(plan.size.reduce((a,b)=>a+b));
 $('single').onclick=()=>download([sel()],sel().name);
 $('all').onclick=()=>download(titles.flatMap((dir,k)=>shots.map(t=>({...t.versions[k],path:dir+'/'+t.versions[k].name}))),'Na_Zatorce_vse.zip')
}
function save(url,name){
 if(!url.startsWith('blob:')){const frame=create('iframe');frame.title='Stažení fotografií';frame.hidden=true;frame.src=url;document.body.append(frame);setTimeout(()=>frame.remove(),3600000);return}
 const link=create('a');link.href=url;link.download=name;document.body.append(link);link.click();link.remove();
 if(url.startsWith('blob:'))setTimeout(()=>URL.revokeObjectURL(url),120000)
}
function tick(n,total){
 $('progressText').textContent=total>1?'Připravuji ZIP · '+(n+1)+' z '+total:'Stahuji fotografii…';
 if(total===1)$('meter').removeAttribute('value');else $('meter').value=100*(n+.2)/total
}
async function download(files,name){
 menu(false);if(downloading){notify('Počkejte prosím na dokončení stahování.');return}
 const id=crypto.randomUUID(),ctl=new AbortController(),signal=ctl.signal,sw=navigator.serviceWorker?.controller;
 downloading=ctl;$('progress').hidden=false;tick(0,files.length);
 $('stop').onclick=()=>{ctl.abort();sw?.postMessage({type:'abort',id})};
 try{
  if(files.length===1){const f=files[0],b=await read(key,f.f+'.bin',f.base,signal);
   if(b.length!==f.len||signal.aborted)throw Error('Missing');save(URL.createObjectURL(new Blob([b],{type:'image/jpeg'})),name);return
  }
  if(sw&&sw.scriptURL===new URL('worker.js',location.href).href){
   let started=false;
   try{
    await new Promise((resolve,reject)=>{
     const {port1,port2}=new MessageChannel();let timeout;
     const finish=e=>{clearTimeout(timeout);port1.close();if(e)reject(e);else resolve()};
     const deadline=ms=>{clearTimeout(timeout);timeout=setTimeout(()=>finish(Error('Timeout')),ms)};
     signal.addEventListener('abort',()=>finish(Error('Cancel')),{once:true});
     port1.onmessage=({data})=>{
      if(data.url){save(data.url,name);deadline(14000)}
      else if(data.cancelled){ctl.abort();finish(Error('Cancel'))}
      else if(data.done)finish();else if(data.error)finish(Error('Download'));else{started=true;tick(data.n,data.total);deadline(240000)}
     };
     deadline(4500);sw.postMessage({type:'zip',id,files,name,key},[port2])
    });
    return
   }catch(e){if(signal.aborted||started)throw e}
  }
  const parts=[];
  for await (const b of generate(key,archivePlan(files),signal,tick))parts.push(new Blob([b]));
  if(!signal.aborted)save(URL.createObjectURL(new Blob(parts,{type:'application/zip'})),name)
 }catch{notify(signal.aborted?'Stahování zrušeno.':'Soubor se nepodařilo stáhnout. Ověřte připojení a zkuste to znovu.',6500)}
 finally{downloading=null;$('progress').hidden=true}
}
async function init(){
 const value=new URLSearchParams(location.hash.slice(1)).get('k');
 if(!value||!/^[a-zA-Z0-9_-]{43}$/.test(value)){$('lockText').textContent='Otevřete celý odkaz na galerii včetně přístupového klíče.';return}
 try{
  const c=await (await fetch('./config.json')).json();api=c.api;scope=c.slug;
  key=await crypto.subtle.importKey('raw',Uint8Array.from(atob(value.replaceAll('-','+').replaceAll('_','/')+'='),x=>x.charCodeAt(0)),{name:'AES-GCM'},false,['decrypt']);
  auth=btoa(String.fromCharCode(...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode('review:'+value))))).replaceAll('+','-').replaceAll('/','_').replaceAll('=','');
  plan=JSON.parse(new TextDecoder().decode(await read(key,'plan-e.bin')));shots=plan.shots;
  $('project').textContent=plan.title;document.title=plan.title+' · FD Studio';
  $('lock').hidden=true;$('app').hidden=false;ready=true;
  jump(0);sync();
  if('serviceWorker' in navigator)navigator.serviceWorker.register('./worker.js',{type:'module',updateViaCache:'none'}).catch(()=>{});
 }catch(e){$('lockText').textContent=e.name==='OperationError'?'Přístupový klíč nesouhlasí. Použijte původní odkaz.':'Galerii se nepodařilo otevřít. Zkontrolujte připojení.';$('retry').hidden=false;$('retry').onclick=()=>location.reload()}
}
init();
