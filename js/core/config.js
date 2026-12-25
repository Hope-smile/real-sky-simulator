/**
 * پیکربندی مرکزی بازی.
 * اینجا فقط مقدارهای ثابت نگهداری می‌شود؛ نه منطق بازی و نه دسترسی به DOM.
 */
export const CONFIG = Object.freeze({
  gameId: 'night-sky',
  title: 'شب‌شناس',
  version: '0.4.14',

  // در فازهای بعد برای گزارش‌های توسعه فعال می‌شود.
  debug: false,

  render: Object.freeze({
    antialias: true,
    maxPixelRatio: 2,
    clearColor: 0x030712,
  }),

  // دوربین مداری با ماوس: چرخش، زوم (تا بیرون کره‌های آسمان) و جابه‌جایی.
  camera: Object.freeze({
    fovDeg: 70,
    near: 1,
    // تا فاصلهٔ ۵۰٬۰۰۰ از مرکز + شعاع ۱۰٬۰۰۰ کره‌ها با خیال راحت دیده شود.
    far: 120000,
    minDistance: 1,
    maxDistance: 50000,
    initialDistance: 1,
  }),

  sky: Object.freeze({
    // شعاع کرهٔ آسمان اصلی در واحدهای صحنه؛ دوربین در مرکز آن قرار دارد.
    radius: 10000,
    // کرهٔ آسمان داخلی دو درصد کوچک‌تر از کرهٔ آسمان اصلی است: ۹۸۰۰.
    innerRadiusRatio: 0.98,
  }),

  atmosphere: Object.freeze({
    // کرهٔ جوی میانی یک درصد کوچک‌تر از کرهٔ آسمان اصلی است: ۹۹۰۰.
    middleRadiusRatio: 0.99,
    // کرهٔ جوی داخلی سه درصد کوچک‌تر از کرهٔ آسمان اصلی است: ۹۷۰۰.
    innerRadiusRatio: 0.97,
  }),

  loop: Object.freeze({
    // اگر تب برای مدتی غیرفعال شود، پرش ناگهانی شبیه‌سازی را محدود می‌کند.
    maxDeltaSeconds: 0.1,
  }),
});
