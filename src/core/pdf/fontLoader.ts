import type { ArabicFontId } from '@/types/pdf';

export interface ArabicFontBundle {
  regular: Uint8Array;
  bold: Uint8Array;
}

export interface ArabicFontEntry {
  label: string;
  regular: string;
  bold: string;
  /**
   * تضمين جزئي (subset) عند true. بعض الخطوط (Amiri وTajawal) يفسدها
   * subsetting في fontkit فتظهر الحروف مفقودة أو صغيرة عند العرض،
   * لذلك تُضمَّن كاملة.
   */
  subset: boolean;
}

export const ARABIC_FONTS: Record<ArabicFontId, ArabicFontEntry> = {
  dejavu: {
    label: 'DejaVu (الافتراضي)',
    regular: '/fonts/DejaVuSans.ttf',
    bold: '/fonts/DejaVuSans-Bold.ttf',
    subset: true,
  },
  tajawal: {
    label: 'Tajawal (حديث)',
    regular: '/fonts/Tajawal-Regular.ttf',
    bold: '/fonts/Tajawal-Bold.ttf',
    subset: false,
  },
  amiri: {
    label: 'Amiri (نسخ تقليدي)',
    regular: '/fonts/Amiri-Regular.ttf',
    bold: '/fonts/Amiri-Bold.ttf',
    subset: false,
  },
};

export const DEFAULT_ARABIC_FONT: ArabicFontId = 'dejavu';

const cachedBundles = new Map<ArabicFontId, ArabicFontBundle>();
const inflightLoads = new Map<ArabicFontId, Promise<ArabicFontBundle>>();

async function fetchFontBytes(relativeUrl: string): Promise<Uint8Array> {
  // في بيئة المتصفح أو Web Worker
  if (typeof fetch === 'function' && typeof self !== 'undefined') {
    const base =
      typeof self.location !== 'undefined' && self.location.origin !== 'null'
        ? self.location.origin
        : '';
    const fullUrl = base ? `${base}${relativeUrl}` : relativeUrl;
    const response = await fetch(fullUrl);
    if (!response.ok) {
      throw new Error(`تعذر تحميل ملف الخط (${relativeUrl}): HTTP ${response.status}`);
    }
    const buf = await response.arrayBuffer();
    return new Uint8Array(buf);
  }

  // في بيئة اختبارات Node / Vitest
  const fs = await import('node:fs/promises');
  const path = await import('node:path');
  const filePath = path.join(process.cwd(), 'public', relativeUrl.replace(/^\//, ''));
  const data = await fs.readFile(filePath);
  return new Uint8Array(data.buffer, data.byteOffset, data.byteLength);
}

/**
 * تحميل وتخزين الخط العربي المتجه المطلوب (عادي + Bold) مرة واحدة فقط في الذاكرة
 */
export async function loadArabicFontBundle(
  fontId: ArabicFontId = DEFAULT_ARABIC_FONT
): Promise<ArabicFontBundle> {
  const cached = cachedBundles.get(fontId);
  if (cached) {
    return cached;
  }

  let inflight = inflightLoads.get(fontId);
  if (!inflight) {
    const urls = ARABIC_FONTS[fontId];
    inflight = (async () => {
      const [regular, bold] = await Promise.all([
        fetchFontBytes(urls.regular),
        fetchFontBytes(urls.bold),
      ]);
      const bundle = { regular, bold };
      cachedBundles.set(fontId, bundle);
      return bundle;
    })().catch((err) => {
      inflightLoads.delete(fontId);
      throw err;
    });
    inflightLoads.set(fontId, inflight);
  }

  return inflight;
}

export function clearFontCache(): void {
  cachedBundles.clear();
  inflightLoads.clear();
}
