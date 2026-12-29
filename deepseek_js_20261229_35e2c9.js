const CACHE = 'supermarket-v1';
const CORE = [
  './',
  './index.html',
  './manifest.json',
  './icon.svg',
  './icon-192.png',
  './icon-512.png',
  'https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.0.0-beta3/css/all.min.css',
  'https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js'
];

// 安装：预缓存核心文件（单个失败不影响整体）
self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE)
      .then(cache => Promise.allSettled(CORE.map(url => cache.add(url))))
      .then(() => self.skipWaiting())
  );
});

// 激活：清理旧版本缓存
self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// 请求拦截：缓存优先，未命中走网络并写入缓存
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);

  // Open Food Facts 接口不缓存（需要实时查询）
  if (url.hostname.includes('openfoodfacts.org')) return;

  // 只处理 GET
  if (e.request.method !== 'GET') return;

  e.respondWith(
    caches.match(e.request).then(cached => {
      if (cached) return cached;
      return fetch(e.request).then(resp => {
        if (resp && resp.ok) {
          const clone = resp.clone();
          caches.open(CACHE).then(cache => cache.put(e.request, clone)).catch(() => {});
        }
        return resp;
      }).catch(() => {
        // 离线兜底：页面请求返回缓存的首页
        if (e.request.mode === 'navigate') return caches.match('./index.html');
        return new Response('离线状态，资源不可用', { status: 503, statusText: 'Offline' });
      });
    })
  );
});