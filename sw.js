/* 차밥 서비스 워커
 * - 앱 껍데기(index.html·로고·로컬 Leaflet·단가/영업시간 캐시)는 캐시해 두고
 * - 지도 타일·카카오 장소검색·길찾기는 항상 네트워크 우선
 * - 오프라인이면 마지막으로 열었던 화면과 확인된 캐시를 보여줌
 */
const CACHE_NAME = 'chabap-v2';
const APP_SHELL = [
  './index.html',
  './privacy.html',
  './manifest.json',
  './assets/logo.png',
  './assets/icon-192.png',
  './assets/icon-512.png',
  './assets/apple-touch-icon.png',
  './assets/favicon-32.png',
  './assets/favicon-16.png',
  './assets/og-image.png',
  './vendor/leaflet.js',
  './vendor/leaflet.css',
  './data/station-cache.json',
  './data/stations.json'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(APP_SHELL))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') self.skipWaiting();
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  // 페이지 이동: 네트워크 우선, 실패 시 캐시된 index.html
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request, { cache: 'no-cache' })
        .then((response) => {
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put('./index.html', copy));
          return response;
        })
        .catch(() => caches.match('./index.html'))
    );
    return;
  }

  // 같은 출처의 앱 파일(특히 station-cache.json): 네트워크 우선 후 캐시 폴백
  const url = new URL(request.url);
  if (url.origin === location.origin) {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response && response.ok) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
          }
          return response;
        })
        .catch(() => caches.match(request))
    );
    return;
  }

  // 외부(지도 타일·카카오·OSRM 등): 네트워크 우선, 캐시 없음
  event.respondWith(fetch(request).catch(() => caches.match(request)));
});
