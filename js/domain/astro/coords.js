export const DEG_TO_RAD = Math.PI / 180;

/**
 * تبدیل مختصات استوایی (بعد و میل) به بردار سه‌بعدی روی کرهٔ سماوی.
 *
 * دستگاه استوایی داخلی (دستگاه راست‌دست):
 *   +Y  → قطب شمال سماوی (میل +۹۰ درجه)
 *   +X  → نقطهٔ اعتدال بهاری (بعد صفر)
 *   -Z  → بعد ۹۰ درجه
 * بنابراین با افزایش بعد، بردار در جهت -Z می‌چرخد.
 *
 * این تابع کاملاً خالص است و به Three.js یا DOM وابسته نیست.
 *
 * @param {number} rightAscensionDeg بعد بر حسب درجه (۰ تا ۳۶۰)
 * @param {number} declinationDeg میل بر حسب درجه (−۹۰ تا +۹۰)
 * @param {number} radius شعاع کره
 * @returns {{x: number, y: number, z: number}}
 */
export function equatorialToCartesian(
  rightAscensionDeg,
  declinationDeg,
  radius = 1,
) {
  const ra = rightAscensionDeg * DEG_TO_RAD;
  const dec = declinationDeg * DEG_TO_RAD;
  const cosDec = Math.cos(dec);

  return {
    x: radius * cosDec * Math.cos(ra),
    y: radius * Math.sin(dec),
    z: -radius * cosDec * Math.sin(ra),
  };
}
