var CACHE_NAME = 'portfolio-img-v1';
var MAX_ENTRIES = 160;

function isCacheableImage(url) {
  if (url.hostname === 'lh3.googleusercontent.com') return true;
  if (url.hostname === 'i.ytimg.com') return true;
  if (url.hostname === 'drive.google.com' && url.pathname.indexOf('/thumbnail') === 0) return true;
  return false;
}

function trimCache(cache) {
  return cache.keys().then(function (keys) {
    if (keys.length <= MAX_ENTRIES) return;
    var excess = keys.length - MAX_ENTRIES;
    var ops = [];
    for (var i = 0; i < excess; i++) ops.push(cache.delete(keys[i]));
    return Promise.all(ops);
  });
}

self.addEventListener('install', function () {
  self.skipWaiting();
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys().then(function (names) {
      return Promise.all(
        names
          .filter(function (n) { return n.indexOf('portfolio-img-') === 0 && n !== CACHE_NAME; })
          .map(function (n) { return caches.delete(n); })
      );
    }).then(function () {
      return self.clients.claim();
    })
  );
});

self.addEventListener('message', function (event) {
  var data = event && event.data;
  if (!data || data.type !== 'EVICT' || !data.url) return;
  event.waitUntil(
    caches.open(CACHE_NAME).then(function (cache) {
      return cache.delete(data.url, { ignoreVary: true });
    })
  );
});

self.addEventListener('fetch', function (event) {
  var req = event.request;
  if (req.method !== 'GET') return;
  var url;
  try { url = new URL(req.url); } catch (e) { return; }
  if (!isCacheableImage(url)) return;

  event.respondWith(
    caches.open(CACHE_NAME).then(function (cache) {
      return cache.match(req, { ignoreVary: true }).then(function (cached) {
        if (cached) return cached;
        return fetch(req).then(function (res) {
          if (res && (res.ok || res.type === 'opaque')) {
            cache.put(req, res.clone()).then(function () { trimCache(cache); });
          }
          return res;
        });
      });
    })
  );
});
