'use client';

import { useEffect } from 'react';

/** تسجيل عامل الخدمة ليعمل التطبيق كاملاً بلا اتصال (PWA) */
export default function ServiceWorkerRegistration() {
  useEffect(() => {
    if (process.env.NODE_ENV !== 'production') return;
    if (!('serviceWorker' in navigator)) return;
    navigator.serviceWorker.register('/sw.js').catch(() => {
      // التسجيل اختياري؛ التطبيق يعمل بدونه عند توفر الاتصال
    });
  }, []);

  return null;
}
