// Deixa os apps abrirem sem internet. Sempre tenta a versão nova primeiro.
const C='autoeq-1';
self.addEventListener('install',e=>self.skipWaiting());self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==C).map(x=>caches.delete(x)))).then(()=>clients.claim())));
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);if(e.request.method!=='GET'||u.origin!==location.origin||u.pathname.includes('/baixar/')||u.pathname.includes('/assinar/'))return;
 e.respondWith(fetch(e.request).then(r=>{if(r.ok&&r.status===200){const k=r.clone();caches.open(C).then(c=>c.put(u.origin+u.pathname,k))}return r}).catch(()=>caches.match(u.origin+u.pathname).then(r=>r||Response.error())))});
