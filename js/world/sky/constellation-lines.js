import * as THREE from 'three';
import { CONSTELLATIONS } from '../../data/constellations.js';
import { equatorialToCartesian } from '../../domain/astro/coords.js';

const LINE_COLOR = 0x6f8fff;
const LINE_OPACITY = 0.56;

/**
 * راهنمای خطوط صورت‌های فلکی.
 * خطوط هر ۸۸ صورت‌فلکی رسمی IAU را از مختصات بعد و میل واقعی می‌سازد
 * و با هر بار تغییر وضعیت آسمان، همراه با کرهٔ آسمان می‌چرخد.
 */
export class ConstellationLines {
  #geometry;
  #material;

  constructor({ radius }) {
    const positions = [];

    for (const constellation of CONSTELLATIONS) {
      for (const line of constellation.lines) {
        for (let i = 1; i < line.length; i += 1) {
          const start = equatorialToCartesian(line[i - 1][0], line[i - 1][1], radius);
          const end = equatorialToCartesian(line[i][0], line[i][1], radius);
          positions.push(start.x, start.y, start.z, end.x, end.y, end.z);
        }
      }
    }

    this.#geometry = new THREE.BufferGeometry();
    this.#geometry.setAttribute(
      'position',
      new THREE.Float32BufferAttribute(positions, 3),
    );

    this.#material = new THREE.LineBasicMaterial({
      color: LINE_COLOR,
      transparent: true,
      opacity: LINE_OPACITY,
      depthTest: false,
      depthWrite: false,
    });

    this.object = new THREE.LineSegments(this.#geometry, this.#material);
    this.object.name = 'ConstellationLines';
    this.object.frustumCulled = false;
    // خطوط پس از کره‌های جوی (۱ و ۲) و پیش از ستارگان (۴) کشیده می‌شوند تا
    // ستارگان روی آن‌ها دیده شوند؛ کم‌شدن دید خطوط با ضریب عبور نور کرهٔ جوی
    // داخلی (setVisibility) اعمال می‌شود.
    this.object.renderOrder = 3;
    this.object.visible = false;
  }

  setVisible(visible) {
    this.object.visible = Boolean(visible);
  }

  /**
   * ضریب عبور نور کرهٔ جوی داخلی برای خطوط (۰ تا ۱): شفافیت خطوط در
   * LINE_OPACITY ضرب می‌شود؛ ۰ یعنی خطوط کاملاً پنهان می‌شوند.
   */
  setVisibility(visibility) {
    const numericValue = Number(visibility);
    const factor = Number.isFinite(numericValue)
      ? Math.min(1, Math.max(0, numericValue))
      : 1;
    this.#material.opacity = LINE_OPACITY * factor;
  }

  dispose() {
    this.#geometry.dispose();
    this.#material.dispose();
  }
}
