// 제니투두 서비스워커
// - 앱 셸 캐시, 네트워크 우선(최신 index 우선) → 실패 시 캐시 폴백
// - 같은 출처 GET 만 다룬다. Gist API(api.github.com), gist raw 등 외부 요청은 손대지 않고 캐시하지 않는다.
// - 앱 파일을 바꿔 배포할 때 VERSION 을 올리면 이전 캐시가 정리된다.
// - 할 일 데이터(localStorage)는 건드리지 않는다.
'use strict';
var VERSION = 'v1';
var PREFIX = 'jenny-todo-';
var CACHE = PREFIX + VERSION;
var SHELL = [
  './',
  './index.html',
  './manifest.webmanifest',
  './icon.svg'
];

self.addEventListener('install', function (e) {
  e.waitUntil(
    caches.open(CACHE).then(function (c) {
      return c.addAll(SHELL.map(function (u) { return new Request(u, { cache: 'reload' }); }));
    }).then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (e) {
  e.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.filter(function (k) { return k.indexOf(PREFIX) === 0 && k !== CACHE; })
        .map(function (k) { return caches.delete(k); }));
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET') return;
  var url = new URL(req.url);
  if (url.origin !== self.location.origin) return; // 외부(Gist API 등)는 브라우저 기본 처리, 캐시 안 함
  var nav = req.mode === 'navigate';
  // 페이지 이동은 HTTP 캐시도 재검증해서 최신 index.html 을 우선 받는다
  var net = nav ? fetch(new Request(req.url, { cache: 'no-cache', credentials: 'same-origin' })) : fetch(req);
  e.respondWith(
    net.then(function (res) {
      if (res && res.ok && res.type === 'basic') {
        var copy = res.clone();
        e.waitUntil(caches.open(CACHE).then(function (c) { return c.put(req, copy); }));
      }
      return res;
    }).catch(function () {
      return caches.open(CACHE).then(function (c) {
        return c.match(req, { ignoreSearch: nav }).then(function (hit) {
          if (hit || !nav) return hit;
          return c.match('./index.html').then(function (h) { return h || c.match('./'); });
        });
      }).then(function (hit) { return hit || Response.error(); });
    })
  );
});
