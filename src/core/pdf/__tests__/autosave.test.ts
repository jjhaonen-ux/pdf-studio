import { describe, expect, it } from 'vitest';
import { isValidAutosavePayload, serializeProject } from '../autosave';

describe('الحفظ التلقائي: بناء الحمولة والتحقق منها', () => {
  const base = {
    sourceFiles: {
      a: {
        id: 'a',
        name: 'a.pdf',
        sizeBytes: 10,
        pageCount: 1,
        bytes: new Uint8Array([1, 2, 3]),
        pageRangeInput: '',
        colorTag: '#000',
      },
    },
    fileOrder: ['a'],
    pages: [{ id: 'p1', sourceFileId: 'a', sourcePageIndex: 0, rotation: 0 as const, deleted: false }],
    annotations: [],
    savedSignatures: [],
    outputFilename: 'out.pdf',
    exportDecorations: { addPageNumbers: true, watermarkText: 'سري' },
  };

  it('يبني حمولة صالحة تحمل كل حقول المشروع', () => {
    const payload = serializeProject(base);
    expect(payload.version).toBe(1);
    expect(payload.savedAt).toBeGreaterThan(0);
    expect(payload.pages).toHaveLength(1);
    expect(payload.exportDecorations.watermarkText).toBe('سري');
    expect(isValidAutosavePayload(payload)).toBe(true);
  });

  it('يرفض الحمولات التالفة أو الناقصة', () => {
    expect(isValidAutosavePayload(null)).toBe(false);
    expect(isValidAutosavePayload({})).toBe(false);
    expect(isValidAutosavePayload({ version: 2, savedAt: 1 })).toBe(false);
    expect(
      isValidAutosavePayload({ version: 1, savedAt: 1, sourceFiles: {}, fileOrder: [] })
    ).toBe(false);
  });
});
