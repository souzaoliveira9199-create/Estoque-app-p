/* EstoQ - modo offline (service worker)
   - Na 1ª vez que o app abre COM internet, guarda uma cópia dos arquivos.
   - Depois disso o app abre sem internet.
   - Com internet, sempre busca a versão mais nova (e atualiza a cópia).
   Se adicionar arquivo novo ao app, inclua na lista ARQUIVOS e aumente a VERSAO. */
var VERSAO = 'estoq-v13';

var ARQUIVOS = [
  './',
  './index.html',
  './base.css',
  './telas.css',
  './inicio.js',
  './bibliotecas.js',
  './app.js',
  './manifest.json',
  './icon-192.png'
];

// Biblioteca externa (conexão com o servidor); guardada se possível
var EXTERNOS = [
  'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2'
];

self.addEventListener('install', function (ev) {
  ev.waitUntil(
    caches.open(VERSAO).then(function (cache) {
      var tarefas = ARQUIVOS.map(function (u) {
        return cache.add(new Request(u, { cache: 'reload' })).catch(function () {});
      }).concat(EXTERNOS.map(function (u) {
        return fetch(u, { mode: 'no-cors' }).then(function (r) { return cache.put(u, r); }).catch(function () {});
      }));
      return Promise.all(tarefas);
    }).then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (ev) {
  ev.waitUntil(
    caches.keys().then(function (nomes) {
      return Promise.all(nomes.filter(function (n) { return n !== VERSAO; }).map(function (n) { return caches.delete(n); }));
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener('fetch', function (ev) {
  var req = ev.request;
  if (req.method !== 'GET') return;
  var url = new URL(req.url);

  var mesmoSite = url.origin === self.location.origin;
  var externoGuardado = EXTERNOS.indexOf(req.url) > -1;
  // Chamadas ao servidor (Supabase etc.) passam direto, sem cache
  if (!mesmoSite && !externoGuardado) return;

  ev.respondWith(
    fetch(req, { cache: 'no-cache' }).then(function (resp) {
      if (resp && (resp.ok || resp.type === 'opaque')) {
        var copia = resp.clone();
        caches.open(VERSAO).then(function (c) { c.put(req, copia); }).catch(function () {});
      }
      return resp;
    }).catch(function () {
      return caches.match(req, { ignoreSearch: true }).then(function (achado) {
        if (achado) return achado;
        if (req.mode === 'navigate') return caches.match('./index.html').then(function (p) { return p || caches.match('./'); });
        return new Response('', { status: 504, statusText: 'Offline' });
      });
    })
  );
});
