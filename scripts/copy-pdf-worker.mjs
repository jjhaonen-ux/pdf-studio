// نسخ عامل PDF.js من node_modules إلى public/ ليُخدم كملف ثابت من نفس الأصل
// (يتجنب مشاكل webpack/Terser مع ملفات .mjs في Next.js 14)
import { copyFile } from 'node:fs/promises';

const src = new URL('../node_modules/pdfjs-dist/build/pdf.worker.min.mjs', import.meta.url);
const dest = new URL('../public/pdf.worker.min.mjs', import.meta.url);

await copyFile(src, dest);
console.log('تم نسخ عامل PDF.js إلى public/pdf.worker.min.mjs');
