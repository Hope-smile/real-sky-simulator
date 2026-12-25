/**
 * حلقهٔ اصلی بازی بر پایهٔ requestAnimationFrame.
 * در هر فریم ابتدا onUpdate و سپس onRender اجرا می‌شود.
 * delta بر حسب ثانیه است و برای جلوگیری از پرش زمانی محدود می‌شود.
 */
export class GameLoop {
  #onUpdate;
  #onRender;
  #maxDeltaSeconds;

  #running = false;
  #rafId = null;
  #lastTime = null;
  #elapsed = 0;

  constructor({
    onUpdate = () => {},
    onRender = () => {},
    maxDeltaSeconds = 0.1,
  } = {}) {
    if (typeof onUpdate !== 'function') {
      throw new TypeError('onUpdate must be a function.');
    }
    if (typeof onRender !== 'function') {
      throw new TypeError('onRender must be a function.');
    }
    if (!Number.isFinite(maxDeltaSeconds) || maxDeltaSeconds <= 0) {
      throw new RangeError('maxDeltaSeconds must be a positive number.');
    }

    this.#onUpdate = onUpdate;
    this.#onRender = onRender;
    this.#maxDeltaSeconds = maxDeltaSeconds;
  }

  get isRunning() {
    return this.#running;
  }

  /** زمان شبیه‌سازی‌شدهٔ سپری‌شده از اولین فریم (ثانیه). */
  get elapsed() {
    return this.#elapsed;
  }

  start() {
    if (this.#running) return;

    this.#running = true;
    this.#lastTime = null;
    this.#rafId = requestAnimationFrame(this.#frame);
  }

  stop() {
    if (!this.#running) return;

    this.#running = false;
    if (this.#rafId !== null) {
      cancelAnimationFrame(this.#rafId);
    }
    this.#rafId = null;
    this.#lastTime = null;
  }

  #frame = (timestamp) => {
    if (!this.#running) return;

    if (this.#lastTime === null) {
      this.#lastTime = timestamp;
    }

    const rawDelta = (timestamp - this.#lastTime) / 1000;
    const deltaSeconds = Math.min(Math.max(rawDelta, 0), this.#maxDeltaSeconds);
    this.#lastTime = timestamp;
    this.#elapsed += deltaSeconds;

    // فریم بعدی را از قبل رزرو می‌کنیم تا اگر stop() داخل callback صدا زده شد،
    // همان فریم لغو شود و فریم اضافه‌ای اجرا نشود.
    this.#rafId = requestAnimationFrame(this.#frame);

    this.#onUpdate(deltaSeconds, this.#elapsed);
    if (!this.#running) return;

    this.#onRender(this.#elapsed);
  };
}
