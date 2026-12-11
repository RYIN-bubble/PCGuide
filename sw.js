const CACHE_PREFIX = 'pcguide-cache-';
const CACHE_VERSION = 'v2.1.0';
const CACHE_NAME = `${CACHE_PREFIX}${CACHE_VERSION}`;

const APP_SHELL_URLS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './styles/main.css',
  './assets/icons/icon.svg',
  './assets/icons/icon-192.png',
  './assets/icons/icon-512.png',
  './assets/icons/apple-touch-icon.png',
  './src/app.js',
  './src/sound.js',
  './src/dataLoader.js',
  './src/store.js',
  './src/keycaps.js',
  './src/keyboardData.js',
  './src/qr.js',
  './src/views/components.js',
  './src/views/searchView.js',
  './src/views/discoverView.js',
  './src/views/keyboardView.js',
  './src/views/categoriesView.js',
  './src/views/practiceView.js',
  './src/views/libraryView.js',
  './src/views/detailModal.js',
  './data/manifest.json'
];

async function cacheDatasetFromManifest(cache) {
  try {
    const manifestUrl = new URL('./data/manifest.json', self.location.href);
    const res = await fetch(manifestUrl, { cache: 'no-cache' });
    if (!res.ok) return;
    await cache.put(manifestUrl, res.clone());
    const manifest = await res.json();
    const files = Object.values(manifest.files || {});
    await Promise.all(
      files.map(async (relPath) => {
        const fileUrl = new URL(relPath, manifestUrl);
        const fileRes = await fetch(fileUrl, { cache: 'no-cache' });
        if (fileRes.ok) {
          await cache.put(fileUrl, fileRes.clone());
        }
      })
    );
  } catch {
    // オフライン時のインストールまたは一時エラー時は既存キャッシュへフォールバック
  }
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE_NAME);
      await Promise.all(
        APP_SHELL_URLS.map(async (url) => {
          try {
            const req = new Request(url, { cache: 'no-cache' });
            const res = await fetch(req);
            if (res.ok) await cache.put(req, res);
          } catch {
            // 個別取得失敗でもインストール全体を壊さない
          }
        })
      );
      await cacheDatasetFromManifest(cache);
      await self.skipWaiting();
    })()
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(
        keys
          .filter((key) => key.startsWith(CACHE_PREFIX) && key !== CACHE_NAME)
          .map((key) => caches.delete(key))
      );
      await self.clients.claim();
    })()
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
  if (event.data && event.data.type === 'REFRESH_DATA') {
    event.waitUntil(
      caches.open(CACHE_NAME).then((cache) => cacheDatasetFromManifest(cache))
    );
  }
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  const isDataFile = url.pathname.includes('/data/');
  const isNavigation = request.mode === 'navigate';

  if (isDataFile) {
    // データファイルはネットワーク優先（更新に追従）＋オフライン時は確実にキャッシュ返却
    event.respondWith(
      (async () => {
        const cache = await caches.open(CACHE_NAME);
        try {
          const fresh = await fetch(request);
          if (fresh.ok) {
            cache.put(request, fresh.clone());
            return fresh;
          }
        } catch {
          // オフライン
        }
        const cached = await cache.match(request);
        if (cached) return cached;
        return new Response(JSON.stringify({ error: 'offline' }), {
          status: 503,
          headers: { 'Content-Type': 'application/json; charset=utf-8' }
        });
      })()
    );
    return;
  }

  // アプリ本体もオンライン時は最新を取得してキャッシュ更新（更新反映を即座にし、オフライン時は確実にキャッシュ返却）
  event.respondWith(
    (async () => {
      const cache = await caches.open(CACHE_NAME);
      try {
        const fresh = await fetch(request);
        if (fresh && fresh.ok) {
          cache.put(request, fresh.clone());
          return fresh;
        }
      } catch {
        // オフライン時はキャッシュへフォールバック
      }
      const cached = await cache.match(request);
      if (cached) return cached;

      if (isNavigation) {
        const fallback = await cache.match('./index.html');
        if (fallback) return fallback;
      }
      return new Response('オフラインのためページを読み込めませんでした。', {
        status: 503,
        headers: { 'Content-Type': 'text/plain; charset=utf-8' }
      });
    })()
  );
});
