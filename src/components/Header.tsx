'use client';

import { useState } from 'react';
import {
  ChevronDown,
  Download,
  Files,
  FileText,
  HelpCircle,
  LayoutGrid,
  Loader2,
  PenTool,
  Redo2,
  ShieldCheck,
  Trash2,
  Undo2,
} from 'lucide-react';
import { usePdfStore } from '@/store/usePdfStore';
import { InfoModal } from './InfoModal';
import { ToolsMenu } from './ToolsMenu';
import ThemeToggle from './ThemeToggle';

export function Header() {
  const [infoOpen, setInfoOpen] = useState(false);
  const [exportMenuOpen, setExportMenuOpen] = useState(false);

  const {
    pages,
    annotations,
    mode,
    setMode,
    outputFilename,
    setOutputFilename,
    exportProject,
    isExporting,
    past,
    future,
    undo,
    redo,
    resetProject,
    exportDecorations,
    setExportDecorations,
  } = usePdfStore();

  const activeCount = pages.filter((p) => !p.deleted).length;

  return (
    <>
      <header className="sticky top-0 z-30 border-b border-slate-200 dark:border-slate-700 bg-white/95 dark:bg-slate-800/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-3 py-2.5 sm:px-6 sm:py-3">
          <div className="flex items-center gap-2.5 sm:gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-600 text-white shadow-sm sm:h-10 sm:w-10">
              <FileText className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-sm font-bold text-slate-900 dark:text-slate-50 sm:text-lg">
                  محرر PDF المحلي
                </h1>
                <span className="rounded-full bg-emerald-50 dark:bg-emerald-950 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                  v1.0 MVP
                </span>
              </div>
              <p className="flex items-center gap-1 text-[11px] text-emerald-700 dark:text-emerald-300 sm:text-xs">
                <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
                <span>معالجة محلية داخل المتصفح دون رفع ملفاتك لخادم</span>
              </p>
            </div>
          </div>

          {/* تبديل الوضع بين الدمج والمحرر */}
          {activeCount > 0 && (
            <nav
              aria-label="أوضاع العمل"
              className="flex items-center rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-700 p-1"
            >
              <button
                type="button"
                onClick={() => setMode('organize')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition sm:px-3 ${
                  mode === 'organize'
                    ? 'bg-white dark:bg-slate-800 text-blue-700 dark:text-blue-300 shadow-sm'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-slate-50'
                }`}
              >
                <LayoutGrid className="h-3.5 w-3.5" />
                <span>الدمج والصفحات</span>
              </button>
              <button
                type="button"
                onClick={() => setMode('editor')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition sm:px-3 ${
                  mode === 'editor'
                    ? 'bg-white dark:bg-slate-800 text-blue-700 dark:text-blue-300 shadow-sm'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-slate-50'
                }`}
              >
                <PenTool className="h-3.5 w-3.5" />
                <span>محرر الصفحة</span>
                {annotations.length > 0 && (
                  <span className="rounded-full bg-blue-100 dark:bg-blue-900 px-1.5 py-0.5 text-[10px] font-bold text-blue-700 dark:text-blue-300">
                    {annotations.length}
                  </span>
                )}
              </button>
            </nav>
          )}

          <div className="flex flex-wrap items-center gap-2">
            <ThemeToggle />
            <button
              type="button"
              onClick={() => setInfoOpen(true)}
              title="الخصوصية وفحص التوافق والمساعدة"
              aria-label="الخصوصية وفحص التوافق والمساعدة"
              className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-2 text-slate-600 dark:text-slate-300 transition hover:bg-slate-50 dark:hover:bg-slate-900 hover:text-blue-600 dark:hover:text-blue-400"
            >
              <HelpCircle className="h-4 w-4" />
            </button>

            <div className="flex items-center rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 p-0.5">
              <button
                type="button"
                onClick={undo}
                disabled={past.length === 0}
                title="تراجع (Ctrl+Z)"
                aria-label="تراجع"
                className="rounded-md p-2 text-slate-700 dark:text-slate-200 transition hover:bg-white dark:hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <Undo2 className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={redo}
                disabled={future.length === 0}
                title="إعادة التنفيذ (Ctrl+Y)"
                aria-label="إعادة التنفيذ"
                className="rounded-md p-2 text-slate-700 dark:text-slate-200 transition hover:bg-white dark:hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <Redo2 className="h-4 w-4" />
              </button>
            </div>

            {pages.length > 0 && (
              <button
                type="button"
                onClick={resetProject}
                title="بدء مشروع جديد"
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-2 text-xs font-medium text-slate-600 dark:text-slate-300 transition hover:border-red-200 dark:hover:border-red-800 hover:bg-red-50 dark:hover:bg-red-950 hover:text-red-700 dark:hover:text-red-300"
              >
                <Trash2 className="h-4 w-4" />
                <span className="hidden md:inline">مسح الكل</span>
              </button>
            )}

            <div className="flex items-center gap-1.5 sm:gap-2">
              <ToolsMenu />
              <input
                type="text"
                value={outputFilename}
                onChange={(e) => setOutputFilename(e.target.value)}
                placeholder="اسم الملف الناتج"
                aria-label="اسم الملف الناتج"
                dir="ltr"
                className="w-32 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 px-2 py-2 text-left text-xs text-slate-800 dark:text-slate-100 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 sm:w-44 sm:px-2.5 sm:text-sm"
              />
              <div className="relative flex items-center">
                <button
                  type="button"
                  onClick={() => exportProject('single')}
                  disabled={activeCount === 0 || isExporting}
                  className="inline-flex items-center gap-1.5 rounded-r-lg bg-blue-600 px-3 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-slate-300 sm:gap-2 sm:px-3.5 sm:text-sm"
                >
                  {isExporting ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Download className="h-4 w-4" />
                  )}
                  <span>
                    {isExporting ? 'جارٍ التصدير...' : `تصدير (${activeCount})`}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setExportMenuOpen((v) => !v)}
                  disabled={activeCount === 0 || isExporting}
                  title="خيارات التصدير"
                  aria-label="خيارات التصدير"
                  aria-expanded={exportMenuOpen}
                  className="rounded-l-lg border-r border-blue-500 bg-blue-600 px-1.5 py-2 text-white shadow-sm transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-slate-300"
                >
                  <ChevronDown className="h-4 w-4" />
                </button>
                {exportMenuOpen && (
                  <>
                    <button
                      type="button"
                      aria-label="إغلاق قائمة التصدير"
                      className="fixed inset-0 z-40 cursor-default"
                      onClick={() => setExportMenuOpen(false)}
                    />
                    <div
                      role="menu"
                      className="absolute left-0 top-full z-50 mt-1 w-64 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-1.5 shadow-lg"
                    >
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setExportMenuOpen(false);
                          exportProject('single');
                        }}
                        className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-right text-xs font-medium text-slate-700 dark:text-slate-200 transition hover:bg-blue-50 dark:hover:bg-blue-950 hover:text-blue-700 dark:hover:text-blue-300"
                      >
                        <Download className="h-4 w-4 shrink-0" />
                        <span>ملف واحد مدمج ({activeCount} صفحة)</span>
                      </button>
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setExportMenuOpen(false);
                          exportProject('split');
                        }}
                        className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-right text-xs font-medium text-slate-700 dark:text-slate-200 transition hover:bg-blue-50 dark:hover:bg-blue-950 hover:text-blue-700 dark:hover:text-blue-300"
                      >
                        <Files className="h-4 w-4 shrink-0" />
                        <span>تقسيم: كل صفحة ملفاً منفصلاً (ZIP)</span>
                      </button>
                      <div className="mt-1 border-t border-slate-100 dark:border-slate-700 px-3 pb-1.5 pt-2">
                        <p className="mb-1.5 text-[11px] font-bold text-slate-500 dark:text-slate-400">
                          خيارات الإخراج
                        </p>
                        <label className="flex cursor-pointer items-center gap-2 py-1 text-xs text-slate-700 dark:text-slate-200">
                          <input
                            type="checkbox"
                            checked={exportDecorations.addPageNumbers}
                            onChange={(e) =>
                              setExportDecorations({ addPageNumbers: e.target.checked })
                            }
                            className="h-3.5 w-3.5 rounded border-slate-300 dark:border-slate-600 accent-blue-600"
                          />
                          <span>ترقيم الصفحات أسفل المنتصف</span>
                        </label>
                        <input
                          type="text"
                          value={exportDecorations.watermarkText}
                          onChange={(e) =>
                            setExportDecorations({ watermarkText: e.target.value })
                          }
                          placeholder="نص العلامة المائية (اختياري)"
                          aria-label="نص العلامة المائية"
                          className="mt-1 w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 px-2 py-1.5 text-xs text-slate-800 dark:text-slate-100 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                        />
                      </div>
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>
        </div>
      </header>

      <InfoModal open={infoOpen} onClose={() => setInfoOpen(false)} />
    </>
  );
}
