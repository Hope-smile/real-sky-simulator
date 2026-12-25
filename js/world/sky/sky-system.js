import * as THREE from 'three';
import { STARS } from '../../data/stars.js';
import { StarField } from './star-field.js';
import { ConstellationLines } from './constellation-lines.js';

const X_AXIS = new THREE.Vector3(1, 0, 0);
const Y_AXIS = new THREE.Vector3(0, 1, 0);
const INNER_SKY_RADIUS_RATIO = 0.98;

// ستارگان کرهٔ آسمان داخلی برای کنتراست بیشتر و درخشان‌تر دیده شدن:
//   - روشنایی: ۲ برابر روشنایی پایه × ۳ برابر ضریب کرهٔ داخلی = ۶ برابر پایه
//   - هاله: نصف حالت عادی (۰٫۱۶ در برابر ۰٫۳۲) تا هستهٔ روشن از اطرافش
//     واضح‌تر جدا شود.
const INNER_SPHERE_BRIGHTNESS_BOOST = 3;
const INNER_SPHERE_HALO_WEIGHT = 0.16;

// ستارگان کاتالوگ به دو گروه تقسیم می‌شوند:
//   MAIN_STARS  → همهٔ ستارگان به‌جز ستارگان اصلی صورت‌های فلکی (کرهٔ آسمان اصلی)
//   INNER_STARS → ۷۵۶ ستاره‌ای که روی خطوط صورت‌های فلکی هستند (کرهٔ آسمان داخلی)
const MAIN_STARS = Object.freeze(
  STARS.filter((row) => row[5] === false),
);
const INNER_STARS = Object.freeze(
  STARS.filter((row) => row[5] === true),
);

/**
 * کره‌های آسمان: دو کرهٔ هم‌مرکز که کاملاً هم‌گام (sync) حرکت می‌کنند.
 *
 *   کرهٔ آسمان اصلی  → شعاع ۱۰٬۰۰۰؛ فقط ستارگان غیرخطوط با روشنایی ثابت پایه
 *   کرهٔ آسمان داخلی → شعاع ۹٬۸۰۰ (دو درصد کوچک‌تر)؛ ستارگان اصلی
 *                      صورت‌های فلکی (همان ستارگان روی خطوط) با روشنایی
 *                      ثابت ۶ برابر روشنایی پایه و هالهٔ نصف (کنتراست بالاتر)
 *                      + راهنمای خطوط صورت‌های فلکی (هم‌شعاع با همین کره)
 *
 * روشنایی پایهٔ ستارگان هر دو کره ثابت است (۱× برای کرهٔ اصلی و ۶× برای کرهٔ
 * داخلی)، ولی کره‌های جوی (روز/شب و رطوبت) دید ستارگان را کم می‌کنند:
 * setStarTransmittance({ outer, inner }) ضریب عبور نور را روی میدان ستارگان
 * کرهٔ اصلی، میدان ستارگان کرهٔ داخلی و خطوط صورت‌فلکی اعمال می‌کند (۰ یعنی
 * پنهان کامل، ۱ یعنی دید کامل).
 *
 * ترتیب دوران‌ها: ابتدا چرخش حول محور خود کره (محور Y داخلی، «میل آسمان»)
 * و سپس کج‌کردن کل کره حول محور X جهانی با زاویهٔ محور.
 * بنابراین بردار محور در دستگاه جهانی برابر است با:
 *   (0, cos(α), sin(α))
 * که برای α = +90 روی +Z، برای α = 0 روی +Y و برای α = −90 روی −Z قرار می‌گیرد.
 *
 * هر دو گروه دقیقاً یک quaternion مشترک می‌گیرند، پس نه در چرخش و نه در
 * کج‌شدن هیچ اختلاف یا تأخیری بین دو کره وجود ندارد.
 *
 * حالت «فقط کرهٔ آسمان داخلی» (setInnerOnly) ستارگان کرهٔ اصلی را پنهان
 * می‌کند تا فقط محتویات کرهٔ داخلی (ستارگان و خطوط صورت‌فلکی) دیده شوند؛
 * خطوط حالا بخشی از کرهٔ داخلی‌اند و همچنان تابع کلید P هستند.
 */
export class SkySystem {
  #tiltQuaternion = new THREE.Quaternion();
  #spinQuaternion = new THREE.Quaternion();
  #showConstellationLines = false;
  #showInnerOnly = false;

  constructor({
    scene,
    radius,
    innerRadiusRatio = INNER_SKY_RADIUS_RATIO,
    pixelRatio = 1,
  }) {
    this.radius = radius;
    this.innerRadius = radius * innerRadiusRatio;

    this.mainGroup = new THREE.Group();
    this.mainGroup.name = 'کره آسمان اصلی';

    this.innerGroup = new THREE.Group();
    this.innerGroup.name = 'کره آسمان داخلی';

    this.starField = new StarField({
      stars: MAIN_STARS,
      radius,
      pixelRatio,
    });
    this.starField.object.name = 'ستارگان کره آسمان اصلی';

    this.innerStarField = new StarField({
      stars: INNER_STARS,
      radius: this.innerRadius,
      pixelRatio,
      brightnessMultiplier: INNER_SPHERE_BRIGHTNESS_BOOST,
      haloWeight: INNER_SPHERE_HALO_WEIGHT,
    });
    this.innerStarField.object.name = 'ستارگان اصلی صورت‌های فلکی';

    // خطوط صورت‌های فلکی روی کرهٔ آسمان داخلی (هم‌شعاع با ستارگان آن) قرار می‌گیرند.
    this.constellationLines = new ConstellationLines({ radius: this.innerRadius });

    this.mainGroup.add(this.starField.object);
    this.innerGroup.add(this.constellationLines.object, this.innerStarField.object);

    scene.add(this.mainGroup, this.innerGroup);

    this.setOrientation({ axisAngleDeg: 0, rotationDeg: 0 });
  }

  /**
   * @param {{axisAngleDeg: number, rotationDeg: number}} orientation
   * axisAngleDeg: زاویهٔ محور در صفحهٔ yz از ‎−90‎ تا ‎+90‎
   * rotationDeg: «میل آسمان» یا چرخش کره‌ها حول محور خودشان از ۰ تا ۳۶۰
   */
  setOrientation({ axisAngleDeg, rotationDeg }) {
    const tilt = THREE.MathUtils.degToRad(axisAngleDeg);
    const spin = THREE.MathUtils.degToRad(rotationDeg);

    this.#tiltQuaternion.setFromAxisAngle(X_AXIS, tilt);
    this.#spinQuaternion.setFromAxisAngle(Y_AXIS, spin);

    // world = tilt * spin * local
    this.#tiltQuaternion.multiply(this.#spinQuaternion);

    // هر دو کره عیناً همان دوران را می‌گیرند تا کاملاً هم‌گام بمانند.
    this.mainGroup.quaternion.copy(this.#tiltQuaternion);
    this.innerGroup.quaternion.copy(this.#tiltQuaternion);
  }

  /** بردار یکهٔ محور چرخش آسمان در دستگاه جهانی (برای بررسی دقت). */
  getRotationAxisWorld(target = new THREE.Vector3()) {
    return target.set(0, 1, 0).applyQuaternion(this.mainGroup.quaternion);
  }

  setConstellationLinesVisible(visible) {
    this.#showConstellationLines = Boolean(visible);
    this.constellationLines.setVisible(this.#showConstellationLines);
  }

  /**
   * نمایش فقط کرهٔ آسمان داخلی: پنهان‌کردن ستارگان کرهٔ اصلی. از آنجا که
   * خطوط صورت‌فلکی روی کرهٔ داخلی هستند، همچنان با کلید P روشن/خاموش می‌شوند.
   */
  setInnerOnly(visible) {
    this.#showInnerOnly = Boolean(visible);
    this.starField.object.visible = !this.#showInnerOnly;
  }

  /**
   * ضریب عبور نور کره‌های جوی برای ستارگان دو کرهٔ آسمان (۰ تا ۱):
   *   outer → ستارگان کرهٔ آسمان اصلی (از هر دو کرهٔ جوی عبور می‌کنند)
   *   inner → ستارگان کرهٔ آسمان داخلی و خطوط صورت‌فلکی (فقط از کرهٔ جوی داخلی)
   * مقدار ۱ یعنی بدون کم‌شدن دید (حالت پیش‌فرض) و ۰ یعنی پنهان کامل.
   */
  setStarTransmittance({ outer = 1, inner = 1 } = {}) {
    this.starField.setVisibility(outer);
    this.innerStarField.setVisibility(inner);
    this.constellationLines.setVisibility(inner);
  }

  setPixelRatio(pixelRatio) {
    this.starField.setPixelRatio(pixelRatio);
    this.innerStarField.setPixelRatio(pixelRatio);
  }

  dispose() {
    this.starField.dispose();
    this.innerStarField.dispose();
    this.constellationLines.dispose();
    this.mainGroup.removeFromParent();
    this.innerGroup.removeFromParent();
  }
}
