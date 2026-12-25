import * as THREE from 'three';

/**
 * دوربین ثابتِ نمایشی برای دیدن کرهٔ آسمان از مرکز آن.
 * هیچ کنترل یا حرکتی ندارد؛ در فاز حرکت دوربین با CameraRig جایگزین می‌شود.
 * جهت نگاه: افق -Z (استوای سماوی) و بالا: +Y.
 */
export class FixedCamera {
  #camera;
  #canvas;
  #resizeHandler;

  constructor({
    canvas,
    fovDeg = 70,
    near = 1,
    far = 30000,
  } = {}) {
    if (!(canvas instanceof HTMLCanvasElement)) {
      throw new TypeError('FixedCamera requires a canvas element.');
    }

    this.#canvas = canvas;
    this.#camera = new THREE.PerspectiveCamera(fovDeg, 1, near, far);
    this.#camera.name = 'FixedSkyCamera';
    this.#camera.position.set(0, 0, 0);
    this.#camera.lookAt(0, 0, -1);

    this.#resizeHandler = () => this.updateAspect();
    window.addEventListener('resize', this.#resizeHandler);
    this.updateAspect();
  }

  get camera() {
    return this.#camera;
  }

  updateAspect() {
    const width = this.#canvas.clientWidth || window.innerWidth;
    const height = this.#canvas.clientHeight || window.innerHeight;
    this.#camera.aspect = width / Math.max(1, height);
    this.#camera.updateProjectionMatrix();
  }

  dispose() {
    window.removeEventListener('resize', this.#resizeHandler);
  }
}
