import { PDFDocument } from 'pdf-lib';
import type { ProjectPage, SourcePdfFile } from '@/types/pdf';
import { getPdfDocumentProxy } from './thumbnails';
import { PdfProcessingError } from './errors';

export interface CompressProgress {
  percent: number;
  stage: string;
  current: number;
  total: number;
}

export interface CompressResult {
  bytes: Uint8Array;
  originalSizeBytes: number;
}

/** جودة JPEG الافتراضية للضغط القوي — توازن جيد بين الوضوح والحجم */
const JPEG_QUALITY = 0.6;
/** دقة الرسم (1.5 ≈ 108 dpi) كافية للقراءة والطباعة المنزلية */
const RENDER_SCALE = 1.5;

/**
 * ضغط قوي للمستند: يعيد رسم كل صفحة نشطة كصورة JPEG مضغوطة ويعيد بناء الملف.
 * يناسب المستندات الممسوحة ضوئياً والملفات الثقيلة بالصور.
 * تنبيه: النص داخل الصفحات يصبح جزءاً من الصورة (غير قابل للتحديد).
 */
export async function compressPdfRaster(
  sourceFiles: Record<string, SourcePdfFile>,
  pages: ProjectPage[],
  onProgress?: (progress: CompressProgress) => void
): Promise<CompressResult> {
  const activePages = pages.filter((p) => !p.deleted);
  if (activePages.length === 0) {
    throw new PdfProcessingError('NO_ACTIVE_PAGES', 'لا توجد صفحات نشطة للضغط.');
  }

  const originalSizeBytes = activePages.reduce((sum, p) => {
    const src = sourceFiles[p.sourceFileId];
    if (!src || src.pageCount === 0) return sum;
    // حصة الصفحة التقريبية من حجم ملفها الأصلي
    return sum + Math.round(src.sizeBytes / src.pageCount);
  }, 0);

  const output = await PDFDocument.create();
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new PdfProcessingError('UNKNOWN', 'تعذر تجهيز لوحة الرسم للضغط.');
  }

  for (let i = 0; i < activePages.length; i++) {
    const pageRef = activePages[i];
    const source = sourceFiles[pageRef.sourceFileId];
    if (!source) continue;

    onProgress?.({
      percent: Math.round((i / activePages.length) * 92),
      stage: `جارٍ ضغط الصفحة ${i + 1} من ${activePages.length}...`,
      current: i + 1,
      total: activePages.length,
    });

    const doc = await getPdfDocumentProxy(source);
    const pdfPage = await doc.getPage(pageRef.sourcePageIndex + 1);
    const totalRotation = (((pdfPage.rotate + pageRef.rotation) % 360) + 360) % 360;

    const viewport = pdfPage.getViewport({ scale: RENDER_SCALE, rotation: totalRotation });
    canvas.width = Math.floor(viewport.width);
    canvas.height = Math.floor(viewport.height);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    await pdfPage.render({ canvasContext: ctx, viewport }).promise;

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, 'image/jpeg', JPEG_QUALITY)
    );
    if (!blob) {
      throw new PdfProcessingError('UNKNOWN', `تعذر ضغط الصفحة ${i + 1}.`);
    }

    const jpg = await output.embedJpg(await blob.arrayBuffer());

    // الحفاظ على أبعاد الصفحة الأصلية بالنقاط (بدون مقياس الرسم)
    const ptViewport = pdfPage.getViewport({ scale: 1, rotation: totalRotation });
    const page = output.addPage([ptViewport.width, ptViewport.height]);
    page.drawImage(jpg, { x: 0, y: 0, width: ptViewport.width, height: ptViewport.height });
  }

  onProgress?.({
    percent: 96,
    stage: 'جارٍ حفظ الملف المضغوط...',
    current: activePages.length,
    total: activePages.length,
  });

  const bytes = await output.save({ useObjectStreams: true });
  return { bytes, originalSizeBytes };
}
