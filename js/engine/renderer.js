import * as THREE from 'three';

/**
 * زیرساخت رندر سه‌بعدی.
 * مالک WebGLRenderer، صحنهٔ ریشه و مدیریت اندازه است.
 * دوربین و سیستم‌های دنیا در فازهای بعدی اضافه می‌شوند و دوربین را
 * هنگام render به این کلاس می‌دهند.
 */
export class Renderer {
  #renderer;
  #resizeHandler;

  constructor({
    canvas,
    antialias = true,
    maxPixelRatio = 2,
    clearColor = 0x030712,
  } = {}) {
    if (!(canvas instanceof HTMLCanvasElement)) {
      throw new TypeError('Renderer requires a canvas element.');
    }

    this.canvas = canvas;
    this.maxPixelRatio = Math.max(1, Number(maxPixelRatio) || 1);

    this.scene = new THREE.Scene();
    this.scene.name = 'NightSkyRoot';

    this.#renderer = new THREE.WebGLRenderer({ canvas, antialias });
    this.#renderer.setClearColor(clearColor, 1);
    this.#renderer.outputColorSpace = THREE.SRGBColorSpace;

    this.#resizeHandler = () => this.resize();
    window.addEventListener('resize', this.#resizeHandler);

    this.resize();
  }

  /** نسبت پیکسل واقعی فعلی (پس از اعمال سقف maxPixelRatio). */
  get pixelRatio() {
    return this.#renderer.getPixelRatio();
  }

  /** هم‌اندازه‌کردن بافر رندر با اندازهٔ نمایشی canvas. */
  resize() {
    const width = this.canvas.clientWidth || window.innerWidth;
    const height = this.canvas.clientHeight || window.innerHeight;

    this.#renderer.setPixelRatio(
      Math.min(window.devicePixelRatio || 1, this.maxPixelRatio),
    );
    this.#renderer.setSize(width, height, false);
  }

  /**
   * رندر صحنه. تا قبل از فاز دوربین، camera تهی است و فقط بافر پاک می‌شود.
   */
  render(camera = null) {
    if (!camera) {
      this.#renderer.clear();
      return;
    }

    this.#renderer.render(this.scene, camera);
  }

  dispose() {
    window.removeEventListener('resize', this.#resizeHandler);
    this.#renderer.dispose();
  }
}
