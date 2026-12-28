const CACHE = 'apollo';
const ARQUIVOS = ['./', 'index.html', 'manifest.webmanifest', 'data/poses.json', 'data/atletas.json', 'data/fontes.json', 'data/poses3d.json',
  'boneco/boneco.js', 'boneco/figuras.js', 'boneco/three.min.js',
  ...['', 'mulher-'].flatMap((c) => ['corpo.glb.gz', 'relevo.webp', 'mapa.webp', 'musculos.png'].map((a) => `boneco/${c}${a}`)),
  'icones/icone.svg', 'icones/icone-180.png', 'icones/icone-192.png', 'icones/icone-512.png'];
const ORIGENS = [location.origin, 'https://fonts.googleapis.com', 'https://fonts.gstatic.com'];

self.addEventListener('install', (e) => {
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then(async (c) => {
    await c.addAll(ARQUIVOS);
    const { poses } = await (await c.match('data/poses3d.json')).json();
    await c.addAll(Object.keys(poses).map((id) => `imagens/${id}.webp`));
  }));
});
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));

self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || !ORIGENS.includes(new URL(e.request.url).origin)) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    try {
      const resposta = await fetch(e.request);
      if (resposta.ok) await cache.put(e.request, resposta.clone());
      return resposta;
    } catch (erro) {
      const guardada = await cache.match(e.request, { ignoreSearch: true });
      if (guardada) return guardada;
      throw erro;
    }
  })());
});
