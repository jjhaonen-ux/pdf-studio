import type {
  ExportDecorations,
  PageAnnotation,
  ProjectPage,
  SavedSignature,
  SourcePdfFile,
} from '@/types/pdf';

/** حمولة المشروع المحفوظ تلقائياً في IndexedDB */
export interface AutosavePayload {
  version: 1;
  savedAt: number;
  sourceFiles: Record<string, SourcePdfFile>;
  fileOrder: string[];
  pages: ProjectPage[];
  annotations: PageAnnotation[];
  savedSignatures: SavedSignature[];
  outputFilename: string;
  exportDecorations: ExportDecorations;
}

export interface AutosaveSourceState {
  sourceFiles: Record<string, SourcePdfFile>;
  fileOrder: string[];
  pages: ProjectPage[];
  annotations: PageAnnotation[];
  savedSignatures: SavedSignature[];
  outputFilename: string;
  exportDecorations: ExportDecorations;
}

/** بناء حمولة الحفظ من حالة المخزن (دالة نقية لسهولة الاختبار) */
export function serializeProject(state: AutosaveSourceState): AutosavePayload {
  return {
    version: 1,
    savedAt: Date.now(),
    sourceFiles: state.sourceFiles,
    fileOrder: state.fileOrder,
    pages: state.pages,
    annotations: state.annotations,
    savedSignatures: state.savedSignatures,
    outputFilename: state.outputFilename,
    exportDecorations: state.exportDecorations,
  };
}

/** التحقق من سلامة حمولة مقروءة قبل استعادتها (دالة نقية) */
export function isValidAutosavePayload(data: unknown): data is AutosavePayload {
  if (!data || typeof data !== 'object') return false;
  const p = data as Partial<AutosavePayload>;
  return (
    p.version === 1 &&
    typeof p.savedAt === 'number' &&
    !!p.sourceFiles &&
    typeof p.sourceFiles === 'object' &&
    Array.isArray(p.fileOrder) &&
    Array.isArray(p.pages) &&
    Array.isArray(p.annotations)
  );
}

const DB_NAME = 'pdf-studio-autosave';
const STORE_NAME = 'project';
const PROJECT_KEY = 'current';

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains(STORE_NAME)) {
        req.result.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('تعذر فتح قاعدة البيانات المحلية.'));
  });
}

/** حفظ المشروع محلياً في IndexedDB (تخزين مهيكل يحفظ Uint8Array كما هي) */
export async function saveProjectToIdb(payload: AutosavePayload): Promise<void> {
  if (typeof indexedDB === 'undefined') return;
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).put(payload, PROJECT_KEY);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('تعذر الحفظ التلقائي.'));
  });
  db.close();
}

/** قراءة المشروع المحفوظ تلقائياً إن وُجد */
export async function loadProjectFromIdb(): Promise<AutosavePayload | null> {
  if (typeof indexedDB === 'undefined') return null;
  try {
    const db = await openDb();
    const data = await new Promise<unknown>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(PROJECT_KEY);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    db.close();
    return isValidAutosavePayload(data) ? data : null;
  } catch {
    return null;
  }
}

/** حذف النسخة المحفوظة تلقائياً */
export async function clearSavedProject(): Promise<void> {
  if (typeof indexedDB === 'undefined') return;
  try {
    const db = await openDb();
    await new Promise<void>((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(PROJECT_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
    db.close();
  } catch {
    // تجاهل — الحذف محاولة فضلى
  }
}
