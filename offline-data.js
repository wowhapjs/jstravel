/* Offline storage for successful, previously requested read-only travel JSON. */
(()=>{
'use strict';
const NAME='jstravel-202612-json-v1',MAX=20*1024*1024;
const allowed=new Set(['/api/catalog','/api/trip','/api/city-catalog','/api/guide','/api/city-guide','/api/city-items','/api/city-transport','/api/fx']);
function key(path){
 if(typeof path!=='string'||!path.startsWith('/api/'))return null;
 const u=new URL(path,location.origin);
 if(u.origin!==location.origin||!allowed.has(u.pathname))return null;
 for(const k of u.searchParams.keys())if(/token|auth|password|secret|__local/i.test(k))return null;
 u.searchParams.sort();
 const k=new URL('./__offline_data__',location.href);
 k.searchParams.set('request',u.pathname+u.search);
 return k.href;
}
function withoutPhotos(k,v){
 if(/^(thumbnail_base64|image_base64|photo_base64|thumbnailBase64|imageBase64|photoBase64)$/i.test(k))return undefined;
 if(typeof v==='string'&&/^data:image\//i.test(v))return '';
 return v;
}
async function read(path){
 try{const k=key(path);if(!k||!('caches' in window))return null;
 const cache=await caches.open(NAME),r=await cache.match(k);
 if(!r)return null;
 const v=await r.json();
 return Number.isFinite(v?.saved)&&v.data!=null?v:null;
 }catch(e){console.warn('Offline read unavailable',e);return null;}
}
async function write(path,data){
 try{const k=key(path);if(!k||!('caches' in window)||data==null||typeof data!=='object'||data.error)return false;
 const text=JSON.stringify({saved:Date.now(),data},withoutPhotos);
 if(new Blob([text]).size>MAX)return false;
 const cache=await caches.open(NAME);
 await cache.put(k,new Response(text,{headers:{'Content-Type':'application/json'}}));
 return true;
 }catch(e){console.warn('Offline storage unavailable',e);return false;}
}
window.TravelOffline={read,write};
if('serviceWorker' in navigator&&window.isSecureContext){
 navigator.serviceWorker.register('./sw.js',{scope:'./',updateViaCache:'none'}).catch(e=>console.warn('Offline shell unavailable',e));
}
})();
