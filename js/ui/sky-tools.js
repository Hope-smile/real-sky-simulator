const AXIS_LIMITS = Object.freeze({ min: -90, max: 90 });
const ROTATION_LIMITS = Object.freeze({ min: 0, max: 360 });
const PERCENT_LIMITS = Object.freeze({ min: 0, max: 100 });

const angleFormatter = new Intl.NumberFormat('fa-IR', {
  maximumFractionDigits: 1,
  useGrouping: false,
});

const percentFormatter = new Intl.NumberFormat('fa-IR', {
  maximumFractionDigits: 0,
  useGrouping: false,
});

function clamp(value, min, max) {
  const numericValue = Number(value);
  if (!Number.isFinite(numericValue)) return min;
  return Math.min(max, Math.max(min, numericValue));
}

function formatAngle(value) {
  return `${angleFormatter.format(value)}°`;
}

function formatPercent(value) {
  return `${percentFormatter.format(value)}٪`;
}

/**
 * ابزارهای بررسی کره‌های آسمان و کره‌های جوی:
 *
 * کره‌های آسمان (اصلی و داخلی، هم‌گام):
 *   ۱) زاویهٔ محور چرخش آسمان در صفحهٔ yz (از ‎−90‎ تا ‎+90‎)
 *   ۲) «میل آسمان» یا چرخش کره‌ها حول محور خودشان (از ۰ تا ۳۶۰)
 *   ۳) راهنمای خطوط صورت‌های فلکی با کلید P (خطوط روی کرهٔ آسمان داخلی‌اند)
 *   ۴) نمایش فقط کرهٔ آسمان داخلی (ستارگان کرهٔ اصلی و کره‌های جوی پنهان می‌شوند)
 *
 * کره‌های جوی (میانی و داخلی):
 *   ۵) روشنایی روز و شب (۰ تا ۱۰۰) — روی هر دو کره: آلفا = x^توان (میانی ۱، داخلی ۲)
 *   ۶) رطوبت هوا (۰ تا ۱۰۰) — فقط روی کرهٔ میانی: آلفا = 0.6 × x
 *   (x = مقدار اسلایدر ÷ ۱۰۰؛ جدول قدرت‌ها در visibility.js)
 *
 * شبیه‌سازی ماه حذف شده است. در حالت پیش‌فرض (هر دو اسلایدر صفر) هر دو کره
 * کاملاً شفاف‌اند و هیچ ستاره‌ای کم‌نور نمی‌شود. با افزایش روز/شب، ابتدا کرهٔ
 * میانی دید ستارگان کرهٔ آسمان اصلی را کم می‌کند و کرهٔ داخلی شفاف‌تر می‌ماند؛
 * بعد از ۵۰ تفاوت دو کره کم می‌شود و در ۱۰۰ روز/شب همهٔ ستاره‌ها پنهان می‌شوند.
 * رطوبت فقط کرهٔ میانی را تغییر می‌دهد و روی ستارگان اصلی اثر می‌گذارد.
 *
 * این ماژول فقط ورودی کاربر را به رویداد تبدیل می‌کند و وضعیت را نمایش می‌دهد؛
 * وضعیت واقعی در Store نگهداری می‌شود و تغییر آن در main.js انجام می‌گیرد.
 */
export class SkyTools {
  #events;

  #axisInput;
  #axisOutput;
  #rotationInput;
  #rotationOutput;
  #guideRow;
  #guideState;
  #innerOnlyButton;
  #innerOnlyState;

  #dayNightInput;
  #dayNightOutput;
  #humidityInput;
  #humidityOutput;

  #onAxisInput = () => {
    const axisAngleDeg = clamp(
      this.#axisInput.value,
      AXIS_LIMITS.min,
      AXIS_LIMITS.max,
    );
    this.#events.emit('ui:sky-axis-angle', axisAngleDeg);
  };

  #onRotationInput = () => {
    const rotationDeg = clamp(
      this.#rotationInput.value,
      ROTATION_LIMITS.min,
      ROTATION_LIMITS.max,
    );
    this.#events.emit('ui:sky-rotation', rotationDeg);
  };

  #onDayNightInput = () => {
    this.#emitPercent('ui:atmosphere-day-night', this.#dayNightInput);
  };

  #onHumidityInput = () => {
    this.#emitPercent('ui:atmosphere-humidity', this.#humidityInput);
  };

  #onInnerOnlyClick = () => {
    this.#events.emit('ui:sky-inner-only-toggle');
  };

  #onKeyDown = (event) => {
    if (event.repeat) return;
    if (event.ctrlKey || event.metaKey || event.altKey) return;

    // از code استفاده می‌کنیم تا کلید فیزیکی P در چیدمان فارسی هم کار کند.
    const isP = event.code === 'KeyP'
      || (!event.code && event.key.toLowerCase() === 'p');
    if (!isP) return;

    event.preventDefault();
    this.#events.emit('ui:sky-lines-toggle');
  };

  constructor({ root, events }) {
    if (!(root instanceof HTMLElement)) {
      throw new TypeError('SkyTools requires a root element.');
    }

    this.#events = events;
    this.root = root;

    this.root.innerHTML = `
      <section class="sky-tools__section">
        <div class="sky-tools__header">
          <span class="sky-tools__eyebrow">ابزارهای بررسی</span>
          <h2 class="sky-tools__title">کره‌های آسمان</h2>
        </div>

        <label class="sky-control" for="sky-axis-angle">
          <span class="sky-control__head">
            <span class="sky-control__label">زاویهٔ محور چرخش آسمان</span>
            <output class="sky-control__value" id="sky-axis-angle-value" for="sky-axis-angle"></output>
          </span>
          <input
            class="sky-control__range"
            id="sky-axis-angle"
            type="range"
            min="-90"
            max="90"
            step="1"
            value="0"
            dir="ltr"
          >
          <span class="sky-control__scale" aria-hidden="true">
            <span>−۹۰</span><span>۰</span><span>+۹۰</span>
          </span>
        </label>

        <label class="sky-control" for="sky-rotation">
          <span class="sky-control__head">
            <span class="sky-control__label">
              میل آسمان
              <span class="sky-control__hint">چرخش حول محور</span>
            </span>
            <output class="sky-control__value" id="sky-rotation-value" for="sky-rotation"></output>
          </span>
          <input
            class="sky-control__range"
            id="sky-rotation"
            type="range"
            min="0"
            max="360"
            step="1"
            value="0"
            dir="ltr"
          >
          <span class="sky-control__scale" aria-hidden="true">
            <span>۰</span><span>۱۸۰</span><span>۳۶۰</span>
          </span>
        </label>

        <p class="sky-tools__guide" data-guide-row>
          <kbd class="sky-tools__key" dir="ltr">P</kbd>
          <span class="sky-tools__guide-label">راهنمای خطوط صورت‌های فلکی</span>
          <span class="sky-tools__guide-state" data-guide-state aria-live="polite">خاموش</span>
        </p>

        <button
          class="sky-tools__toggle"
          type="button"
          data-inner-only-toggle
          aria-pressed="false"
        >
          <span class="sky-tools__toggle-text">
            <span class="sky-tools__toggle-label">نمایش فقط کرهٔ آسمان داخلی</span>
            <span class="sky-tools__toggle-hint">پنهان‌شدن ستارگان کرهٔ اصلی و کره‌های جوی</span>
          </span>
          <span class="sky-tools__toggle-state" data-inner-only-state aria-live="polite">خاموش</span>
        </button>
      </section>

      <section class="sky-tools__section sky-tools__section--separated" aria-label="ابزارهای رنگ و شفافیت کره‌های جوی">
        <div class="sky-tools__header">
          <span class="sky-tools__eyebrow">رنگ و شفافیت جو</span>
          <h2 class="sky-tools__title">کره‌های جوی</h2>
        </div>

        <label class="sky-control" for="atmosphere-day-night">
          <span class="sky-control__head">
            <span class="sky-control__label">
              روشنایی روز و شب
              <span class="sky-control__hint">شفاف تا رنگ آسمان</span>
            </span>
            <output class="sky-control__value" id="atmosphere-day-night-value" for="atmosphere-day-night"></output>
          </span>
          <input
            class="sky-control__range"
            id="atmosphere-day-night"
            type="range"
            min="0"
            max="100"
            step="1"
            value="0"
            dir="ltr"
          >
          <span class="sky-control__scale" aria-hidden="true">
            <span>۰</span><span>۵۰</span><span>۱۰۰</span>
          </span>
        </label>

        <label class="sky-control" for="atmosphere-humidity">
          <span class="sky-control__head">
            <span class="sky-control__label">
              رطوبت هوا
              <span class="sky-control__hint">شفاف تا رنگ مه</span>
            </span>
            <output class="sky-control__value" id="atmosphere-humidity-value" for="atmosphere-humidity"></output>
          </span>
          <input
            class="sky-control__range"
            id="atmosphere-humidity"
            type="range"
            min="0"
            max="100"
            step="1"
            value="0"
            dir="ltr"
          >
          <span class="sky-control__scale" aria-hidden="true">
            <span>۰</span><span>۵۰</span><span>۱۰۰</span>
          </span>
        </label>
      </section>

      <p class="sky-tools__camera-hint">
        ماوس: کشیدن چپ = چرخش دور کره‌ها • اسکرول = زوم (تا بیرون کره‌ها) • کشیدن راست = جابه‌جایی
      </p>
    `;

    this.#axisInput = this.root.querySelector('#sky-axis-angle');
    this.#axisOutput = this.root.querySelector('#sky-axis-angle-value');
    this.#rotationInput = this.root.querySelector('#sky-rotation');
    this.#rotationOutput = this.root.querySelector('#sky-rotation-value');
    this.#guideRow = this.root.querySelector('[data-guide-row]');
    this.#guideState = this.root.querySelector('[data-guide-state]');
    this.#innerOnlyButton = this.root.querySelector('[data-inner-only-toggle]');
    this.#innerOnlyState = this.root.querySelector('[data-inner-only-state]');

    this.#dayNightInput = this.root.querySelector('#atmosphere-day-night');
    this.#dayNightOutput = this.root.querySelector('#atmosphere-day-night-value');
    this.#humidityInput = this.root.querySelector('#atmosphere-humidity');
    this.#humidityOutput = this.root.querySelector('#atmosphere-humidity-value');

    this.#axisInput.addEventListener('input', this.#onAxisInput);
    this.#rotationInput.addEventListener('input', this.#onRotationInput);
    this.#innerOnlyButton.addEventListener('click', this.#onInnerOnlyClick);
    this.#dayNightInput.addEventListener('input', this.#onDayNightInput);
    this.#humidityInput.addEventListener('input', this.#onHumidityInput);
    window.addEventListener('keydown', this.#onKeyDown);
  }

  /** نمایش وضعیت جاری کرهٔ آسمان روی ابزارها (بدون تغییر دادن وضعیت). */
  setSkyState({
    axisAngleDeg,
    rotationDeg,
    showConstellationLines,
    showInnerOnly = false,
  }) {
    if (this.#axisInput.value !== String(axisAngleDeg)) {
      this.#axisInput.value = String(axisAngleDeg);
    }
    this.#axisOutput.textContent = formatAngle(axisAngleDeg);

    if (this.#rotationInput.value !== String(rotationDeg)) {
      this.#rotationInput.value = String(rotationDeg);
    }
    this.#rotationOutput.textContent = formatAngle(rotationDeg);

    const linesVisible = Boolean(showConstellationLines);
    this.#guideState.textContent = linesVisible ? 'روشن' : 'خاموش';
    this.#guideRow.classList.toggle('sky-tools__guide--active', linesVisible);

    const innerOnly = Boolean(showInnerOnly);
    this.#innerOnlyButton.setAttribute('aria-pressed', String(innerOnly));
    this.#innerOnlyButton.classList.toggle('sky-tools__toggle--active', innerOnly);
    this.#innerOnlyState.textContent = innerOnly ? 'روشن' : 'خاموش';
  }

  /** نمایش وضعیت جاری کرهٔ جوی روی ابزارها (بدون تغییر دادن وضعیت). */
  setAtmosphereState({ dayNight, humidity }) {
    this.#setPercentControl(this.#dayNightInput, this.#dayNightOutput, dayNight);
    this.#setPercentControl(this.#humidityInput, this.#humidityOutput, humidity);
  }

  dispose() {
    this.#axisInput.removeEventListener('input', this.#onAxisInput);
    this.#rotationInput.removeEventListener('input', this.#onRotationInput);
    this.#innerOnlyButton.removeEventListener('click', this.#onInnerOnlyClick);
    this.#dayNightInput.removeEventListener('input', this.#onDayNightInput);
    this.#humidityInput.removeEventListener('input', this.#onHumidityInput);
    window.removeEventListener('keydown', this.#onKeyDown);
  }

  #emitPercent(eventType, input) {
    const value = clamp(input.value, PERCENT_LIMITS.min, PERCENT_LIMITS.max);
    this.#events.emit(eventType, value);
  }

  #setPercentControl(input, output, value) {
    if (input.value !== String(value)) {
      input.value = String(value);
    }
    output.textContent = formatPercent(value);
  }
}
