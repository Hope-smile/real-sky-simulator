import * as THREE from 'three';

// سرعت چرخش: یک کشیدن کامل به اندازهٔ ارتفاع صفحه = یک دور کامل (۲π رادیان).
const ROTATE_RADIANS_PER_HEIGHT = 2 * Math.PI;
// سرعت زوم: هر ۱۰۰ واحد deltaY تقریباً ۲۲٪ تغییر فاصله (exp(0.2)).
const ZOOM_SPEED = 0.002;
const MIN_POLAR = 0.05;
const MAX_POLAR = Math.PI - 0.05;

const DEFAULT_MIN_DISTANCE = 1;
const DEFAULT_MAX_DISTANCE = 50000;
const DEFAULT_INITIAL_DISTANCE = 1;

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

/**
 * دوربین مداری با کنترل ماوس برای تماشای کره‌های آسمان از داخل یا بیرون.
 *
 *   - کشیدن با دکمهٔ چپ ماوس: چرخش دور هدف (مرکز صحنه)
 *   - اسکرول (چرخ ماوس): زوم؛ با دور شدن از مرکز می‌توان کل کره‌ها را از بیرون دید
 *   - کشیدن با دکمهٔ راست یا میانی (یا Shift + دکمهٔ چپ): جابه‌جایی هدف
 *
 * حالت اولیه دقیقاً مثل دوربین ثابت قبلی است: فاصلهٔ ۱ از مرکز روی محور +Z
 * و نگاه به سمت −Z، با میدان دید ۷۰ درجه. چون شعاع کره‌ها ۹٬۷۰۰ تا ۱۰٬۰۰۰
 * است، فاصلهٔ ۱ عملاً همان نمای مرکز کره را می‌دهد و با اسکرول به عقب،
 * دوربین از کره‌ها بیرون می‌رود و مدل کامل دیده می‌شود.
 *
 * این کلاس فقط دوربین Three.js را مدیریت می‌کند و به Store، EventBus یا
 * سیستم‌های دنیا وابسته نیست.
 */
export class OrbitCamera {
  #camera;
  #canvas;
  #target = new THREE.Vector3(0, 0, 0);
  #offset = new THREE.Vector3();
  #azimuth = 0;
  #polar = Math.PI / 2;
  #distance;
  #minDistance;
  #maxDistance;
  #mode = null;
  #pointerId = null;
  #lastX = 0;
  #lastY = 0;
  #right = new THREE.Vector3();
  #up = new THREE.Vector3();
  #resizeHandler;

  constructor({
    canvas,
    fovDeg = 70,
    near = 1,
    far = 120000,
    minDistance = DEFAULT_MIN_DISTANCE,
    maxDistance = DEFAULT_MAX_DISTANCE,
    initialDistance = DEFAULT_INITIAL_DISTANCE,
  } = {}) {
    if (!(canvas instanceof HTMLCanvasElement)) {
      throw new TypeError('OrbitCamera requires a canvas element.');
    }

    this.#canvas = canvas;
    this.#minDistance = Math.max(0.01, Number(minDistance) || DEFAULT_MIN_DISTANCE);
    this.#maxDistance = Math.max(
      this.#minDistance,
      Number(maxDistance) || DEFAULT_MAX_DISTANCE,
    );
    this.#distance = clamp(
      Number(initialDistance) || DEFAULT_INITIAL_DISTANCE,
      this.#minDistance,
      this.#maxDistance,
    );

    this.#camera = new THREE.PerspectiveCamera(fovDeg, 1, near, far);
    this.#camera.name = 'OrbitSkyCamera';

    canvas.addEventListener('pointerdown', this.#onPointerDown);
    canvas.addEventListener('pointermove', this.#onPointerMove);
    canvas.addEventListener('pointerup', this.#onPointerUp);
    canvas.addEventListener('pointercancel', this.#onPointerUp);
    // اگر مرورگر قفل نشانگر را بدون pointerup رها کند (مثلاً تغییر تب)،
    // حالت کشیدن نماند تا حرکت بعدی ماوس دوباره کار کند.
    canvas.addEventListener('lostpointercapture', this.#onLostPointerCapture);
    canvas.addEventListener('wheel', this.#onWheel, { passive: false });
    canvas.addEventListener('contextmenu', this.#onContextMenu);

    this.#resizeHandler = () => this.updateAspect();
    window.addEventListener('resize', this.#resizeHandler);

    this.updateAspect();
    this.#apply();
  }

  get camera() {
    return this.#camera;
  }

  /** فاصلهٔ فعلی دوربین از هدف (مرکز چرخش). */
  get distance() {
    return this.#distance;
  }

  get azimuth() {
    return this.#azimuth;
  }

  get polar() {
    return this.#polar;
  }

  get target() {
    return this.#target;
  }

  updateAspect() {
    const width = this.#canvas.clientWidth || window.innerWidth;
    const height = this.#canvas.clientHeight || window.innerHeight;
    this.#camera.aspect = width / Math.max(1, height);
    this.#camera.updateProjectionMatrix();
  }

  #apply() {
    const sinPolar = Math.sin(this.#polar);
    this.#offset.set(
      this.#distance * sinPolar * Math.sin(this.#azimuth),
      this.#distance * Math.cos(this.#polar),
      this.#distance * sinPolar * Math.cos(this.#azimuth),
    );
    this.#camera.position.copy(this.#target).add(this.#offset);
    this.#camera.up.set(0, 1, 0);
    this.#camera.lookAt(this.#target);
    this.#camera.updateMatrixWorld();
  }

  #onPointerDown = (event) => {
    if (this.#pointerId !== null) return;
    if (event.pointerType === 'mouse' && event.button > 2) return;

    const wantsPan = event.button === 1
      || event.button === 2
      || (event.button === 0 && event.shiftKey);

    this.#mode = wantsPan ? 'pan' : 'rotate';
    this.#pointerId = event.pointerId;
    this.#lastX = event.clientX;
    this.#lastY = event.clientY;

    try {
      this.#canvas.setPointerCapture(event.pointerId);
    } catch {
      // بعضی مرورگرها برای pointer غیرفعال setPointerCapture را رد می‌کنند.
    }
    this.#canvas.classList.add('is-dragging');
    event.preventDefault();
  };

  #onPointerMove = (event) => {
    if (this.#pointerId !== event.pointerId) return;

    const dx = event.clientX - this.#lastX;
    const dy = event.clientY - this.#lastY;
    this.#lastX = event.clientX;
    this.#lastY = event.clientY;

    if (this.#mode === 'rotate') {
      const height = this.#canvas.clientHeight || window.innerHeight;
      const radiansPerPixel = ROTATE_RADIANS_PER_HEIGHT / Math.max(1, height);
      this.#azimuth -= dx * radiansPerPixel;
      this.#polar = clamp(
        this.#polar - dy * radiansPerPixel,
        MIN_POLAR,
        MAX_POLAR,
      );
    } else if (this.#mode === 'pan') {
      this.#pan(dx, dy);
    }

    this.#apply();
  };

  #onPointerUp = (event) => {
    if (this.#pointerId !== event.pointerId) return;

    try {
      this.#canvas.releasePointerCapture(event.pointerId);
    } catch {
      // اگر قبلاً آزاد شده باشد کاری لازم نیست.
    }
    this.#endDrag();
  };

  #onLostPointerCapture = (event) => {
    if (this.#pointerId !== event.pointerId) return;
    this.#endDrag();
  };

  #endDrag() {
    this.#pointerId = null;
    this.#mode = null;
    this.#canvas.classList.remove('is-dragging');
  }

  #onWheel = (event) => {
    event.preventDefault();

    // deltaMode = 1 یعنی واحد اسکرول «خط» است (بعضی مرورگرها/ماوس‌ها).
    const deltaY = event.deltaMode === 1 ? event.deltaY * 16 : event.deltaY;
    const factor = Math.exp(deltaY * ZOOM_SPEED);
    this.#distance = clamp(
      this.#distance * factor,
      this.#minDistance,
      this.#maxDistance,
    );
    this.#apply();
  };

  #onContextMenu = (event) => {
    // تا کشیدن با دکمهٔ راست برای جابه‌جایی، منوی مرورگر را باز نکند.
    event.preventDefault();
  };

  #pan(dx, dy) {
    const height = this.#canvas.clientHeight || window.innerHeight;
    const fovRadians = THREE.MathUtils.degToRad(this.#camera.fov);
    const worldPerPixel = (
      2 * this.#distance * Math.tan(fovRadians / 2)
    ) / Math.max(1, height);

    this.#camera.updateMatrix();
    this.#right.setFromMatrixColumn(this.#camera.matrix, 0);
    this.#up.setFromMatrixColumn(this.#camera.matrix, 1);

    this.#target.addScaledVector(this.#right, -dx * worldPerPixel);
    this.#target.addScaledVector(this.#up, dy * worldPerPixel);
  }

  dispose() {
    this.#canvas.removeEventListener('pointerdown', this.#onPointerDown);
    this.#canvas.removeEventListener('pointermove', this.#onPointerMove);
    this.#canvas.removeEventListener('pointerup', this.#onPointerUp);
    this.#canvas.removeEventListener('pointercancel', this.#onPointerUp);
    this.#canvas.removeEventListener('lostpointercapture', this.#onLostPointerCapture);
    this.#canvas.removeEventListener('wheel', this.#onWheel);
    this.#canvas.removeEventListener('contextmenu', this.#onContextMenu);
    window.removeEventListener('resize', this.#resizeHandler);
    this.#canvas.classList.remove('is-dragging');
  }
}
