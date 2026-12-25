/**
 * گذرگاه رویدادها؛ تنها مکانیزم اطلاع‌رسانی بین بخش‌های بازی.
 * رویدادها دادهٔ وضعیت را نگه نمی‌دارند؛ منبع حقیقت همان Store است.
 *
 * قرارداد نام‌گذاری: "<حوزه>:<رخداد>" مثل "sky:object-selected".
 */
export class EventBus {
  #listeners = new Map();

  /**
   * ثبت شنونده برای یک نوع رویداد.
   * @returns {() => void} تابع لغو اشتراک
   */
  on(type, handler) {
    if (typeof type !== 'string' || type.length === 0) {
      throw new TypeError('Event type must be a non-empty string.');
    }
    if (typeof handler !== 'function') {
      throw new TypeError('Event handler must be a function.');
    }

    let handlers = this.#listeners.get(type);
    if (!handlers) {
      handlers = new Set();
      this.#listeners.set(type, handlers);
    }
    handlers.add(handler);

    return () => this.off(type, handler);
  }

  /** ثبت شنونده‌ای که فقط یک بار اجرا می‌شود. */
  once(type, handler) {
    if (typeof handler !== 'function') {
      throw new TypeError('Event handler must be a function.');
    }

    const unsubscribe = this.on(type, (payload) => {
      unsubscribe();
      handler(payload);
    });
    return unsubscribe;
  }

  /** حذف یک شنوندهٔ مشخص. */
  off(type, handler) {
    const handlers = this.#listeners.get(type);
    if (!handlers) return;

    handlers.delete(handler);
    if (handlers.size === 0) {
      this.#listeners.delete(type);
    }
  }

  /**
   * انتشار رویداد. از نسخه‌ای از مجموعهٔ شنونده‌ها استفاده می‌کند تا
   * حذف/افزودن شنونده در حین اجرا باعث پرش نشود.
   */
  emit(type, payload) {
    const handlers = this.#listeners.get(type);
    if (!handlers || handlers.size === 0) return;

    for (const handler of [...handlers]) {
      handler(payload);
    }
  }

  /** پاک‌کردن همهٔ شنونده‌ها؛ در زمان خاموش‌شدن برنامه. */
  clear() {
    this.#listeners.clear();
  }
}
