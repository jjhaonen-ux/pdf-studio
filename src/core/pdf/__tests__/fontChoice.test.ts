import { describe, expect, it } from 'vitest';
import { PDFDocument } from 'pdf-lib';
import { exportMergedPdf } from '../engine';
import type { ProjectPage, SourcePdfFile, TextAnnotation } from '@/types/pdf';

async function createOnePagePdf(): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  doc.addPage([420, 595]);
  return doc.save();
}

function makeSetup(bytes: Uint8Array) {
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
  return { sourceFiles, pages };
}

function makeTextAnnotation(font: TextAnnotation['font']): TextAnnotation {
  return {
    id: 't1',
    type: 'text',
    pageId: 'p1',
    xRatio: 0.1,
    yRatio: 0.1,
    widthRatio: 0.5,
    heightRatio: 0.1,
    opacity: 1,
    content: 'نص تجريبي بالعربية',
    fontSize: 20,
    colorHex: '#0f172a',
    bold: false,
    align: 'right',
    backgroundColor: 'transparent',
    font,
  };
}

describe('اختيار الخط العربي عند التصدير', () => {
  it('يضمّن خط Amiri عند اختياره', async () => {
    const bytes = await createOnePagePdf();
    const { sourceFiles, pages } = makeSetup(bytes);

    const out = await exportMergedPdf(sourceFiles, pages, [makeTextAnnotation('amiri')]);
    const doc = await PDFDocument.load(out);
    expect(doc.getPageCount()).toBe(1);

    const objectDump: string[] = [];
    for (const [, obj] of doc.context.enumerateIndirectObjects()) {
      objectDump.push(obj.toString());
    }
    expect(objectDump.join('\n')).toContain('Amiri');
  });

  it('يضمّن خط Amiri كاملاً (بلا subset) حتى لا تتفسد الحروف عند العرض', async () => {
    const bytes = await createOnePagePdf();
    const { sourceFiles, pages } = makeSetup(bytes);

    const out = await exportMergedPdf(sourceFiles, pages, [makeTextAnnotation('amiri')]);
    // تضمين Amiri كاملاً يرفع حجم الملف لأكثر من 150 كيلوبايت؛
    // التضمين الجزئي (subset) يفسد حروفه في fontkit فيظهر النص مكسوراً.
    expect(out.byteLength).toBeGreaterThan(150_000);
  });

  it('يضمّن خطين مختلفين عند استخدامهما معاً', async () => {
    const bytes = await createOnePagePdf();
    const { sourceFiles, pages } = makeSetup(bytes);

    const out = await exportMergedPdf(sourceFiles, pages, [
      makeTextAnnotation('amiri'),
      { ...makeTextAnnotation('tajawal'), id: 't2', yRatio: 0.3 },
    ]);
    const doc = await PDFDocument.load(out);

    const objectDump: string[] = [];
    for (const [, obj] of doc.context.enumerateIndirectObjects()) {
      objectDump.push(obj.toString());
    }
    const dump = objectDump.join('\n');
    expect(dump).toContain('Amiri');
    expect(dump).toContain('Tajawal');
  });
});
