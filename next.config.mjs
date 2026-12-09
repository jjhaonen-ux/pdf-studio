/** إزالة بادئة node: من الاستيرادات دون الحاجة لاستيراد حزمة webpack نفسها */
class StripNodePrefixPlugin {
  apply(compiler) {
    compiler.hooks.normalModuleFactory.tap('StripNodePrefix', (nmf) => {
      nmf.hooks.beforeResolve.tap('StripNodePrefix', (resolveData) => {
        if (resolveData?.request?.startsWith('node:')) {
          resolveData.request = resolveData.request.slice('node:'.length);
        }
      });
    });
  }
}

/** @type {import('next').NextConfig} */
const nextConfig = {
  // إنتاج ملفات ثابتة داخل مجلد out/ جاهزة للرفع مباشرة على أي استضافة ثابتة
  output: 'export',
  images: {
    unoptimized: true,
  },
  webpack: (config) => {
    // منع أخطاء حزمة canvas الاختيارية عند استخدام pdfjs-dist في المتصفح
    config.resolve.alias.canvas = false;

    // fontLoader.ts يستورد node:fs/node:path ديناميكياً كمسار احتياطي لبيئة الاختبارات فقط.
    // نحوّل البادئة node: إلى الاسم العادي ثم نجعلها وحدات فارغة في حزمة المتصفح.
    config.plugins.push(new StripNodePrefixPlugin());
    config.resolve.fallback = {
      ...config.resolve.fallback,
      fs: false,
      path: false,
    };

    return config;
  },
};

export default nextConfig;
