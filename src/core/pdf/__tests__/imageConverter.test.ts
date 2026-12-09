import { describe, expect, it } from 'vitest';
import { PDFDocument } from 'pdf-lib';
import { imagesToPdf } from '../imageConverter';

// صورة PNG حمراء 4x2 صالحة
const PNG_4x2 = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAQAAAACCAYAAAB/qvyiAAAAD0lEQVR42mP8z8DwnwEKmBgJFfn6+AAAAABJRU5ErkJggg==',
  'base64'
);

describe('imagesToPdf', () => {
  it('يحول عدة صور إلى صفحات PDF بنفس الترتيب والأبعاد النسبية', async () => {
    const files = [
      new File([PNG_4x2], 'one.png', { type: 'image/png' }),
      new File([PNG_4x2], 'two.png', { type: 'image/png' }),
    ];

    const bytes = await imagesToPdf(files);
    const doc = await PDFDocument.load(bytes);

    expect(doc.getPageCount()).toBe(2);
    // 4x2 بكسل × 0.75 = 3x1.5 نقطة
    const box = doc.getPage(0).getMediaBox();
    expect(box.width).toBeCloseTo(3, 1);
    expect(box.height).toBeCloseTo(1.5, 1);
  });

  it('يرفض عند عدم وجود صور صالحة', async () => {
    const files = [new File(['not an image'], 'notes.txt', { type: 'text/plain' })];
    await expect(imagesToPdf(files)).rejects.toMatchObject({ code: 'INVALID_HEADER' });
  });
});
