import { describe, expect, it } from 'vitest';
import { PDFDocument } from 'pdf-lib';
import zlib from 'node:zlib';
import { exportMergedPdf } from '../engine';
import type { ProjectPage, SourcePdfFile, TextAnnotation } from '@/types/pdf';

async function createOnePagePdf(): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  doc.addPage([420, 595]);
  return doc.save();
}

function makeTextAnnotation(content: string): TextAnnotation {
  return {
    id: 't1',
    type: 'text',
    pageId: 'p1',
    xRatio: 0.05,
    yRatio: 0.1,
    widthRatio: 0.9,
    heightRatio: 0.1,
    opacity: 1,
    content,
    fontSize: 20,
    colorHex: '#0f172a',
    bold: false,
    align: 'right',
    backgroundColor: 'transparent',
  };
}

/**
 * فك ترميز نصوص أوامر الرسم (Tj/TJ) داخل ملف PDF عبر خرائط ToUnicode
 * المضمّنة، بترتيب ظهورها في مجرى المحتوى (= ترتيب الرسم من اليسار لليمين).
 */
function extractDrawnText(pdfBytes: Uint8Array): string {
  const data = Buffer.from(pdfBytes);
  const latin = data.toString('latin1');
  const streams: string[] = [];
  const streamRe = /stream\r?\n/g;
  let m: RegExpExecArray | null;
  while ((m = streamRe.exec(latin))) {
    const start = m.index + m[0].length;
    const end = latin.indexOf('endstream', start);
    if (end === -1) continue;
    const raw = data.subarray(start, end);
    let decoded: string;
    try {
      decoded = zlib.inflateSync(raw).toString('latin1');
    } catch {
      decoded = raw.toString('latin1');
    }
    streams.push(decoded);
  }

  // خرائط ToUnicode: رمز الحرف (glyph code) -> المحرف/المحارف الأصلية
  const cmap = new Map<number, string>();
  for (const s of streams) {
    if (!s.includes('beginbfchar') && !s.includes('beginbfrange')) continue;
    for (const block of Array.from(s.matchAll(/beginbfchar([\s\S]*?)endbfchar/g))) {
      for (const pair of Array.from(block[1].matchAll(/<([0-9A-Fa-f]+)>\s*<([0-9A-Fa-f]+)>/g))) {
        cmap.set(
          parseInt(pair[1], 16),
          pair[2].replace(/....?/g, (h) => String.fromCodePoint(parseInt(h, 16)))
        );
      }
    }
    for (const block of Array.from(s.matchAll(/beginbfrange([\s\S]*?)endbfrange/g))) {
      for (const range of Array.from(
        block[1].matchAll(/<([0-9A-Fa-f]+)>\s*<([0-9A-Fa-f]+)>\s*<([0-9A-Fa-f]+)>/g)
      )) {
        const lo = parseInt(range[1], 16);
        const hi = parseInt(range[2], 16);
        const startCp = parseInt(range[3], 16);
        for (let k = lo; k <= hi; k++) {
          cmap.set(k, String.fromCodePoint(startCp + (k - lo)));
        }
      }
    }
  }

  // مجاري المحتوى: استخراج سلاسل <hex> داخل أوامر إظهار النص
  let out = '';
  for (const s of streams) {
    if (!s.includes('Tj') && !s.includes('TJ')) continue;
    if (s.includes('beginbfchar') || s.includes('beginbfrange')) continue;
    for (const tok of Array.from(s.matchAll(/<([0-9A-Fa-f]+)>\s*Tj/g))) {
      for (let i = 0; i + 4 <= tok[1].length; i += 4) {
        out += cmap.get(parseInt(tok[1].slice(i, i + 4), 16)) ?? '';
      }
    }
  }
  return out;
}

describe('ترتيب رسم النص العربي في الملف المصدَّر', () => {
  it('يرسم الحروف بالترتيب البصري الصحيح (لا معكوسة)', async () => {
    const bytes = await createOnePagePdf();
    const sourceFiles: Record<string, SourcePdfFile> = {
      a: {
        id: 'a',
        name: 'a.pdf',
        sizeBytes: bytes.byteLength,
        pageCount: 1,
        bytes,
        pageRangeInput: '',
        colorTag: '#2563eb',
      },
    };
    const pages: ProjectPage[] = [
      { id: 'p1', sourceFileId: 'a', sourcePageIndex: 0, rotation: 0, deleted: false },
    ];

    const out = await exportMergedPdf(sourceFiles, pages, [
      makeTextAnnotation('بسم الله الرحمن الرحيم'),
    ]);

    // صيغ العرض العربية (presentation forms) تعود لحروف أساسية بـ NFKC
    const drawn = extractDrawnText(out).normalize('NFKC');
    // الترتيب البصري الصحيح من اليسار لليمين: آخر كلمة (الرحيم) أولاً
    expect(drawn).toContain('ميحرلا');
    expect(drawn).toContain('مسب');
    expect(drawn.indexOf('ميحرلا')).toBeLessThan(drawn.indexOf('مسب'));
    // لو كان النص معكوساً (الخلل السابق) لبدأ بحرف الباء في أوله
    expect(drawn.startsWith('بسم')).toBe(false);
  });
});
