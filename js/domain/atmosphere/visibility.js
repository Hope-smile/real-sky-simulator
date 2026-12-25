function normalizePercent(value) {
  const numericValue = Number(value);
  if (!Number.isFinite(numericValue)) return 0;
  return Math.min(1, Math.max(0, numericValue / 100));
}

function clampUnit(value) {
  const numericValue = Number(value);
  if (!Number.isFinite(numericValue)) return 0;
  return Math.min(1, Math.max(0, numericValue));
}

/**
 * تبدیل درصدهای ابزارهای کرهٔ جوی به پارامترهای نرمال‌شدهٔ ۰ تا ۱.
 *
 * خروجی:
 *   day, humidity → هر کدام در بازهٔ ۰ تا ۱
 *
 * شبیه‌سازی ماه حذف شده است. در حالت پیش‌فرض (هر دو اسلایدر صفر) هر دو مقدار
 * صفرند؛ پس هر دو کرهٔ جوی کاملاً شفاف‌اند و هیچ ستاره‌ای کم‌نور نمی‌شود.
 *
 * این تابع کاملاً خالص است و به Three.js یا DOM وابسته نیست.
 *
 * @param {{dayNight?: number, humidity?: number}} percents
 */
export function computeAtmosphereOptics({
  dayNight = 0,
  humidity = 0,
} = {}) {
  return {
    day: normalizePercent(dayNight),
    humidity: normalizePercent(humidity),
  };
}

/**
 * توانِ منحنی آلفای کره‌های جوی (x = مقدار اسلایدر ÷ ۱۰۰):
 *
 *   کرهٔ جوی میانی  → x¹ (خطی):      در نیمهٔ اول سریع بالا می‌رود و بیشترین
 *                                    اثر را روی ستارگان کرهٔ آسمان اصلی می‌گذارد
 *   کرهٔ جوی داخلی  → x² (درجه دوم): در نیمهٔ اول کند و شفاف می‌ماند و
 *                                    بعد از ۵۰ به کرهٔ میانی نزدیک می‌شود
 *
 * برای روز/شب اختلاف دو کره برابر S × (x − x²) است که در x = 0.5 (اسلایدر ۵۰)
 * به بیشترین مقدار می‌رسد و بعد از ۵۰ کم می‌شود تا در ۱۰۰ صفر شود.
 */
export const ATMOSPHERE_CURVE_EXPONENTS = Object.freeze({
  middle: 1,
  inner: 2,
});

/**
 * قدرت هر ابزار در a = 100 (بیشترین آلفای لایه):
 *
 *   روز/شب: ۱     → روی هر دو کره؛ در ۱۰۰ هر دو کاملاً مات‌اند و هیچ ستاره‌ای
 *                   دیده نمی‌شود (کرهٔ میانی ۱۰۰٪ و کرهٔ داخلی ۱۰۰٪)
 *   رطوبت:  ۰٫۶   → فقط روی کرهٔ جوی میانی؛ در ۱۰۰ کرهٔ میانی ۶۰٪ پوشش دارد و
 *                   کرهٔ داخلی هیچ اثری از رطوبت نمی‌گیرد (آلفای رطوبتش همیشه ۰)
 */
export const ATMOSPHERE_STRENGTHS = Object.freeze({
  day: 1,
  humidity: 0.6,
});

/**
 * آلفای لایه‌های هر دو کرهٔ جوی (خروجی برای شیدر و محاسبهٔ ضریب عبور):
 *
 *   کرهٔ میانی:
 *     day      = ATMOSPHERE_STRENGTHS.day × x^1      = x
 *     humidity = ATMOSPHERE_STRENGTHS.humidity × x^1 = 0.6 × x
 *   کرهٔ داخلی:
 *     day      = ATMOSPHERE_STRENGTHS.day × x^2      = x²
 *     humidity = 0  (رطوبت هوا روی کرهٔ جوی داخلی هیچ اثری ندارد)
 *
 * که در آن x مقدار نرمال‌شدهٔ همان ابزار است. هر ابزار فقط لایهٔ خودش را
 * تغییر می‌دهد و رنگ لایه‌ها ثابت است.
 *
 * نمونه‌ها (a = ۵۰ → x = ۰٫۵):
 *   روز/شب: میانی 0.5،  داخلی 0.25
 *   رطوبت:  میانی 0.3،  داخلی 0
 *
 * @param {{day?: number, humidity?: number}} optics
 * مقادیر نرمال‌شدهٔ ۰ تا ۱ (خروجی computeAtmosphereOptics).
 */
export function computeAtmosphereAlphas({
  day = 0,
  humidity = 0,
} = {}) {
  const normalizedDay = clampUnit(day);
  const normalizedHumidity = clampUnit(humidity);

  return {
    middle: {
      day: ATMOSPHERE_STRENGTHS.day * normalizedDay ** ATMOSPHERE_CURVE_EXPONENTS.middle,
      humidity:
        ATMOSPHERE_STRENGTHS.humidity * normalizedHumidity ** ATMOSPHERE_CURVE_EXPONENTS.middle,
    },
    inner: {
      day: ATMOSPHERE_STRENGTHS.day * normalizedDay ** ATMOSPHERE_CURVE_EXPONENTS.inner,
      humidity: 0,
    },
  };
}

/**
 * آلفای ترکیبی دو لایهٔ یک کره (همان فرمول blendOver در شیدر):
 *   alpha = 1 − (1 − day)(1 − humidity)
 */
export function combineLayerAlphas({
  day = 0,
  humidity = 0,
} = {}) {
  return 1 - (1 - clampUnit(day)) * (1 - clampUnit(humidity));
}

/**
 * ضریب عبور نور ستارگان از کره‌های جوی (۰ تا ۱؛ ۱ یعنی هیچ کم‌نوری‌ای نیست).
 *
 *   ستارگان کرهٔ آسمان داخلی (۹۸۰۰) فقط از کرهٔ جوی داخلی (۹۷۰۰) عبور می‌کنند:
 *     inner = 1 − alpha_combined(inner) = 1 − x²(روز/شب)
 *     (رطوبت هوا روی این کره اثری ندارد، پس روی این ستارگان هم اثری ندارد)
 *   ستارگان کرهٔ آسمان اصلی (۱۰۰۰۰) از هر دو کرهٔ جوی (۹۷۰۰ و ۹۹۰۰) عبور می‌کنند:
 *     outer = (1 − alpha_combined(inner)) × (1 − alpha_combined(middle))
 *
 * در a = 100 برای روز/شب هر دو کره آلفای ۱ دارند، پس outer = inner = 0 و
 * هیچ ستاره‌ای دیده نمی‌شود. در پیش‌فرض (اسلایدرها صفر) هر دو ۱ هستند.
 *
 * @param {{day?: number, humidity?: number}} optics
 * مقادیر نرمال‌شدهٔ ۰ تا ۱ (خروجی computeAtmosphereOptics).
 */
export function computeStarTransmittance(optics = {}) {
  const { middle, inner } = computeAtmosphereAlphas(optics);
  const innerTransmittance = 1 - combineLayerAlphas(inner);
  const middleTransmittance = 1 - combineLayerAlphas(middle);

  return {
    outer: innerTransmittance * middleTransmittance,
    inner: innerTransmittance,
  };
}
