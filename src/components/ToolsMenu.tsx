'use client';

import { useRef, useState } from 'react';
import { FileImage, FileArchive, Images, Loader2, Wrench } from 'lucide-react';
import { usePdfStore } from '@/store/usePdfStore';
import { imagesToPdf } from '@/core/pdf/imageConverter';
import { exportPagesAsPngs } from '@/core/pdf/pageImageExporter';
import { compressPdfRaster } from '@/core/pdf/compressPdf';
import { formatBytes } from '@/core/pdf/engine';
import { triggerBlobDownload, triggerPdfDownload } from '@/core/pdf/engine';

/**
 * قائمة أدوات تحويل إضافية تعمل محلياً بالكامل:
 * تحويل صور إلى PDF، وتحويل الصفحات النشطة إلى صور PNG داخل ZIP.
 */
export function ToolsMenu() {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);

  const pages = usePdfStore((s) => s.pages);
  const sourceFiles = usePdfStore((s) => s.sourceFiles);
  const outputFilename = usePdfStore((s) => s.outputFilename);
  const setError = usePdfStore((s) => s.setError);
  const setStatusMessage = usePdfStore((s) => s.setStatusMessage);

  const activeCount = pages.filter((p) => !p.deleted).length;
  const baseName = outputFilename.trim().replace(/\.pdf$/i, '') || 'merged-document';

  const handleImagesPicked = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setBusy('جارٍ تحويل الصور إلى PDF...');
    try {
      const bytes = await imagesToPdf(Array.from(files), (p) => setBusy(p.stage));
      triggerPdfDownload(bytes, `${baseName}-images.pdf`);
      setStatusMessage(`تم تحويل ${files.length} صورة إلى ملف PDF وتنزيله بنجاح.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر تحويل الصور إلى PDF.');
    } finally {
      setBusy(null);
      if (imageInputRef.current) imageInputRef.current.value = '';
    }
  };

  const handleCompress = async () => {
    setBusy('جارٍ ضغط المستند...');
    try {
      const { bytes, originalSizeBytes } = await compressPdfRaster(sourceFiles, pages, (p) =>
        setBusy(p.stage)
      );
      triggerPdfDownload(bytes, `${baseName}-compressed.pdf`);
      const ratio =
        originalSizeBytes > 0
          ? Math.max(0, Math.round((1 - bytes.byteLength / originalSizeBytes) * 100))
          : 0;
      setStatusMessage(
        `تم ضغط المستند: من ${formatBytes(originalSizeBytes)} إلى ${formatBytes(bytes.byteLength)}` +
          (ratio > 0 ? ` (توفير ${ratio}%).` : '.') +
          ' ملاحظة: أصبح النص داخل الصفحات صورة غير قابلة للتحديد.'
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر ضغط المستند.');
    } finally {
      setBusy(null);
    }
  };

  const handlePagesToImages = async () => {
    setBusy('جارٍ تحويل الصفحات إلى صور...');
    try {
      const results = await exportPagesAsPngs(sourceFiles, pages, (p) => setBusy(p.stage));
      const JSZip = (await import('jszip')).default;
      const zip = new JSZip();
      for (const r of results) zip.file(r.name, r.blob);
      const blob = await zip.generateAsync({ type: 'blob' });
      triggerBlobDownload(blob, `${baseName}-pages-png.zip`);
      setStatusMessage(`تم تحويل ${results.length} صفحة إلى صور PNG داخل أرشيف ZIP وتنزيله.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر تحويل الصفحات إلى صور.');
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="relative">
      <input
        ref={imageInputRef}
        type="file"
        accept="image/*"
        multiple
        className="hidden"
        aria-label="اختيار صور لتحويلها إلى PDF"
        onChange={(e) => handleImagesPicked(e.target.files)}
      />
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        disabled={busy !== null}
        title="أدوات التحويل"
        aria-label="أدوات التحويل"
        aria-expanded={open}
        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-2 text-xs font-medium text-slate-600 dark:text-slate-300 transition hover:border-blue-200 dark:hover:border-blue-800 hover:bg-blue-50 dark:hover:bg-blue-950 hover:text-blue-700 dark:hover:text-blue-300 disabled:cursor-not-allowed disabled:opacity-50"
      >
        {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Wrench className="h-4 w-4" />}
        <span className="hidden md:inline">{busy ?? 'أدوات'}</span>
      </button>
      {open && (
        <>
          <button
            type="button"
            aria-label="إغلاق قائمة الأدوات"
            className="fixed inset-0 z-40 cursor-default"
            onClick={() => setOpen(false)}
          />
          <div
            role="menu"
            className="absolute left-0 top-full z-50 mt-1 w-64 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-1.5 shadow-lg"
          >
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setOpen(false);
                imageInputRef.current?.click();
              }}
              className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-right text-xs font-medium text-slate-700 dark:text-slate-200 transition hover:bg-blue-50 dark:hover:bg-blue-950 hover:text-blue-700 dark:hover:text-blue-300"
            >
              <Images className="h-4 w-4 shrink-0" />
              <span>تحويل صور إلى PDF</span>
            </button>
            <button
              type="button"
              role="menuitem"
              disabled={activeCount === 0}
              onClick={() => {
                setOpen(false);
                void handleCompress();
              }}
              className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-right text-xs font-medium text-slate-700 dark:text-slate-200 transition hover:bg-blue-50 dark:hover:bg-blue-950 hover:text-blue-700 dark:hover:text-blue-300 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <FileArchive className="h-4 w-4 shrink-0" />
              <span>ضغط المستند (تصبح الصفحات صوراً)</span>
            </button>
            <button
              type="button"
              role="menuitem"
              disabled={activeCount === 0}
              onClick={() => {
                setOpen(false);
                void handlePagesToImages();
              }}
              className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-right text-xs font-medium text-slate-700 dark:text-slate-200 transition hover:bg-blue-50 dark:hover:bg-blue-950 hover:text-blue-700 dark:hover:text-blue-300 disabled:cursor-not-allowed disabled:opacity-40"
            >
              <FileImage className="h-4 w-4 shrink-0" />
              <span>الصفحات النشطة كصور PNG (ZIP)</span>
            </button>
          </div>
        </>
      )}
    </div>
  );
}
