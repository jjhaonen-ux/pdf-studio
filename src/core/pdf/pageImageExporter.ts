import type { ProjectPage, SourcePdfFile } from '@/types/pdf';
import { getPdfDocumentProxy } from './thumbnails';
import { PdfProcessingError } from './errors';

export interface PageImageResult {
  name: string;
  blob: Blob;
}

export interface PageImageProgress {
  percent: number;
  stage: string;
  current: number;
  total: number;
}

/**
 * تحويل الصفحات النشطة إلى صور PNG بدقة مضاعفة (2x) عبر PDF.js.
 * يعمل في الخيط الرئيسي لأن Canvas غير متاح داخل العامل الحالي.
 */
export async function exportPagesAsPngs(
  sourceFiles: Record<string, SourcePdfFile>,
  pages: ProjectPage[],
  onProgress?: (progress: PageImageProgress) => void
): Promise<PageImageResult[]> {
  const activePages = pages.filter((p) => !p.deleted);
  if (activePages.length === 0) {
    throw new PdfProcessingError('NO_ACTIVE_PAGES', 'لا توجد صفحات نشطة للتحويل.');
  }

  const results: PageImageResult[] = [];
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new PdfProcessingError('UNKNOWN', 'تعذر تجهيز لوحة الرسم لتحويل الصفحات.');
  }

  for (let i = 0; i < activePages.length; i++) {
    const pageRef = activePages[i];
    const source = sourceFiles[pageRef.sourceFileId];
    if (!source) continue;

    onProgress?.({
      percent: Math.round((i / activePages.length) * 95),
      stage: `جارٍ تحويل الصفحة ${i + 1} من ${activePages.length} إلى صورة...`,
      current: i + 1,
      total: activePages.length,
    });

    const doc = await getPdfDocumentProxy(source);
    const pdfPage = await doc.getPage(pageRef.sourcePageIndex + 1);

    // الدوران الكلي = دوران الصفحة الأصلي + دوران المستخدم في المشروع
    const totalRotation = (((pdfPage.rotate + pageRef.rotation) % 360) + 360) % 360;
    const viewport = pdfPage.getViewport({ scale: 2, rotation: totalRotation });

    canvas.width = Math.floor(viewport.width);
    canvas.height = Math.floor(viewport.height);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    await pdfPage.render({ canvasContext: ctx, viewport }).promise;

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, 'image/png')
    );
    if (!blob) {
      throw new PdfProcessingError('UNKNOWN', `تعذر تحويل الصفحة ${i + 1} إلى صورة.`);
    }

    const label = String(i + 1).padStart(3, '0');
    results.push({ name: `page-${label}.png`, blob });
  }

  onProgress?.({
    percent: 100,
    stage: 'اكتمل تحويل الصفحات إلى صور.',
    current: activePages.length,
    total: activePages.length,
  });

  return results;
}
