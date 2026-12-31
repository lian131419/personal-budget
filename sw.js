var CACHE_NAME = 'personal-budget-v39';
var BASE = new URL('./', self.location).pathname;
var URLS = [BASE, BASE + 'index.html', BASE + 'manifest.json'];

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(CACHE_NAME).then(function (cache) {
    return Promise.all(URLS.map(function (u) {
      return cache.add(u).catch(function () { });
    }));
  }));
  self.skipWaiting();
});

self.addEventListener('activate', function (e) {
  e.waitUntil(caches.open(CACHE_NAME).then(function (c) { return c.match(BASE + 'index.html'); })
    .then(function (hasShell) {
      if (!hasShell) return; // 新缓存缺主文件时不删旧缓存，防止换壳失败白屏
      return caches.keys().then(function (keys) {
        return Promise.all(keys.filter(function (k) { return k !== CACHE_NAME; }).map(function (k) { return caches.delete(k); }));
      });
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener('message', function (e) {
  var m = e.data || {};
  if (m.type === 'PING') { e.source && e.source.postMessage({ type: 'PONG', ver: CACHE_NAME }); return; }
  if (m.type === 'SHELL_SWAP' && m.html && String(m.html).indexOf('personal-budget') > -1) {
    e.waitUntil(caches.open(CACHE_NAME).then(function (cache) {
      var resp = new Response(m.html, { headers: { 'Content-Type': 'text/html; charset=utf-8' } });
      return Promise.all([cache.put(BASE, resp.clone()), cache.put(BASE + 'index.html', resp)]);
    }).then(function () {
      return self.clients.matchAll().then(function (cs) { cs.forEach(function (c) { c.postMessage({ type: 'SHELL_READY', ver: m.ver || '' }); }); });
    }).catch(function (err) { return self.clients.matchAll().then(function (cs) { cs.forEach(function (c) { c.postMessage({ type: 'SWAP_ERR', err: String(err && err.message || err) }); }); }); }));
  }
});

self.addEventListener('fetch', function (e) {
  if (e.request.method !== 'GET') return;
  e.respondWith(
    fetch(e.request).then(function (resp) {
      if (resp && resp.ok) {
        var copy = resp.clone();
        caches.open(CACHE_NAME).then(function (cache) { cache.put(e.request, copy); });
      }
      return resp;
    }).catch(function () {
      return caches.match(e.request).then(function (r) {
        return r || caches.match(BASE + 'index.html');
      });
    })
  );
});
