# شبیه‌ساز آسمان واقعی برای ساخت بازی‌های نجومی

**Realistic Sky Simulator for Building Astronomy Games**

🌐 [فارسی](#فارسی) · [English](#english)

![نمای شبانهٔ آسمان با ستارگان واقعی و ابزارهای کنترل](docs/screenshots/night-sky.jpg)

---

## فارسی

**«شب‌شناس»** یک شبیه‌ساز سه‌بعدی آسمان شب است که با HTML، CSS و JavaScript ماژولار و کتابخانهٔ Three.js ساخته شده و برای استفاده به‌عنوان پایهٔ بازی‌های نجومی یا پروژه‌های آموزشی آسمان شب منتشر شده است. آسمان این پروژه واقعی است: ستارگان با بعد و میل واقعی (J2000) روی کرهٔ آسمان قرار می‌گیرند، خطوط ۸۸ صورت‌فلکی رسمی IAU رسم می‌شوند و دو کرهٔ جوی روشنایی روز و شب و رطوبت هوا را شبیه‌سازی می‌کنند.

### امکانات

- **۵٬۰۴۴ ستارهٔ واقعی** تا قدر ظاهری ۶ با موقعیت محاسبه‌شده از بعد و میل (J2000)، رنگ برگرفته از شاخص رنگ B−V و اندازه/روشنایی متناسب با قدر ظاهری.
- **دو کرهٔ آسمان هم‌گام:** کرهٔ اصلی (شعاع ۱۰٬۰۰۰) با ۴٬۲۸۸ ستارهٔ کاتالوگ و کرهٔ داخلی (شعاع ۹٬۸۰۰) با ۷۵۶ ستارهٔ اصلی صورت‌های فلکی که ۶ برابر پایه روشن‌تر و با هالهٔ جمع‌تر نمایش داده می‌شوند. هر دو کره همیشه دقیقاً یک دوران مشترک می‌گیرند.
- **راهنمای خطوط ۸۸ صورت‌فلکی رسمی IAU** روی کرهٔ آسمان داخلی، با کلید `P` روشن/خاموش می‌شود.
- **کنترل محور و میل آسمان:** اسلایدر زاویهٔ محور چرخش (‎−۹۰°‎ تا ‎+۹۰°‎) و اسلایدر میل آسمان (۰ تا ۳۶۰ درجه).
- **شبیه‌سازی روز و شب:** اسلایدر ۰ تا ۱۰۰ با رنگ آبی آسمانی؛ با افزایش مقدار، ابتدا کرهٔ جوی میانی دید ستارگان کرهٔ آسمان اصلی را کم می‌کند و کرهٔ جوی داخلی شفاف‌تر می‌ماند. در ۱۰۰ همهٔ ستارگان و خطوط صورت‌فلکی پنهان می‌شوند و آسمان کامل آبی می‌شود.
- **شبیه‌سازی رطوبت هوا:** اسلایدر ۰ تا ۱۰۰ با رنگ تیرهٔ خود آسمان شب؛ رطوبت فقط روی کرهٔ جوی میانی اثر می‌گذارد، دید ستارگان کرهٔ آسمان اصلی را کم می‌کند (در ۱۰۰ به ۴۰٪ می‌رساند) و روز/شب را به سمت رنگ شب تیره می‌کند؛ ستارگان صورت‌های فلکی روی کرهٔ داخلی دست‌نخورده می‌مانند.
- **پیش‌فرض کاملاً شفاف:** با هر دو اسلایدر روی ۰، هر دو کرهٔ جوی نامرئی‌اند و آسمان شب خالص با ۵٬۰۴۴ ستاره دیده می‌شود.
- **دوربین مداری با ماوس:** چرخش آزاد دور کره‌ها، زوم از مرکز تا بیرون کره‌ها (تا فاصلهٔ ۵۰٬۰۰۰) و جابه‌جایی هدف؛ کره‌های جوی از داخل و بیرون درست دیده می‌شوند.
- **بدون مرحلهٔ build و بدون وابستگی npm:** Three.js r160 به‌صورت محلی در `vendor/three` قرار دارد و پروژه فقط با ES Modules بومی مرورگر اجرا می‌شود.
- **معماری ماژولار:** منطق محاسباتی خالص (`js/domain`) از نمایش سه‌بعدی (`js/world`)، رابط کاربری (`js/ui`) و هستهٔ برنامه (`js/core`) جدا است و برای افزودن زمین، بازیکن، NPC، مراحل و بک‌اند Django آماده است.

| روز و شب (۵۵٪) | رطوبت ۱۰۰٪ | راهنمای صورت‌های فلکی (`P`) |
|---|---|---|
| ![روز و شب](docs/screenshots/day-night.jpg) | ![رطوبت](docs/screenshots/humidity.jpg) | ![صورت‌های فلکی](docs/screenshots/constellations.jpg) |

### اجرا

ماژول‌های ES با باز کردن مستقیم `index.html` (پروتکل `file://`) کار نمی‌کنند؛ پروژه را با یک سرور محلی اجرا کنید:

```powershell
cd night-sky-game
python -m http.server 8000
```

سپس در مرورگر باز کنید: <http://localhost:8000>

### کنترل‌ها

| ورودی | کار |
|---|---|
| کشیدن با دکمهٔ چپ ماوس | چرخش دور کره‌ها |
| اسکرول | زوم (از مرکز تا بیرون کره‌ها) |
| کشیدن با دکمهٔ راست یا میانی (یا Shift + چپ) | جابه‌جایی هدف |
| کلید `P` | روشن/خاموش کردن راهنمای خطوط صورت‌های فلکی |
| اسلایدرهای پنل | محور و میل آسمان، روشنایی روز و شب، رطوبت هوا |
| دکمهٔ «نمایش فقط کرهٔ آسمان داخلی» | پنهان‌کردن ستارگان کرهٔ اصلی و کره‌های جوی |

### ساختار پروژه

```text
night-sky-game/
├─ index.html
├─ css/                    ← استایل‌های پایه و پنل ابزارها
├─ vendor/three/           ← Three.js r160 محلی + مجوز MIT
├─ docs/                   ← تصاویر و یادداشت‌های فنی مفصل (فارسی): DEVELOPMENT.fa.md
└─ js/
   ├─ main.js              ← ریشهٔ ترکیب؛ فقط ساخت و سیم‌کشی
   ├─ core/                ← config، EventBus، Store، حلقهٔ بازی
   ├─ engine/              ← رندرر WebGL و دوربین مداری با ماوس
   ├─ domain/              ← منطق خالص: مختصات نجومی و محاسبات جو
   ├─ data/                ← کاتالوگ ۵٬۰۴۴ ستاره و خطوط ۸۸ صورت‌فلکی
   ├─ world/               ← کره‌های آسمان و ستارگان + کره‌های جوی
   └─ ui/                  ← پنل ابزارها (sky-tools.js)
```

یادداشت‌های فنی مفصل (فرمول‌های رنگ و شفافیت، جدول‌ها، جزئیات پیاده‌سازی و نقشهٔ فازها) در [docs/DEVELOPMENT.fa.md](docs/DEVELOPMENT.fa.md) آمده است.

### وضعیت و نقشهٔ راه

فاز آسمان و کره‌های جوی کامل شده است. مراحل بعدی: زمین و افق، حرکت دوربین و بازیکن، راهنمای رصدخانه (NPC) و دیالوگ، مراحل بازی و در نهایت اتصال به بک‌اند Django.

### داده‌ها و مجوزها

- **Three.js r160** — مجوز MIT؛ متن مجوز در `vendor/three/LICENSE`.
- **داده‌های ستارگان و صورت‌های فلکی** — از [d3-celestial](https://github.com/ofrohn/d3-celestial) (Olaf Frohn) بر پایهٔ کاتالوگ XHIP (Anderson & Francis, 2012) و داده‌های IAU؛ مجوز BSD-3-Clause در `js/data/LICENSE-d3-celestial.txt`.
- کد این پروژه هنوز مجوز اختصاصی ندارد؛ برای استفادهٔ مجدد از کد، ابتدا مجوز مناسب (مثلاً MIT) را به مخزن اضافه کنید.

---

## English

**Shab-Shenas (Night Identifier)** is a 3D night-sky simulator built with plain HTML, CSS, modular JavaScript and Three.js, published as a foundation for astronomy games and sky-observation projects. The sky is real: stars are placed from their true right ascension and declination (J2000), the lines of all 88 official IAU constellations are drawn, and two concentric atmosphere spheres simulate daylight and humidity.

### Features

- **5,044 real stars** down to apparent magnitude 6, positioned from RA/Dec (J2000), coloured from the B−V index and sized/brightened by apparent magnitude.
- **Two synchronised sky spheres:** the main sphere (radius 10,000) holds 4,288 catalogue stars, and the inner sphere (radius 9,800) holds the 756 principal constellation stars rendered 6× brighter with a tighter halo. Both spheres always receive the exact same rotation.
- **Constellation guide lines** for all 88 official IAU constellations, placed on the inner sky sphere and toggled with the `P` key.
- **Sky axis and rotation controls:** axis angle slider (−90° to +90°) and sidereal rotation slider (0 to 360 degrees).
- **Day/night simulation:** a 0–100 slider with a sky-blue tint. In the first half of the range the middle atmosphere dims the main-sphere stars much faster while the inner atmosphere stays clearer; at 100 every star and constellation line is hidden behind a solid blue sky.
- **Humidity simulation:** a 0–100 slider tinted with the dark colour of the night sky itself. It only affects the middle atmosphere: it dims the main-sphere stars (down to 40% at 100) and pulls a daytime sky toward night colour, while the constellation stars on the inner sphere remain untouched.
- **Fully transparent by default:** with both sliders at 0 the atmosphere spheres are invisible and the pure night sky with all 5,044 stars is shown.
- **Mouse orbit camera:** free rotation around the spheres, zoom from the centre to outside the spheres (up to 50,000 units) and pan. Atmosphere spheres render correctly from both inside and outside.
- **No build step, no npm dependencies:** Three.js r160 is vendored locally in `vendor/three`, and the app runs on native browser ES modules.
- **Modular architecture:** pure math lives in `js/domain`, separated from rendering (`js/world`), UI (`js/ui`) and core services (`js/core`), ready for ground, player, NPCs, missions and a Django backend.

| Day/night (55%) | Humidity 100% | Constellation guide (`P`) |
|---|---|---|
| ![Day and night](docs/screenshots/day-night.jpg) | ![Humidity](docs/screenshots/humidity.jpg) | ![Constellations](docs/screenshots/constellations.jpg) |

### Run locally

ES modules do not work when `index.html` is opened directly via `file://`; serve the folder over a local HTTP server:

```powershell
cd night-sky-game
python -m http.server 8000
```

Then open <http://localhost:8000> in your browser.

### Controls

| Input | Action |
|---|---|
| Left-drag | Orbit around the spheres |
| Mouse wheel | Zoom (from the centre to outside the spheres) |
| Right/middle-drag (or Shift + left-drag) | Pan the target |
| `P` key | Toggle constellation guide lines |
| Panel sliders | Sky axis and rotation, day/night brightness, humidity |
| «نمایش فقط کرهٔ آسمان داخلی» button (show inner sky sphere only) | Hide the main-sphere stars and both atmosphere spheres |

### Project structure

```text
night-sky-game/
├─ index.html
├─ css/                    ← base styles and tool panel
├─ vendor/three/           ← local Three.js r160 + MIT license
├─ docs/                   ← screenshots and detailed technical notes (Persian): DEVELOPMENT.fa.md
└─ js/
   ├─ main.js              ← composition root; wiring only
   ├─ core/                ← config, EventBus, Store, game loop
   ├─ engine/              ← WebGL renderer and mouse orbit camera
   ├─ domain/              ← pure logic: astronomy coordinates and atmosphere math
   ├─ data/                ← 5,044-star catalogue and 88-constellation lines
   ├─ world/               ← sky spheres and stars + atmosphere spheres
   └─ ui/                  ← tool panel (sky-tools.js)
```

Detailed technical notes (colour/opacity formulas, tables, implementation details and the development roadmap) are in [docs/DEVELOPMENT.fa.md](docs/DEVELOPMENT.fa.md) (Persian).

### Status and roadmap

The sky and atmosphere phases are complete. Next: ground and horizon, camera and player movement, an observatory guide NPC with dialogue, game missions, and finally a Django backend.

### Data and licenses

- **Three.js r160** — MIT license; see `vendor/three/LICENSE`.
- **Star and constellation data** — from [d3-celestial](https://github.com/ofrohn/d3-celestial) by Olaf Frohn, based on the XHIP catalogue (Anderson & Francis, 2012) and IAU data; BSD-3-Clause license in `js/data/LICENSE-d3-celestial.txt`.
- The project code itself does not have a dedicated license yet; before reusing the code, add a suitable license (e.g. MIT) to the repository.
