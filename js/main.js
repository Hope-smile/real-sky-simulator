import { CONFIG } from './core/config.js';
import { EventBus } from './core/event-bus.js';
import { Store } from './core/store.js';
import { GameLoop } from './core/game-loop.js';
import { Renderer } from './engine/renderer.js';
import { OrbitCamera } from './engine/orbit-camera.js';
import { SkySystem } from './world/sky/sky-system.js';
import { AtmosphereSystem } from './world/atmosphere/atmosphere-system.js';
import {
  computeAtmosphereOptics,
  computeStarTransmittance,
} from './domain/atmosphere/visibility.js';
import { SkyTools } from './ui/sky-tools.js';

function showFatalError() {
  const errorElement = document.getElementById('fatal-error');
  document.documentElement.dataset.ready = 'error';

  const appElement = document.getElementById('app');
  if (appElement) {
    appElement.setAttribute('aria-busy', 'false');
  }

  if (errorElement) {
    errorElement.textContent =
      'اجرای بازی ممکن نشد. لطفاً مرورگر خود را به‌روزرسانی کنید یا از پشتیبانی WebGL مطمئن شوید.';
    errorElement.hidden = false;
  }
}

/**
 * ریشهٔ ترکیب (composition root).
 * فقط زیرساخت‌ها و بخش‌ها را می‌سازد و به هم وصل می‌کند؛ منطق اندازه‌گیری،
 * رندر و وضعیت در ماژول‌های خودشان می‌ماند.
 */
function boot() {
  const canvas = document.getElementById('viewport');
  if (!(canvas instanceof HTMLCanvasElement)) {
    throw new Error('Viewport canvas element was not found.');
  }

  const toolsRoot = document.getElementById('sky-tools');
  if (!(toolsRoot instanceof HTMLElement)) {
    throw new Error('Sky tools root element was not found.');
  }

  const events = new EventBus();

  const store = new Store({
    app: { status: 'booting' },
    sky: {
      axisAngleDeg: 0,
      rotationDeg: 0,
      showConstellationLines: false,
      showInnerOnly: false,
    },
    atmosphere: {
      dayNight: 0,
      humidity: 0,
    },
  });

  const renderer = new Renderer({
    canvas,
    ...CONFIG.render,
  });

  const camera = new OrbitCamera({
    canvas,
    ...CONFIG.camera,
  });

  const sky = new SkySystem({
    scene: renderer.scene,
    radius: CONFIG.sky.radius,
    innerRadiusRatio: CONFIG.sky.innerRadiusRatio,
    pixelRatio: renderer.pixelRatio,
  });

  const atmosphere = new AtmosphereSystem({
    scene: renderer.scene,
    skyRadius: CONFIG.sky.radius,
    middleRadiusRatio: CONFIG.atmosphere.middleRadiusRatio,
    innerRadiusRatio: CONFIG.atmosphere.innerRadiusRatio,
    // رنگ تیرهٔ خود آسمان شب؛ پایهٔ رنگ لایهٔ رطوبت هر دو کرهٔ جوی.
    backgroundColor: CONFIG.render.clearColor,
  });

  const tools = new SkyTools({
    root: toolsRoot,
    events,
  });

  /** اعمال وضعیت کرهٔ آسمان روی صحنه و ابزارها؛ Store منبع حقیقت است. */
  function applySkyState(skyState) {
    sky.setOrientation({
      axisAngleDeg: skyState.axisAngleDeg,
      rotationDeg: skyState.rotationDeg,
    });
    sky.setConstellationLinesVisible(skyState.showConstellationLines);
    // در حالت «فقط کرهٔ آسمان داخلی» ستارگان کرهٔ اصلی و هر دو کرهٔ جوی پنهان می‌شوند.
    sky.setInnerOnly(skyState.showInnerOnly);
    atmosphere.setVisible(!skyState.showInnerOnly);
    applyAtmosphereEffect(store.getState().atmosphere, skyState);
    tools.setSkyState(skyState);
  }

  /**
   * اعمال وضعیت کره‌های جوی:
   *   - رنگ و شفافیت لایه‌های هر دو کرهٔ جوی → atmosphere.setOptics
   *   - ضریب عبور نور ستارگان دو کرهٔ آسمان → sky.setStarTransmittance
   *
   * در حالت «فقط کرهٔ آسمان داخلی» کره‌های جوی پنهان‌اند، پس ستارگان آن حالت
   * کم‌نور نمی‌شوند.
   */
  function applyAtmosphereEffect(
    atmosphereState = store.getState().atmosphere,
    skyState = store.getState().sky,
  ) {
    const optics = computeAtmosphereOptics(atmosphereState);
    atmosphere.setOptics(optics);
    sky.setStarTransmittance(
      skyState.showInnerOnly
        ? { outer: 1, inner: 1 }
        : computeStarTransmittance(optics),
    );
  }

  /** اعمال وضعیت کره‌های جوی روی صحنه و ابزارها. */
  function applyAtmosphereState(atmosphereState) {
    applyAtmosphereEffect(atmosphereState, store.getState().sky);
    tools.setAtmosphereState(atmosphereState);
  }

  function updateSky(patch) {
    store.update({
      sky: { ...store.getState().sky, ...patch },
    });
  }

  function updateAtmosphere(patch) {
    store.update({
      atmosphere: { ...store.getState().atmosphere, ...patch },
    });
  }

  // ورودی ابزارهای کرهٔ آسمان → تغییر وضعیت در Store → اعمال خودکار روی صحنه.
  events.on('ui:sky-axis-angle', (axisAngleDeg) => {
    if (axisAngleDeg === store.getState().sky.axisAngleDeg) return;
    updateSky({ axisAngleDeg });
  });

  events.on('ui:sky-rotation', (rotationDeg) => {
    if (rotationDeg === store.getState().sky.rotationDeg) return;
    updateSky({ rotationDeg });
  });

  events.on('ui:sky-lines-toggle', () => {
    updateSky({
      showConstellationLines: !store.getState().sky.showConstellationLines,
    });
  });

  events.on('ui:sky-inner-only-toggle', () => {
    updateSky({
      showInnerOnly: !store.getState().sky.showInnerOnly,
    });
  });

  // ورودی ابزارهای کرهٔ جوی → تغییر وضعیت در Store → اعمال خودکار روی شفافیت کره‌های جوی.
  events.on('ui:atmosphere-day-night', (dayNight) => {
    if (dayNight === store.getState().atmosphere.dayNight) return;
    updateAtmosphere({ dayNight });
  });

  events.on('ui:atmosphere-humidity', (humidity) => {
    if (humidity === store.getState().atmosphere.humidity) return;
    updateAtmosphere({ humidity });
  });

  store.subscribe((state, previousState) => {
    if (state.sky !== previousState?.sky) {
      applySkyState(state.sky);
    }
    if (state.atmosphere !== previousState?.atmosphere) {
      applyAtmosphereState(state.atmosphere);
    }
  });

  applySkyState(store.getState().sky);
  applyAtmosphereState(store.getState().atmosphere);

  const loop = new GameLoop({
    maxDeltaSeconds: CONFIG.loop.maxDeltaSeconds,
    onUpdate() {
      // سیستم‌های متحرک در فازهای بعدی اینجا به‌روزرسانی می‌شوند.
    },
    onRender() {
      // کره‌های جوی بسته به اینکه دوربین داخل یا بیرون هرکدام باشد، از سطح
      // داخلی یا سطح نزدیک رسم می‌شوند تا از بیرون هم درست دیده شوند.
      atmosphere.setViewpoint(camera.camera.position);
      renderer.render(camera.camera);
    },
  });

  window.addEventListener('resize', () => {
    sky.setPixelRatio(renderer.pixelRatio);
  });

  store.update({
    app: { status: 'ready' },
  });

  document.getElementById('app')?.setAttribute('aria-busy', 'false');
  document.documentElement.dataset.ready = 'true';

  loop.start();
  events.emit('app:ready', { version: CONFIG.version });

  if (CONFIG.debug) {
    console.info(`[${CONFIG.gameId}] ready (v${CONFIG.version})`);
  }
}

try {
  boot();
} catch (error) {
  console.error('[night-sky] boot failed:', error);
  showFatalError();
}
