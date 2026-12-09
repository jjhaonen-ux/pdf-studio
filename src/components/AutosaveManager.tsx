'use client';

import { useEffect, useRef, useState } from 'react';
import { History, X } from 'lucide-react';
import { usePdfStore } from '@/store/usePdfStore';
import {
  clearSavedProject,
  loadProjectFromIdb,
  saveProjectToIdb,
  serializeProject,
  type AutosavePayload,
} from '@/core/pdf/autosave';

const DEBOUNCE_MS = 1500;

/**
 * حفظ تلقائي للمشروع في IndexedDB مع كل تغيير، وعرض لافتة استعادة
 * عند فتح التطبيق ووجود مشروع سابق (حماية من تحديث الصفحة أو إغلاقها).
 */
export function AutosaveManager() {
  const [savedProject, setSavedProject] = useState<AutosavePayload | null>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const restoredRef = useRef(false);

  const pages = usePdfStore((s) => s.pages);
  const restoreProject = usePdfStore((s) => s.restoreProject);

  // فحص وجود مشروع محفوظ عند الإقلاع
  useEffect(() => {
    void loadProjectFromIdb().then((payload) => {
      if (payload && payload.pages.length > 0) {
        setSavedProject(payload);
      }
    });
  }, []);

  // اشتراك في التغييرات وحفظ مؤجل (debounce)
  useEffect(() => {
    const unsubscribe = usePdfStore.subscribe((state) => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
      debounceRef.current = setTimeout(() => {
        if (restoredRef.current) return;
        if (state.pages.length === 0 && state.annotations.length === 0) return;
        const payload = serializeProject({
          sourceFiles: state.sourceFiles,
          fileOrder: state.fileOrder,
          pages: state.pages,
          annotations: state.annotations,
          savedSignatures: state.savedSignatures,
          outputFilename: state.outputFilename,
          exportDecorations: state.exportDecorations,
        });
        void saveProjectToIdb(payload).catch((e) => console.error("AUTOSAVE_FAIL", e));
      }, DEBOUNCE_MS);
    });
    return () => {
      unsubscribe();
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, []);

  // إخفاء اللافتة إذا بدأ المستخدم مشروعاً جديداً بنفسه
  useEffect(() => {
    if (pages.length > 0 && savedProject) setSavedProject(null);
  }, [pages.length, savedProject]);

  if (!savedProject || pages.length > 0) return null;

  const savedDate = new Date(savedProject.savedAt);
  const timeLabel = savedDate.toLocaleTimeString('ar', { hour: '2-digit', minute: '2-digit' });

  return (
    <div
      role="status"
      className="mx-auto flex max-w-2xl items-start justify-between gap-3 rounded-xl border border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-950 px-4 py-3 text-sm text-blue-900"
    >
      <div className="flex items-start gap-2">
        <History className="mt-0.5 h-4 w-4 shrink-0 text-blue-600 dark:text-blue-400" />
        <div>
          <p className="font-semibold">يوجد مشروع محفوظ تلقائياً من الساعة {timeLabel}</p>
          <p className="mt-0.5 text-xs text-blue-700 dark:text-blue-300">
            {savedProject.pages.length} صفحة و{savedProject.annotations.length} عنصر — هل تريد
            استعادته؟
          </p>
          <div className="mt-2 flex gap-2">
            <button
              type="button"
              onClick={() => {
                restoreProject(savedProject);
                setSavedProject(null);
              }}
              className="rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-blue-700"
            >
              استعادة المشروع
            </button>
            <button
              type="button"
              onClick={() => {
                void clearSavedProject();
                setSavedProject(null);
              }}
              className="rounded-lg border border-blue-200 dark:border-blue-800 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs font-medium text-blue-700 dark:text-blue-300 transition hover:bg-blue-100 dark:hover:bg-blue-900"
            >
              تجاهل وحذف
            </button>
          </div>
        </div>
      </div>
      <button
        type="button"
        onClick={() => setSavedProject(null)}
        aria-label="إغلاق لافتة الاستعادة"
        className="rounded p-0.5 text-blue-500 hover:bg-blue-100 dark:hover:bg-blue-900"
      >
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}
