// Based on GymMane by InlitX. GPL-3.0-only. Device-local persistence, 17 Dec 2026.
const root = new URL('api/', self.registration.scope).href;
self.oninstall = event => event.waitUntil(self.skipWaiting());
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
// Retry transient failures when the exercise picker loads many drawings.
const artRoot = new URL('assets/assets/art/',self.registration.scope).href;
// Bound concurrent art reads and space out completions so a burst of
// thumbnails doesn't trigger a single large Flutter rebuild. No state I/O here.
const readers = Array.from({length:6},()=>Promise.resolve());
let nextArt = 0;
async function loadDrawing(request) {

    for(const delay of [400,1200]){
      const response=await fetch(request).catch(()=>null);
      if(response && response.status!==429 && response.status<500) return response;
      await new Promise(done=>setTimeout(done,delay+Math.random()*250));
    }
    return fetch(request,{cache:'reload'});
}
self.addEventListener('fetch',event=>{
  if(!event.request.url.startsWith(artRoot)) return;
  const task=readers.shift().then(async()=>{
    const response=await loadDrawing(event.request);
    if(!response.ok) return response;
    const data=await response.arrayBuffer();
    const now=performance.now();
    const slot=Math.max(now,nextArt);
    nextArt=slot+12;
    if(slot>now) await new Promise(done=>setTimeout(done,slot-now));
    return new Response(data,{headers:{'Content-Type':'text/plain; charset=utf-8'}});
  });
  readers.push(task.then(()=>{},()=>{}));
  event.respondWith(task);
});
