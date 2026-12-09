/// <reference lib="webworker" />

import type {
  ExportDecorations,
  ExportProgressEvent,
  PageAnnotation,
  ProjectPage,
  SourcePdfFile,
  TextExportMode,
} from '@/types/pdf';
import { exportMergedPdf, exportSplitPdfs } from './engine';

export interface ExportWorkerRequest {
  id: string;
  sourceFiles: Record<string, SourcePdfFile>;
  pages: ProjectPage[];
  annotations: PageAnnotation[];
  textExportMode: TextExportMode;
  preRenderedTextPngs?: Record<string, Uint8Array>;
  /** تقسيم كل صفحة نشطة إلى ملف PDF منفصل */
  splitPages?: boolean;
  /** ترقيم الصفحات والعلامة المائية */
  decorations?: ExportDecorations;
}

export type ExportWorkerResponse =
  | { type: 'progress'; id: string; progress: ExportProgressEvent }
  | { type: 'result'; id: string; bytesList: Uint8Array[] }
  | { type: 'error'; id: string; message: string };

const ctx: DedicatedWorkerGlobalScope = self as unknown as DedicatedWorkerGlobalScope;

ctx.onmessage = async (event: MessageEvent<ExportWorkerRequest>) => {
  const {
    id,
    sourceFiles,
    pages,
    annotations,
    textExportMode,
    preRenderedTextPngs,
    splitPages,
    decorations,
  } = event.data;

  try {
    const onProgress = (progress: ExportProgressEvent) => {
      const msg: ExportWorkerResponse = { type: 'progress', id, progress };
      ctx.postMessage(msg);
    };

    const bytesList = splitPages
      ? await exportSplitPdfs(sourceFiles, pages, annotations, {
          textExportMode,
          preRenderedTextPngs,
          decorations,
          onProgress,
        })
      : [
          await exportMergedPdf(sourceFiles, pages, annotations, {
            textExportMode,
            preRenderedTextPngs,
            decorations,
            onProgress,
          }),
        ];

    const msg: ExportWorkerResponse = { type: 'result', id, bytesList };
    // نقل ملكية الذاكرة (Transferable) إلى الخيط الرئيسي دون نسخ مزدوج
    ctx.postMessage(msg, bytesList.map((b) => b.buffer));
  } catch (err) {
    const msg: ExportWorkerResponse = {
      type: 'error',
      id,
      message: err instanceof Error ? err.message : 'حدث خطأ أثناء المعالجة في الخلفية.',
    };
    ctx.postMessage(msg);
  }
};
