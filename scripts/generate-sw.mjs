/**
 * توليد عامل الخدمة (Service Worker) بعد البناء الثابت.
 * يجمع كل ملفات out/ في قائمة تخزين مسبق حتى يعمل التطبيق كاملاً بلا اتصال،
 * ويشتق رقم إصدار الذاكرة المؤقتة من محتوى الملفات ليتحدث تلقائياً كل بناء.
 */
import { readdirSync, statSync, readFileSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';

const OUT = fileURLToPath(new URL('../out/', import.meta.url));

const files = [];
function walk(dir) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, entry.name);
    if (entry.isDirectory()) walk(p);
    else files.push(p);
  }
}
walk(OUT);

const assets = files
  .filter((f) => !f.endsWith('sw.js'))
  .map((f) => '/' + relative(OUT, f).split('\\').join('/'))
  .sort();

// الجذر ضروري لطلبات التنقل؛ index.html وحده لا يكفي عند طلب "/"
if (!assets.includes('/index.html')) {
  throw new Error('generate-sw: out/index.html غير موجود — شغّل السكربت بعد next build');
}
assets.unshift('/');

const hash = createHash('sha256');
for (const f of files) {
  if (f.endsWith('sw.js')) continue;
  hash.update(relative(OUT, f));
  hash.update(readFileSync(f));
}
const version = hash.digest('hex').slice(0, 16);
const cacheName = `pdf-studio-${version}`;

const totalBytes = files.reduce((sum, f) => sum + statSync(f).size, 0);

const sw = `// عامل الخدمة لمحرر PDF المحلي — يولَّد تلقائياً عبر scripts/generate-sw.mjs
const CACHE = '${cacheName}';
const ASSETS = ${JSON.stringify(assets, null, 2)};

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(ASSETS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key)))
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  if (event.request.method !== 'GET' || url.origin !== self.location.origin) return;

  // طلبات التنقل: الشبكة أولاً مع الرجوع للنسخة المخزنة عند انقطاع الاتصال
  if (event.request.mode === 'navigate') {
    event.respondWith(
      fetch(event.request)
        .then((response) => {
          const copy = response.clone();
          caches.open(CACHE).then((cache) => cache.put(event.request, copy));
          return response;
        })
        .catch(() =>
          caches
            .match(event.request)
            .then((cached) => cached || caches.match('/'))
        )
    );
    return;
  }

  // بقية الملفات (حزم JS/CSS والخطوط والأيقونات): الذاكرة أولاً ثم الشبكة
  event.respondWith(
    caches.match(event.request).then((cached) => {
      if (cached) return cached;
      return fetch(event.request).then((response) => {
        if (response.ok) {
          const copy = response.clone();
          caches.open(CACHE).then((cache) => cache.put(event.request, copy));
        }
        return response;
      });
    })
  );
});
`;

writeFileSync(join(OUT, 'sw.js'), sw);
console.log(
  `sw.js: ${assets.length} أصل، ${(totalBytes / 1024 / 1024).toFixed(1)} م.ب، إصدار ${version}`
);
