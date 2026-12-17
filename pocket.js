const revision='fa77d0aa1b5c';
// Offline revision
// Based on GymMane by InlitX. GPL-3.0-only. Device-local persistence, 17 Dec 2026.
importScripts('library.js?v='+revision);
const base=self.registration.scope;
// This release only changes index.html. Reuse the verified library in place.
const shellUpdate=revision==='fa77d0aa1b5c';
const cacheName='gymmane-static-'+(shellUpdate?'f49257f6c6c0':revision);
const root = new URL('api/', self.registration.scope).href;
self.oninstall = event => event.waitUntil((async()=>{
  // Update the shell atomically. A failed download leaves the old app usable.
  if(shellUpdate && await caches.has(cacheName))await download(await openStatic(),'index.html');
  await self.skipWaiting();
})());
self.onactivate = event => event.waitUntil(self.clients.claim());
function openStore(){
  return new Promise((resolve,reject)=>{
    const db = indexedDB.open('gymmane-pocket-v1',1);
    db.onupgradeneeded = () => db.result.createObjectStore('records');
    db.onsuccess = () => resolve(db.result);
    db.onerror = () => reject(db.error);
  });
}
const json = (obj,status=200) => new Response(JSON.stringify(obj),{status,headers:{'Content-Type':'application/json'}});
async function serve(req){
  const key=req.url.slice(root.length), media=key.startsWith('media/');
  if(!media && !['state','rev','info'].includes(key)) return json({error:'Local mode'},404);
  const data=req.method==='PUT' ? (media ? await req.blob() : await req.text()) : null;
  if(!media && data!==null) JSON.parse(data);
  const db=await openStore();
  try {
    return await new Promise((resolve,reject)=>{
      const tx=db.transaction('records',req.method==='GET'?'readonly':'readwrite');
      const store=tx.objectStore('records');
      let result;
      tx.oncomplete=()=>resolve(result);
      tx.onabort=()=>reject(tx.error);
      const read=store.get(media?key:'state');
      read.onsuccess=()=>{
        const item=read.result, rev=item?.rev||0;
        if(media){
          if(data!==null){store.put(data,key);result=json({ok:true});}
          else if(req.method==='DELETE'){store.delete(key);result=json({ok:true});}
          else if(!item) result=json({},404);
          else {
            const range=/^bytes=(\d+)-(\d*)$/.exec(req.headers.get('range')||'');
            const headers={'Content-Type':item.type||'application/octet-stream','Accept-Ranges':'bytes'};
            if(!range) result=new Response(item,{headers});
            else {
              const start=+range[1],end=Math.min(item.size-1,range[2]?+range[2]:item.size-1);
              headers['Content-Range']='bytes '+start+'-'+end+'/'+item.size;
              result=new Response(item.slice(start,end+1),{status:206,headers});
            }
          }
        } else if(key==='info') result=json({app:'gymmane',version:'2.9.0',rev,source:'web',auth:false,sync:{enabled:false}});
        else if(key==='rev') result=json({rev});
        else if(data!==null){
          if(req.headers.get('x-gymmane-base-rev')!==String(rev)) result=json({rev},409);
          else { store.put({rev:rev+1,data},'state'); result=json({rev:rev+1}); }
        } else result=new Response(item?.data??null,{status:item?200:204,headers:{'Content-Type':'application/json','x-gymmane-rev':String(rev),'x-gymmane-source':'web'}});
      };
    });
  } finally {db.close();}
}
self.onfetch=event=>{
  if(event.request.url.startsWith(root)) event.respondWith(serve(event.request).catch(()=>json({error:'Device storage failed'},503)));
};
// Static files only. Never put workouts, uploads or API replies in Cache Storage.
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const inFlight=new Map();
const urlFor=path=>new URL(path,base).href;
async function download(cache,path){
  const url=urlFor(path);
  for(let attempt=0;attempt<3;attempt++){
    try{
      const res=await fetch(url,{cache:attempt?'reload':'default'});
      if(!res.ok)throw Error('HTTP '+res.status);
      const bytes=await res.arrayBuffer();
      const [size,digest]=library[path];
      if(bytes.byteLength!==size)throw Error('Size mismatch');
      const hash=await crypto.subtle.digest('SHA-256',bytes);
      if(Array.from(new Uint8Array(hash),x=>x.toString(16).padStart(2,'0')).join('')!==digest)throw Error('Version mismatch');
      const clean=new Response(bytes,{headers:{'Content-Type':res.headers.get('Content-Type')||'application/octet-stream'}});
      await cache.put(url,clean);
      return;
    }catch(error){
      if(attempt===2||error.name==='QuotaExceededError'||!self.navigator.onLine)throw error;
      await sleep(500*(attempt+1));
    }
  }
}
function ensure(cache,path){
  if(!inFlight.has(path))inFlight.set(path,download(cache,path).finally(()=>inFlight.delete(path)));
  return inFlight.get(path);
}
// Share one Cache handle across thumbnail reads. Retry after a storage error.
let staticStore;
function openStatic(){
  if(!staticStore)staticStore=caches.open(cacheName).catch(error=>{staticStore=null;throw error});
  return staticStore;
}
async function read(path){
  const url=urlFor(path);
  try{
    const cache=await openStatic();
    const hit=await cache.match(url);
    if(hit)return hit;
    await ensure(cache,path);
    const saved=await cache.match(url);
    if(saved)return saved;
  }catch(e){staticStore=null;console.warn('Offline cache',path,e.message)}
  return fetch(url);
}
// Keep thumbnail decoding spread over several frames even when everything is local.
const readers=Array.from({length:3},()=>Promise.resolve());
// Separate reads from delivery. A stalled timer must not release several
// thumbnails together.
let delivery=Promise.resolve(),lastArt=-Infinity;
let swipingUntil=0;
self.addEventListener('message',event=>{
  if(event.data==='gm-swiping'&&event.source?.url.startsWith(base))swipingUntil=performance.now()+150;
});
function paced(response){
  const task=delivery.then(async()=>{
    // Lower thumbnail churn during a gesture. Keep loading even on long swipes.
    const now=performance.now();
    const delay=(now<swipingUntil?60:12)-(now-lastArt);
    if(delay>0)await sleep(delay);
    lastArt=performance.now();
    return response;
  });
  delivery=task.then(()=>{},()=>{});
  return task;
}
self.addEventListener('fetch',event=>{
  const req=event.request;
  if(req.method==='GET'&&Object.hasOwn(library,req.url)){event.respondWith(read(req.url));return}
  if(req.method!=='GET'||!req.url.startsWith(base)||req.url.startsWith(root))return;
  const path=decodeURIComponent(req.url.slice(base.length).split('?')[0])||'index.html';
  if(!Object.hasOwn(library,path))return;
  if(!path.startsWith('assets/assets/art/')){event.respondWith(read(path));return}
  const task=readers.shift().then(()=>read(path)).then(paced);
  readers.push(task.then(()=>{},()=>{}));
  event.respondWith(task);
});
const paths=Object.keys(library);
let job=null,progress=null;
const listeners=new Map();
function report(status,count){
  progress={type:'gm-progress',status,count,total:paths.length};
  for(const client of listeners.values())client.postMessage(progress);
}
async function prepare(){
  const cache=await openStatic();
  const present=new Set((await cache.keys()).map(req=>req.url));
  const missing=paths.filter(path=>!present.has(urlFor(path)));
  let count=paths.length-missing.length;
  if(missing.length){
    report('loading',count);
    let cursor=0,failed=false;
    async function worker(){
      while(!failed&&cursor<missing.length){
        const path=missing[cursor++];
        try{await ensure(cache,path)}
        catch(e){failed=e; console.warn('Download interrupted',path,e.message);return}
        if(++count%10===0)report('loading',count);
      }
    }
    await Promise.all(Array.from({length:6},worker));
    if(failed)throw failed;
    const stored=new Set((await cache.keys()).map(req=>req.url));
    if(!paths.every(path=>stored.has(urlFor(path))))throw Error('Incomplete');
  }
  report('ready',paths.length);
  for(const key of await caches.keys()){
    if(/^gymmane-static-[a-f0-9]{12}$/.test(key)&&key!==cacheName)await caches.delete(key);
  }
}
self.addEventListener('message',event=>{
  if(event.data!=='gm-prepare'||!event.source?.url.startsWith(base))return;
  listeners.set(event.source.id,event.source);
  if(!job)job=prepare().catch(e=>report(e.name==='QuotaExceededError'?'full':'retry',progress?.count||0))
    .finally(()=>{job=null;listeners.clear()});
  else if(progress)event.source.postMessage(progress);
  event.waitUntil(job);
});
