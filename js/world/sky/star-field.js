import * as THREE from 'three';
import { STARS } from '../../data/stars.js';
import { equatorialToCartesian } from '../../domain/astro/coords.js';

const VERTEX_SHADER = /* glsl */ `
  attribute vec3 aColor;
  attribute float aSize;
  attribute float aBrightness;

  uniform float uPixelRatio;

  varying vec3 vColor;
  varying float vBrightness;

  void main() {
    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mvPosition;
    gl_PointSize = aSize * uPixelRatio;
    vColor = aColor;
    vBrightness = aBrightness;
  }
`;

const FRAGMENT_SHADER = /* glsl */ `
  uniform float uHaloWeight;
  uniform float uVisibility;

  varying vec3 vColor;
  varying float vBrightness;

  void main() {
    // d از ۰ در مرکز نقطه تا ۱ در لبهٔ آن است.
    vec2 offset = gl_PointCoord - vec2(0.5);
    float d = length(offset) * 2.0;
    if (d > 1.0) discard;

    // هستهٔ روشن در مرکز و هالهٔ کم‌نورتر اطراف آن؛ کاهش uHaloWeight
    // هاله را جمع‌تر و کنتراست ستاره را بیشتر می‌کند.
    float core = smoothstep(0.5, 0.0, d);
    float halo = smoothstep(1.0, 0.2, d);

    // روشنایی پایه ستاره از vBrightness (قدر ظاهری و ضرایب ثابت همین میدان)
    // می‌آید و uVisibility ضریب عبور نور از کره‌های جوی را اعمال می‌کند:
    // ۱ یعنی دید کامل و ۰ یعنی پنهان‌شدن کامل ستاره. آلفای پایه مثل قبل تا ۱
    // محدود می‌شود تا ضریب عبور روی همهٔ ستاره‌ها (حتی هسته‌های اشباع‌شده) خطی و
    // یکنواخت عمل کند.
    float baseAlpha = clamp((core + halo * uHaloWeight) * vBrightness, 0.0, 1.0);
    float alpha = baseAlpha * clamp(uVisibility, 0.0, 1.0);

    gl_FragColor = vec4(vColor, alpha);
  }
`;

const DEFAULT_HALO_WEIGHT = 0.32;

// ستارگانی که روی خطوط صورت‌های فلکی قرار دارند در کرهٔ آسمان داخلی دو برابر
// روشن‌تر رسم می‌شوند؛ ضرب در brightnessMultiplier = 3 همان کره، روشنایی ثابت
// ۶ برابر روشنایی پایه را می‌دهد.
const CONSTELLATION_STAR_BRIGHTNESS_BOOST = 2;

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

/**
 * تبدیل شاخص رنگ B−V به دمای مؤثر تقریبی (فرمول بالستروس).
 */
function bvToKelvin(bv) {
  return 4600 * (
    1 / (0.92 * bv + 1.7) +
    1 / (0.92 * bv + 0.62)
  );
}

/**
 * تبدیل دمای مؤثر (کلوین) به رنگ RGB در بازهٔ ۰ تا ۱.
 * تقریب رایج Tanner Helland برای دمای ۱۰۰۰ تا ۴۰۰۰۰ کلوین.
 */
function kelvinToRgb(kelvin) {
  const t = kelvin / 100;
  let red;
  let green;
  let blue;

  if (t <= 66) {
    red = 255;
    green = 99.4708025861 * Math.log(t) - 161.1195681661;
    blue = t <= 19
      ? 0
      : 138.5177312231 * Math.log(t - 10) - 305.0447927307;
  } else {
    red = 329.698727446 * ((t - 60) ** -0.1332047592);
    green = 288.1221695283 * ((t - 60) ** -0.0755148492);
    blue = 255;
  }

  return [
    clamp(red, 0, 255) / 255,
    clamp(green, 0, 255) / 255,
    clamp(blue, 0, 255) / 255,
  ];
}

/**
 * رنگ ستاره از روی شاخص رنگ B−V.
 * رنگ‌ها کمی به سفید نزدیک می‌شوند تا مثل آسمان واقعی ملایم دیده شوند.
 */
function bvToRgb(bv) {
  if (bv === null || !Number.isFinite(bv)) {
    return [1, 1, 1];
  }

  const clampedBv = clamp(bv, -0.4, 2.0);
  const [r, g, b] = kelvinToRgb(bvToKelvin(clampedBv));
  const whiten = 0.38;

  return [
    r + (1 - r) * whiten,
    g + (1 - g) * whiten,
    b + (1 - b) * whiten,
  ];
}

/**
 * اندازه و روشنایی نمایشی از روی قدر ظاهری.
 *
 * شار نسبی ستاره‌ها برابر ۱۰^(-۰٫۴ × (m − ۶)) است؛ یعنی هر ۵ قدر اختلاف،
 * ۱۰۰ برابر تغییر شار. نمایش مستقیم این نسبت روی نمایشگر ممکن نیست، بنابراین
 * ریشهٔ چهارم شار در اندازهٔ نقطه و لگاریتم شار در شفافیت آن استفاده می‌شود
 * تا ترتیب روشنایی ستارگان همان ترتیب قدر ظاهری باقی بماند.
 */
function visualMagnitude(magnitude) {
  const relativeFlux = 10 ** (-0.4 * (magnitude - 6));
  const size = 0.85 + 1.65 * (relativeFlux ** 0.25);
  const brightness = clamp(
    0.45 + 0.16 * Math.log10(relativeFlux),
    0.45,
    0.95,
  );

  return { size, brightness };
}

/**
 * میدان ستارگان کرهٔ آسمان.
 * موقعیت هر ستاره از بعد و میل واقعی آن محاسبه می‌شود و اندازه/شفافیت آن
 * از قدر ظاهری و رنگش از شاخص B−V به دست می‌آید.
 *
 * ستارگانی که رأس یکی از خطوط صورت‌های فلکی هستند (ستون isConstellationStar
 * در دادهٔ کاتالوگ) شفافیت پایه‌شان دو برابر می‌شود (مقدار aBrightness تا ۱٫۹)
 * تا در آسمان بهتر دیده شوند. ضریب brightnessMultiplier نیز شفافیت همهٔ
 * ستارگان همین میدان را یکجا چند برابر می‌کند و haloWeight وزن هالهٔ اطراف
 * هستهٔ ستاره را تعیین می‌کند (کرهٔ آسمان داخلی از هر دو برای درخشان‌تر و
 * پرکنتراست‌تر دیده شدن استفاده می‌کند: ۲ × ۳ = ۶ برابر روشنایی پایه).
 *
 * روشنایی پایهٔ هر ستاره ثابت است، ولی ضریب عبور نور هر کرهٔ جوی
 * دید ستارگان (روز/شب و رطوبت) با uniform uVisibility روی کل این میدان اعمال می‌شود:
 * کره‌های جوی پیش از ستارگان رسم می‌شوند و دیده‌شدن ستاره‌ها را با همین ضریب
 * کم می‌کنند (روز/شب در ۱۰۰ همهٔ ستاره‌ها را پنهان می‌کند).
 */
export class StarField {
  #material;
  #geometry;

  /**
   * @param {{
   *   radius: number,
   *   pixelRatio?: number,
   *   stars?: Array<Array<number|boolean|null>>,
   *   brightnessMultiplier?: number,
   *   haloWeight?: number,
   * }} options
   * stars می‌تواند زیرمجموعه‌ای از کاتالوگ باشد؛ مثلاً ستارگان کرهٔ آسمان اصلی
   * یا ستارگان اصلی صورت‌های فلکی برای کرهٔ آسمان داخلی.
   * brightnessMultiplier ضریب اضافی روشنایی برای همهٔ ستارگان همین میدان است.
   * haloWeight وزن هالهٔ اطراف هسته است (پیش‌فرض ۰٫۳۲)؛ مقدار کمتر یعنی هالهٔ
   * جمع‌تر و ستارهٔ خوش‌تعریف‌تر با کنتراست بیشتر.
   */
  constructor({
    radius,
    pixelRatio = 1,
    stars = STARS,
    brightnessMultiplier = 1,
    haloWeight = DEFAULT_HALO_WEIGHT,
  }) {
    const count = stars.length;
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    const sizes = new Float32Array(count);
    const brightnesses = new Float32Array(count);

    for (let i = 0; i < count; i += 1) {
      const [raDeg, decDeg, magnitude, bv, , isConstellationStar] = stars[i];
      const point = equatorialToCartesian(raDeg, decDeg, radius);
      const color = bvToRgb(bv);
      const { size, brightness } = visualMagnitude(magnitude);
      const brightnessBoost = isConstellationStar
        ? CONSTELLATION_STAR_BRIGHTNESS_BOOST
        : 1;

      const offset = i * 3;
      positions[offset] = point.x;
      positions[offset + 1] = point.y;
      positions[offset + 2] = point.z;

      colors[offset] = color[0];
      colors[offset + 1] = color[1];
      colors[offset + 2] = color[2];

      sizes[i] = size;
      brightnesses[i] = brightness * brightnessBoost * brightnessMultiplier;
    }

    this.#geometry = new THREE.BufferGeometry();
    this.#geometry.setAttribute(
      'position',
      new THREE.BufferAttribute(positions, 3),
    );
    this.#geometry.setAttribute(
      'aColor',
      new THREE.BufferAttribute(colors, 3),
    );
    this.#geometry.setAttribute(
      'aSize',
      new THREE.BufferAttribute(sizes, 1),
    );
    this.#geometry.setAttribute(
      'aBrightness',
      new THREE.BufferAttribute(brightnesses, 1),
    );

    this.#material = new THREE.ShaderMaterial({
      uniforms: {
        uPixelRatio: { value: pixelRatio },
        uHaloWeight: { value: haloWeight },
        uVisibility: { value: 1 },
      },
      vertexShader: VERTEX_SHADER,
      fragmentShader: FRAGMENT_SHADER,
      transparent: true,
      depthTest: false,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    this.object = new THREE.Points(this.#geometry, this.#material);
    this.object.name = 'Stars';
    this.object.frustumCulled = false;
    // ستارگان پس از کره‌های جوی (۱ و ۲) و خطوط صورت‌فلکی (۳) کشیده می‌شوند؛
    // کم‌شدن دیدشان از راه ضریب uVisibility (عبور نور از جو) اعمال می‌شود.
    this.object.renderOrder = 4;
  }

  setPixelRatio(pixelRatio) {
    this.#material.uniforms.uPixelRatio.value = pixelRatio;
  }

  /**
   * ضریب عبور نور کره‌های جوی برای این میدان (۰ تا ۱).
   * ۱ یعنی دید کامل ستارگان و ۰ یعنی پنهان‌شدن کامل آن‌ها.
   */
  setVisibility(visibility) {
    const numericValue = Number(visibility);
    this.#material.uniforms.uVisibility.value = Number.isFinite(numericValue)
      ? Math.min(1, Math.max(0, numericValue))
      : 1;
  }

  dispose() {
    this.#geometry.dispose();
    this.#material.dispose();
  }
}
