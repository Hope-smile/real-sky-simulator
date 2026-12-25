function assertPlainObject(value, name) {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) {
    throw new TypeError(`${name} must be a plain object.`);
  }
}

/**
 * منبع حقیقت وضعیت بازی.
 * وضعیت را تغییر ندهید؛ همیشه از setState یا update استفاده کنید.
 * به‌روزرسانی‌ها سطحی (shallow) هستند و هر بخش، برش وضعیت خودش را می‌سازد.
 */
export class Store {
  #state;
  #listeners = new Set();

  constructor(initialState = {}) {
    assertPlainObject(initialState, 'Initial state');
    this.#state = initialState;
  }

  /** دسترسی فقط‌خواندنی به وضعیت فعلی. */
  getState() {
    return this.#state;
  }

  /**
   * جایگزینی وضعیت با یک شیء جدید یا تابع سازندهٔ وضعیت بعدی.
   * اگر همان شیء قبلی برگردد، اطلاع‌رسانی انجام نمی‌شود.
   */
  setState(nextState) {
    const resolved = typeof nextState === 'function'
      ? nextState(this.#state)
      : nextState;

    assertPlainObject(resolved, 'Next state');
    if (Object.is(resolved, this.#state)) return this.#state;

    const previousState = this.#state;
    this.#state = resolved;

    for (const listener of [...this.#listeners]) {
      listener(this.#state, previousState);
    }

    return this.#state;
  }

  /** ادغام سطحی چند فیلد در بالاترین سطح وضعیت. */
  update(patch) {
    assertPlainObject(patch, 'State patch');
    return this.setState({ ...this.#state, ...patch });
  }

  /**
   * اشتراک در تغییرات وضعیت.
   * @returns {() => void} تابع لغو اشتراک
   */
  subscribe(listener, { immediate = false } = {}) {
    if (typeof listener !== 'function') {
      throw new TypeError('Store listener must be a function.');
    }

    this.#listeners.add(listener);
    if (immediate) {
      listener(this.#state, undefined);
    }

    return () => {
      this.#listeners.delete(listener);
    };
  }
}
