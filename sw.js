/* Service Worker PWA — Hệ thống Soạn đề GDPT 2018 (PTDTNT Tây Ninh)
 * Chiến lược: Network-First kèm dự phòng Offline Cache cho tài nguyên cục bộ.
 * Không bao giờ chặn hay lưu đệm API Firebase, Google, Gemini, OpenAI, Anthropic.
 */
const CACHE_NAME = 'soande-ptdtnt-v20270102-pwa1';
const PRECACHE_URLS = [
  './',
  './index.html',
  './practice.html',
  './favicon.svg',
  './manifest.webmanifest',
  './icons/icon-180.png',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './css/styles.css'
];

const BYPASS_HOSTS = [
  'googleapis.com',
  'firebaseio.com',
  'firebaseapp.com',
  'gstatic.com',
  'accounts.google.com',
  'drive.google.com',
  'api.openai.com',
  'api.anthropic.com'
];

self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(PRECACHE_URLS)).catch(() => {})
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(
      keys.filter((k) => k.startsWith('soande-ptdtnt-') && k !== CACHE_NAME)
        .map((k) => caches.delete(k))
    )).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (!req || req.method !== 'GET') return;

  let url;
  try {
    url = new URL(req.url);
  } catch (e) {
    return;
  }

  if (url.protocol !== 'http:' && url.protocol !== 'https:') return;
  if (BYPASS_HOSTS.some((h) => url.hostname === h || url.hostname.endsWith('.' + h))) return;

  const isSameOrigin = url.origin === self.location.origin;
  const isCdnAsset = url.hostname === 'cdn.jsdelivr.net' && /katex|mhchem|pdfjs|html2canvas/i.test(url.pathname);
  if (!isSameOrigin && !isCdnAsset) return;

  const isImmutableAsset = isCdnAsset || (isSameOrigin && /[?&]v=/.test(url.search));
  if (isImmutableAsset) {
    // Cache-First cho tài nguyên tĩnh đã gắn phiên bản (?v=...) và thư viện CDN cố định giúp tải lại gần như 0ms
    event.respondWith(
      caches.match(req).then((cached) => {
        if (cached) return cached;
        return fetch(req).then((res) => {
          if (res && res.status === 200 && (res.type === 'basic' || res.type === 'cors')) {
            const clone = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(req, clone)).catch(() => {});
          }
          return res;
        });
      })
    );
    return;
  }

  const fetchReq = isSameOrigin
    ? new Request(req, { cache: 'no-cache' })
    : req;

  event.respondWith(
    fetch(fetchReq)
      .then((res) => {
        if (res && res.status === 200 && (res.type === 'basic' || res.type === 'cors')) {
          const clone = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(req, clone)).catch(() => {});
        }
        return res;
      })
      .catch(() => caches.match(req).then((cached) => {
        if (cached) return cached;
        if (req.mode === 'navigate') return caches.match('./index.html');
        return new Response('Offline', { status: 503, statusText: 'Offline' });
      }))
  );
});
