import { PDFDocument } from 'pdf-lib';
import { PdfProcessingError } from './errors';

export interface ImageToPdfProgress {
  percent: number;
  stage: string;
  current: number;
  total: number;
}

/** أقصى بُعد للصفحة الناتجة بالنقاط حتى لا تتضخم صفحات الصور العالية الدقة */
const MAX_PAGE_DIMENSION_PT = 1440;

async function decodeToPngBytes(file: File): Promise<Uint8Array> {
  // تحويل أي صيغة صورة يدعمها المتصفح (webp, bmp, gif...) إلى PNG عبر Canvas
  const bitmap = await createImageBitmap(file);
  const canvas = document.createElement('canvas');
  canvas.width = bitmap.width;
  canvas.height = bitmap.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new PdfProcessingError('UNKNOWN', 'تعذر تجهيز لوحة الرسم لمعالجة الصورة.');
  }
  ctx.drawImage(bitmap, 0, 0);
  bitmap.close();
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
  if (!blob) {
    throw new PdfProcessingError('UNKNOWN', `تعذر تحويل الصورة "${file.name}" إلى PNG.`);
  }
  return new Uint8Array(await blob.arrayBuffer());
}

/**
 * تحويل مجموعة صور إلى ملف PDF واحد: كل صورة صفحة بحجمها النسبي (96dpi → نقاط PDF)
 * مع الحفاظ على ترتيب الاختيار. يعمل محلياً بالكامل داخل المتصفح.
 */
export async function imagesToPdf(
  files: File[],
  onProgress?: (progress: ImageToPdfProgress) => void
): Promise<Uint8Array> {
  const imageFiles = files.filter((f) => f.type.startsWith('image/'));
  if (imageFiles.length === 0) {
    throw new PdfProcessingError('INVALID_HEADER', 'لم يتم اختيار أي صورة صالحة.');
  }

  const doc = await PDFDocument.create();

  for (let i = 0; i < imageFiles.length; i++) {
    const file = imageFiles[i];
    onProgress?.({
      percent: Math.round((i / imageFiles.length) * 90),
      stage: `جارٍ تحويل الصورة ${i + 1} من ${imageFiles.length}...`,
      current: i + 1,
      total: imageFiles.length,
    });

    let image;
    if (file.type === 'image/jpeg') {
      image = await doc.embedJpg(await file.arrayBuffer());
    } else if (file.type === 'image/png') {
      image = await doc.embedPng(await file.arrayBuffer());
    } else {
      image = await doc.embedPng(await decodeToPngBytes(file));
    }

    // 96 بكسل شاشة = 72 نقطة PDF، مع سقف لأبعاد الصفحة
    let widthPt = image.width * 0.75;
    let heightPt = image.height * 0.75;
    const largest = Math.max(widthPt, heightPt);
    if (largest > MAX_PAGE_DIMENSION_PT) {
      const scale = MAX_PAGE_DIMENSION_PT / largest;
      widthPt *= scale;
      heightPt *= scale;
    }

    const page = doc.addPage([widthPt, heightPt]);
    page.drawImage(image, { x: 0, y: 0, width: widthPt, height: heightPt });
  }

  onProgress?.({
    percent: 95,
    stage: 'جارٍ حفظ ملف PDF الناتج...',
    current: imageFiles.length,
    total: imageFiles.length,
  });

  return doc.save({ useObjectStreams: true });
}
