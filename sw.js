const CACHE_NAME = 'quraner-pakhi-v13';

const CORE_ASSETS = [
  './',
  './index.html',
  './CSS/style.css',
  './js/main.js',
  './js/sarf-engine.js',
  './js/extra-tools.js',
  './data/data.json',
  './data/dictionary.json',
  './icon-512.png',
  './icon-192.png'
];

self.addEventListener('install', function(event) {
  event.waitUntil(
    caches.open(CACHE_NAME).then(async function(cache) {
      for (const asset of CORE_ASSETS) {
        try {
          await cache.add(asset);
        } catch (err) {
          // কোনো ফাইল না থাকলে পুরো install আটকাবে না
        }
      }
    }).then(function() {
      return self.skipWaiting();
    })
  );
});

self.addEventListener('activate', function(event) {
  event.waitUntil(
    caches.keys().then(function(cacheNames) {
      return Promise.all(
        cacheNames.map(function(name) {
          if (name !== CACHE_NAME) {
            return caches.delete(name);
          }
        })
      );
    }).then(function() {
      return self.clients.claim();
    })
  );
});

function isLiveApiRequest(url) {
  return (
    url.hostname.includes('script.google.com') ||
    url.hostname.includes('docs.google.com') ||
    url.hostname.includes('api.aladhan.com')
  );
}

self.addEventListener('fetch', function(event) {
  if (event.request.method !== 'GET') return;

  const requestUrl = new URL(event.request.url);

  // লাইভ অভিধান, সরফ, Q&A, কুইজ ও নামাজের API সবসময় নেটওয়ার্ক থেকে আনবে
  if (isLiveApiRequest(requestUrl)) {
    event.respondWith(
      fetch(event.request).catch(function() {
        return new Response(
          JSON.stringify({ offline: true, message: "অফলাইন মোড: লাইভ ডেটা পাওয়া যাচ্ছে না।" }),
          { headers: { "Content-Type": "application/json; charset=utf-8" } }
        );
      })
    );
    return;
  }

  // একই অরিজিনের স্ট্যাটিক ফাইল: Network First, Cache Fallback
  if (requestUrl.origin === self.location.origin) {
    event.respondWith(
        fetch(event.request, { cache: 'no-cache' })
        .then(function(networkResponse) {
          if (networkResponse && networkResponse.status === 200) {
            const responseClone = networkResponse.clone();
            caches.open(CACHE_NAME).then(function(cache) {
              cache.put(event.request, responseClone);
            });
          }
          return networkResponse;
        })
        .catch(async function() {
          const cached = await caches.match(event.request);
          if (cached) return cached;

          if (event.request.mode === 'navigate') {
            const fallbackIndex = await caches.match('./index.html');
            if (fallbackIndex) return fallbackIndex;
          }

          return new Response("অফলাইন মোড: অনুগ্রহ করে ইন্টারনেট সংযোগ চালু করুন।", {
            headers: { "Content-Type": "text/plain; charset=utf-8" }
          });
        })
    );
  }
});
