import * as THREE from 'three';
import { computeAtmosphereAlphas } from '../../domain/atmosphere/visibility.js';

const VERTEX_SHADER = /* glsl */ `
  void main() {
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

// رنگ‌های پایهٔ ثابت لایه‌ها (sRGB، هگز). هر ابزار رنگ ثابت خودش را دارد
// و فقط آلفای لایهٔ خودش تغییر می‌کند:
//   روز/شب → آبی آسمانی، رطوبت → رنگ تیرهٔ خود آسمان شب
// شبیه‌سازی ماه حذف شده است.
// رنگ تیرهٔ آسمان شب همان CONFIG.render.clearColor است که main.js به‌عنوان
// backgroundColor به سازنده می‌دهد؛ مقدار پیش‌فرض اینجا هم همان 0x030712 است.
export const ATMOSPHERE_COLORS = Object.freeze({
  day: 0x4785d6,
  humidity: 0x030712,
});

/** تبدیل رنگ هگز به رشتهٔ vec3 برای شیدر (فضای نمایش sRGB، ۰ تا ۱). */
function colorToGlslVec3(hexColor) {
  const value = Number(hexColor) & 0xffffff;
  const r = ((value >> 16) & 0xff) / 255;
  const g = ((value >> 8) & 0xff) / 255;
  const b = (value & 0xff) / 255;
  return `vec3(${r.toFixed(6)}, ${g.toFixed(6)}, ${b.toFixed(6)})`;
}

/**
 * شیدر دو لایهٔ کرهٔ جوی با رنگ‌های پایهٔ ثابت (برای هر دو کره یکسان).
 *
 * uniformها:
 *   uDay, uHumidity → آلفای نهایی لایه‌ها (۰ تا ۱)
 *
 * لایه‌ها از پایین به بالا با آلفای مستقیم روی هم ترکیب می‌شوند:
 * روز/شب ← رطوبت. خروجی نهایی vec4(RGB، آلفا) است و Three.js آن را
 * با NormalBlending روی پس‌زمینهٔ صحنه می‌نشاند. لایهٔ رطوبت کرهٔ داخلی همیشه
 * آلفای ۰ دارد (رطوبت روی کرهٔ داخلی اثری ندارد).
 */
function createFragmentShader({ day, humidity }) {
  return /* glsl */ `
    uniform float uDay;
    uniform float uHumidity;

    const vec3 DAY_COLOR = ${colorToGlslVec3(day)};
    const vec3 HUMIDITY_COLOR = ${colorToGlslVec3(humidity)};

    // ترکیب دو لایه با آلفای مستقیم: top روی bottom.
    vec4 blendOver(vec4 top, vec4 bottom) {
      float outAlpha = top.a + bottom.a * (1.0 - top.a);
      if (outAlpha <= 0.0001) return vec4(0.0);
      vec3 outColor = (
        top.rgb * top.a +
        bottom.rgb * bottom.a * (1.0 - top.a)
      ) / outAlpha;
      return vec4(outColor, outAlpha);
    }

    void main() {
      // اگر هر دو آلفا صفر باشند، خروجی vec4(0) است؛ یعنی کره در حالت
      // پیش‌فرض هیچ اثری روی صحنه ندارد.
      vec4 result = vec4(0.0);
      result = blendOver(vec4(DAY_COLOR, clamp(uDay, 0.0, 1.0)), result);
      result = blendOver(vec4(HUMIDITY_COLOR, clamp(uHumidity, 0.0, 1.0)), result);

      gl_FragColor = result;
    }
  `;
}

// کره‌های جوی پیش از خطوط صورت‌فلکی (۳) و ستارگان (۴) رسم می‌شوند؛
// کم‌شدن دید ستارگان از طریق ضریب عبور نور (در SkySystem) اعمال می‌شود.
const MIDDLE_RENDER_ORDER = 1;
const INNER_RENDER_ORDER = 2;

function clampUnit(value) {
  const numericValue = Number(value);
  if (!Number.isFinite(numericValue)) return 0;
  return Math.min(1, Math.max(0, numericValue));
}

/** ساخت یک لایهٔ کرهٔ جوی با هندسه، شیدر و uniformهای مستقل. */
function createAtmosphereLayer({ radius, name, renderOrder, colors }) {
  const geometry = new THREE.SphereGeometry(radius, 64, 32);
  const material = new THREE.ShaderMaterial({
    uniforms: {
      uDay: { value: 0 },
      uHumidity: { value: 0 },
    },
    vertexShader: VERTEX_SHADER,
    fragmentShader: createFragmentShader(colors),
    side: THREE.BackSide,
    transparent: true,
    depthTest: false,
    depthWrite: false,
    blending: THREE.NormalBlending,
  });

  const object = new THREE.Mesh(geometry, material);
  object.name = name;
  object.frustumCulled = false;
  object.renderOrder = renderOrder;

  return { geometry, material, object };
}

/**
 * دو کرهٔ جوی هم‌مرکز:
 *
 *   کرهٔ جوی میانی  → شعاع ۹٬۹۰۰ (بین کرهٔ آسمان داخلی ۹٬۸۰۰ و اصلی ۱۰٬۰۰۰)
 *   کرهٔ جوی داخلی  → شعاع ۹٬۷۰۰ (از همهٔ کره‌ها کوچک‌تر)
 *
 * هر دو پیش از خطوط صورت‌فلکی و ستارگان رسم می‌شوند؛ رنگ و شفافیتشان پس‌زمینهٔ
 * پشت ستارگان را می‌سازد و کم‌شدن دید ستارگان جداگانه با ضریب عبور نور در
 * SkySystem اعمال می‌شود. از داخل، ابتدا میانی و سپس داخلی رسم می‌شود. با
 * setViewpoint هنگام بیرون رفتن دوربین، سطح نزدیک و ترتیب دور به نزدیک برای
 * دیدن درست کره‌ها از بیرون تنظیم می‌شود.
 *
 * در حالت پیش‌فرض (هر دو اسلایدر صفر) آلفای همهٔ لایه‌های هر دو کره صفر است؛
 * پس هر دو کره کاملاً شفاف‌اند (شفافیت ۱۰۰٪).
 *
 * فرمول آلفاها (a = مقدار خام اسلایدر ۰ تا ۱۰۰، x = a ÷ 100) در
 * visibility.js است:
 *
 *   کرهٔ میانی:  روز/شب alpha = x    (خطی)     رطوبت alpha = 0.6 × x (خطی)
 *   کرهٔ داخلی:  روز/شب alpha = x²   (درجه دوم) رطوبت alpha = 0 (بدون اثر)
 *
 *   برای روز/شب اختلاف دو کره x − x² است که در ۵۰ بیشترین و در ۱۰۰ صفر می‌شود.
 *   شبیه‌سازی ماه حذف شده است.
 *
 * رنگ‌های پایه (ثابت): روز/شب = آبی آسمانی ‎#4785d6‎، رطوبت = رنگ تیرهٔ خود
 * آسمان شب (backgroundColor که main.js از CONFIG.render.clearColor می‌دهد؛
 * ‎#030712‎).
 */
export class AtmosphereSystem {
  #middleGeometry;
  #middleMaterial;
  #innerGeometry;
  #innerMaterial;

  constructor({
    scene,
    skyRadius,
    middleRadiusRatio = 0.99,
    innerRadiusRatio = 0.97,
    // رنگ تیرهٔ خود آسمان شب (CONFIG.render.clearColor)؛ پایهٔ رنگ لایهٔ رطوبت.
    backgroundColor = ATMOSPHERE_COLORS.humidity,
  }) {
    this.middleRadius = skyRadius * middleRadiusRatio;
    this.innerRadius = skyRadius * innerRadiusRatio;

    const backgroundColorValue = Number(backgroundColor);
    const colors = {
      day: ATMOSPHERE_COLORS.day,
      humidity: Number.isFinite(backgroundColorValue)
        ? Math.trunc(backgroundColorValue) & 0xffffff
        : ATMOSPHERE_COLORS.humidity,
    };

    const middle = createAtmosphereLayer({
      radius: this.middleRadius,
      name: 'کره جوی میانی',
      renderOrder: MIDDLE_RENDER_ORDER,
      colors,
    });
    const inner = createAtmosphereLayer({
      radius: this.innerRadius,
      name: 'کره جوی داخلی',
      renderOrder: INNER_RENDER_ORDER,
      colors,
    });

    this.#middleGeometry = middle.geometry;
    this.#middleMaterial = middle.material;
    this.#innerGeometry = inner.geometry;
    this.#innerMaterial = inner.material;

    this.middleObject = middle.object;
    this.innerObject = inner.object;

    scene.add(this.middleObject, this.innerObject);
  }

  /**
   * @param {{day?: number, humidity?: number}} optics
   * مقادیر نرمال‌شدهٔ ۰ تا ۱ از computeAtmosphereOptics (خام اسلایدرها).
   *
   * آلفای لایه‌های هر دو کره از computeAtmosphereAlphas در visibility.js
   * می‌آید؛ این متد فقط uniformها را می‌نویسد.
   */
  setOptics(optics = {}) {
    const sliderOptics = {
      day: clampUnit(optics.day),
      humidity: clampUnit(optics.humidity),
    };
    const { middle, inner } = computeAtmosphereAlphas(sliderOptics);

    this.#setUniforms(this.#middleMaterial, middle);
    this.#setUniforms(this.#innerMaterial, inner);
  }

  /**
   * تطبیق رسم کره‌های جوی با موقعیت دوربین (نسبت به مرکز کره‌ها که مبدأ صحنه است):
   *
   *   - دوربین داخل یک کره → سطح داخلی آن رسم می‌شود (BackSide)، دقیقاً مثل
   *     نمای مرکز کره‌ها؛ پس نمای داخلی و فرمول‌های رنگ/شفافیت تغییری نمی‌کنند.
   *   - دوربین بیرون یک کره → سطح نزدیک آن رسم می‌شود (FrontSide) تا کرهٔ جوی
   *     از بیرون به‌صورت پوسته‌ای شفاف دور کره‌های آسمان دیده شود.
   *
   * ترتیب رسم لایه‌های جو از دور به نزدیک تنظیم می‌شود تا ترکیب شفاف دو کره
   * درست باشد (هر دو همیشه پیش از خطوط ۳ و ستارگان ۴ می‌مانند):
   *   - دوربین داخل کرهٔ میانی (فاصله ≤ ۹۹۰۰): اول میانی (۱) بعد داخلی (۲)
   *   - دوربین بیرون کرهٔ میانی (فاصله > ۹۹۰۰): اول داخلی (۱) بعد میانی (۲)
   *
   * این متد فقط side و renderOrder را عوض می‌کند و به uniformها دست نمی‌زند.
   */
  setViewpoint(position) {
    const x = Number(position?.x) || 0;
    const y = Number(position?.y) || 0;
    const z = Number(position?.z) || 0;
    const distance = Math.hypot(x, y, z);

    const middleSide = distance > this.middleRadius
      ? THREE.FrontSide
      : THREE.BackSide;
    const innerSide = distance > this.innerRadius
      ? THREE.FrontSide
      : THREE.BackSide;

    if (this.#middleMaterial.side !== middleSide) {
      this.#middleMaterial.side = middleSide;
    }
    if (this.#innerMaterial.side !== innerSide) {
      this.#innerMaterial.side = innerSide;
    }

    const outsideMiddle = distance > this.middleRadius;
    const middleOrder = outsideMiddle ? INNER_RENDER_ORDER : MIDDLE_RENDER_ORDER;
    const innerOrder = outsideMiddle ? MIDDLE_RENDER_ORDER : INNER_RENDER_ORDER;
    if (this.middleObject.renderOrder !== middleOrder) {
      this.middleObject.renderOrder = middleOrder;
    }
    if (this.innerObject.renderOrder !== innerOrder) {
      this.innerObject.renderOrder = innerOrder;
    }
  }

  /**
   * پنهان/نمایان کردن هر دو کرهٔ جوی (برای حالت «فقط کرهٔ آسمان داخلی»).
   * پنهان‌بودن معادل شفافیت کامل است و مقادیر uniformها دست‌نخورده می‌ماند؛
   * بعد از نمایان شدن، آخرین وضعیت ابزارها همان‌طور که بود اعمال می‌شود.
   */
  setVisible(visible) {
    const isVisible = Boolean(visible);
    this.middleObject.visible = isVisible;
    this.innerObject.visible = isVisible;
  }

  dispose() {
    this.middleObject.removeFromParent();
    this.innerObject.removeFromParent();
    this.#middleGeometry.dispose();
    this.#middleMaterial.dispose();
    this.#innerGeometry.dispose();
    this.#innerMaterial.dispose();
  }

  #setUniforms(material, { day, humidity }) {
    const uniforms = material.uniforms;
    uniforms.uDay.value = day;
    uniforms.uHumidity.value = humidity;
  }
}
