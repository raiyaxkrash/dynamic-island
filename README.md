<div align="center">

<img src="assets/banner.png" alt="Dynamic Island для Windows" width="100%">

<br>

<h1>Dynamic Island для Windows</h1>
<p><b>Аппаратный HUD и 4-вкладочный Split-Deck для Windows 10 / 11 на Rust + Tauri 2</b><br>Медиа, 10-LED телеметрия, тактильные фейдеры звука и яркости, объединённый «Карман» с ZIP и передачей на телефон по Wi-Fi QR, Помодоро и шина экосистемы Kova.</p>

[![Версия](https://img.shields.io/github/v/release/raiyaxkrash/dynamic-island?style=flat-square&logo=github&label=Релиз&color=f09a36)](https://github.com/raiyaxkrash/dynamic-island/releases/latest)
[![Windows](https://img.shields.io/badge/Windows-10%20%7C%2011%20(x64)-1f1f24?style=flat-square&logo=windows&logoColor=white)](https://github.com/raiyaxkrash/dynamic-island/releases/latest)
[![Tauri 2](https://img.shields.io/badge/Tauri-2.0-f09a36?style=flat-square&logo=tauri&logoColor=black)](https://tauri.app/)
[![Rust](https://img.shields.io/badge/Rust-Win32%20%2F%20WinRT-DEA584?style=flat-square&logo=rust&logoColor=black)](https://www.rust-lang.org/)
[![Лицензия](https://img.shields.io/badge/License-MIT-45c486?style=flat-square)](LICENSE)

<p align="center">
  <b>🇷🇺 Русский</b> &nbsp;·&nbsp; <a href="README.en.md">🇬🇧 English</a>
</p>

<p align="center">
  <a href="#showcase">Интерфейс</a> &nbsp;•&nbsp;
  <a href="#features">Возможности v1.0</a> &nbsp;•&nbsp;
  <a href="#controls">Жесты и клавиши</a> &nbsp;•&nbsp;
  <a href="#kova-ipc">Шина Kova</a> &nbsp;•&nbsp;
  <a href="#install">Установка</a> &nbsp;•&nbsp;
  <a href="#architecture">Архитектура</a>
</p>

<a href="https://github.com/raiyaxkrash/dynamic-island/releases/latest"><img src="https://img.shields.io/badge/⬇_Скачать_релиз-v1.0.2_x64-F09A36?style=for-the-badge&logoColor=black" alt="Скачать установщик"></a>&nbsp;&nbsp;<a href="https://github.com/raiyaxkrash/kova"><img src="https://img.shields.io/badge/⚡_Установить_через-Kova_Launcher-1F1F24?style=for-the-badge" alt="Kova Launcher"></a>

</div>

<br>

<table>
  <tr>
    <td width="25%" valign="top">
      <b>⚡ Событийный Rust-бэкенд</b><br>
      <sub>Ноль холостых опросов: <code>GSMTC</code>, <code>WASAPI</code>, <code>DDC/CI</code>, реестр темы/приватности и питание будят интерфейс только по событиям Windows.</sub>
    </td>
    <td width="25%" valign="top">
      <b>🎛️ 4-вкладочный Split-Deck</b><br>
      <sub><code>Пульт</code>, <code>Звук</code>, <code>Карман</code> и <code>Фокус</code> в 1 клик (или клавиши <code>1–4</code>) с фиксированной высотой — без прыжков и вложенных меню.</sub>
    </td>
    <td width="25%" valign="top">
      <b>🌊 Пружина 60–240 FPS</b><br>
      <sub>Затухающая пружина с защитой <code>dt</code>, 0% CPU в покое, <code>WS_EX_TRANSPARENT</code> click-through и защитой вкладок браузера.</sub>
    </td>
    <td width="25%" valign="top">
      <b>🔒 100% локально и приватно</b><br>
      <sub>RAM-буфер игнорирует менеджеры паролей, QR-шаринг работает только в локальной Wi-Fi сети со случайным токеном. Никаких облаков.</sub>
    </td>
  </tr>
</table>

---

<a id="showcase"></a>

## Витрина интерфейса v1.0 («Anodized Instrument»)

<table>
  <tr>
    <td width="50%" align="center" valign="top">
      <img src="assets/screenshots/hub.png" alt="Split-Deck Пульт (Графит)" width="100%">
      <br>
      <b>Пульт · 60/40 Split-Deck (Графит)</b><br>
      <sub>Живой плеер с оптической полосой акцента и 10-LED телеметрия ЦП/ОЗУ/сети на одном экране. Без музыки левый слот превращается в крупные часы и быстрый запуск таймера.</sub>
    </td>
    <td width="50%" align="center" valign="top">
      <img src="assets/screenshots/aluminum.png" alt="Светлый корпус Raw Aluminum" width="100%">
      <br>
      <b>Светлый корпус «Алюминий» и Авто-тема</b><br>
      <sub>5 материалов корпуса (<code>Графит</code>, <code>OLED</code>, <code>Алюминий</code>, <code>Авто</code> по теме Windows и <code>Стекло</code>) с единой 1px фаской.</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" align="center" valign="top">
      <img src="assets/screenshots/audio.png" alt="Звук: фейдеры и встроенный микшер" width="100%">
      <br>
      <b>Звук · Тактильные фейдеры и микшер</b><br>
      <sub>Фейдеры громкости и яркости монитора (<code>LCD / DDC-CI</code>) с насечками, выбор вывода в 1 клик (<code>IPolicyConfig</code>) и встроенный per-app микшер <code>WASAPI</code>.</sub>
    </td>
    <td width="50%" align="center" valign="top">
      <img src="assets/screenshots/pocket.png" alt="Карман: полка файлов и RAM-буфер" width="100%">
      <br>
      <b>Карман · Полка файлов + RAM-буфер</b><br>
      <sub>Двусторонний OLE Drag &amp; Drop («Тянуть всё»), упаковка файлов в <code>ZIP</code> в 1 клик и оперативная история текста/скриншотов с закреплением (Pin).</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" align="center" valign="top">
      <img src="assets/screenshots/qr.png" alt="Передача файла на телефон по Wi-Fi QR" width="100%">
      <br>
      <b>Передача на телефон по Wi-Fi (QR)</b><br>
      <sub>Нажмите <code>QR</code> на любом файле в Кармане: поднимается одноразовый локальный HTTP-сервер на 5 минут и рисуется автономный SVG QR-код прямо в острове.</sub>
    </td>
    <td width="50%" align="center" valign="top">
      <img src="assets/screenshots/mini.png" alt="Свёрнутый кластер: мини-плеер, спутник-таймер и LED приватности" width="100%">
      <br>
      <b>Свёрнутый кластер и спутник-таймер</b><br>
      <sub>Когда одновременно играет музыка и идёт фокус, таймер отстыковывается мини-спутником справа — рядом с аппаратным LED микрофона/камеры.</sub>
    </td>
  </tr>
</table>

<details>
<summary><b>⚙️ Студия настроек v1.0 (Live-превью пружины, профили и диагностика модулей)</b></summary>
<br>
<div align="center">
  <img src="assets/screenshots/settings.png" alt="Студия настроек Dynamic Island v1.0" width="440">
  <p><sub>Интерактивное мини-превью острова (клик проверяет физику пружины), 3 быстрых профиля (<code>Студия</code> / <code>Минималист</code> / <code>Игровой</code>), обновлённая аппаратная палитра, «Упор в верхний край» над вкладками браузера, запись хоткеев и живая панель диагностики модулей.</sub></p>
</div>
</details>

---

<a id="features"></a>

## Что нового в v1.0

### 1. Единая архитектура Split-Deck (`Пульт` · `Звук` · `Карман` · `Фокус`)
- **Доступ ко всему в 1 клик:** переключение между вкладками по нижней рейке или клавишами `1`–`4` без прыжков высоты окна.
- **Умный Empty-State:** когда музыка не играет, левая ячейка «Пульта» показывает крупные моноширинные часы, дату, счётчик фокус-сессий и быстрые кнопки `5м / 15м / 25м`.
- **Медиа и скраббинг:** GSMTC (Spotify, Яндекс Музыка, браузеры, PotPlayer, mpv), мульти-сессии (`1/2 ▾`), живой таймкод при наведении на трекбар и перемотка ±5 сек колёсиком мыши.

### 2. Звук, яркость и аппаратные микро-HUD
- **Тактильные фейдеры** для громкости и яркости экрана (ноутбуки через `\\.\LCD` + внешние мониторы по `DDC/CI`) и встроенный переключатель `[Устройства | Микшер]` без ухода со вкладки.
- **Аппаратные LED-индикаторы:** 16-сегментные шкалы громкости и яркости, физические кейкапы для раскладки (`[RU]`), `Caps Lock` (`[⇪]`) и аппаратного Mute микрофона (`[MUTE]`, `Ctrl+Alt+N`).
- **Контроль приватности:** LED-точки микрофона и камеры по реестру Windows и активным сессиям захвата `WASAPI`.

### 3. Карман: Полка файлов, ZIP, Wi-Fi QR и RAM-буфер
- **Двусторонний OLE Drag & Drop:** бросайте файлы прямо на свёрнутый остров, вставляйте из буфера (`+`), открывайте двойным кликом, подсвечивайте в Проводнике или вытягивайте всё разом.
- **Сжатие в ZIP (`tar.exe`)** и **локальный Wi-Fi QR-шаринг** — передавайте файл с ПК на смартфон без мессенджеров и проводов.
- **RAM-буфер обмена:** до 6 текстов и скриншотов с миниатюрами, закреплением (Pin) и вытягиванием картинки как `.png`. Никогда не сохраняется на диск.

### 4. Фокус, Помодоро и защита вкладок браузера
- **7-дневная матрица активности** на основе реальной 30-дневной истории (`stats.json`) и выбор действия по окончании таймера: **Звук**, **Тихо** или **Сон ПК**.
- **Защита вкладок браузера:** полоска `sliver` над развёрнутым окном показывает прогресс задержки раскрытия, а опция **«Упор в верхний край (`y = 0`)»** полностью исключает случайные раскрытия при переключении вкладок.

---

<a id="controls"></a>

## Жесты и горячие клавиши

| Действие | Сочетание или жест |
| :--- | :--- |
| **Раскрыть / закрепить остров** | <kbd>Ctrl</kbd> + <kbd>Alt</kbd> + <kbd>I</kbd> *(переназначается)* или наведение |
| **Переключить вкладку в раскрытом острове** | <kbd>1</kbd> <kbd>2</kbd> <kbd>3</kbd> <kbd>4</kbd> или клик по нижней рейке |
| **Старт Помодоро / пауза таймера** | <kbd>Ctrl</kbd> + <kbd>Alt</kbd> + <kbd>T</kbd> *(переназначается)* |
| **Режим «Просто капсула» (вкл / выкл)** | <kbd>Ctrl</kbd> + <kbd>Alt</kbd> + <kbd>M</kbd> *(переназначается)* |
| **Выключить / включить микрофон (Mute Mic)** | <kbd>Ctrl</kbd> + <kbd>Alt</kbd> + <kbd>N</kbd> *(переназначается)* |
| **Громкость / Яркость монитора** | **Колёсико мыши** / <kbd>Shift</kbd> + **колёсико** над островом |
| **Mute системного звука** | **Средняя кнопка мыши** по острову |
| **Перемотка трека ±5 сек / выбор минут таймера** | **Колёсико мыши** над плеером в «Пульте» или над таймером в «Фокусе» |
| **Следующий / предыдущий трек** | Горизонтальный **свайп двумя пальцами** или кнопки плеера |
| **Пауза / воспроизведение** | <kbd>Space</kbd> на вкладке «Пульт» или **двойной клик** по обложке |
| **Закрыть раскрытый остров / QR-экран** | <kbd>Esc</kbd> |

---

<a id="kova-ipc"></a>

## Шина экосистемы Kova (`\\.\pipe\kova-dynamic-island`)

Dynamic Island слушает локальный именованный канал Windows (0% CPU в ожидании) — любая утилита экосистемы (**SnapShot**, **Zapret2 GUI**, **Kova** или собственный скрипт) может вывести живой тост с миниатюрой и перетаскиванием файла прямо в остров:

```json
{
  "source": "snapshot",
  "kind": "screenshot",
  "title": "SnapShot · Скопировано",
  "subtitle": "1240 × 720 · Тяните прямо в чат",
  "path": "C:\\Users\\user\\Pictures\\SnapShot\\SnapShot-2026-12-11.png"
}
```

---

<a id="install"></a>

## Установка

1. Установите через **[Kova Launcher](https://github.com/raiyaxkrash/kova)** в 1 клик или скачайте свежий релиз со [страницы Releases](https://github.com/raiyaxkrash/dynamic-island/releases/latest):
   - **`Dynamic-Island-*-x64-setup.exe`** — классический установщик для текущего пользователя.
   - **`dynamic-island-*-x64-portable.exe`** — портативный один файл без установки.
2. После запуска остров появится у верхнего края экрана, а левый клик по значку в трее откроет **Студию настроек**. Обновления устанавливаются бесшовно в 1 клик прямо из приложения.

> [!NOTE]
> **Windows SmartScreen:** бинарник не подписан платным сертификатом Authenticode. При первом запуске нажмите **Подробнее → Выполнить в любом случае** — или соберите приложение самостоятельно из исходников.

---

<a id="architecture"></a>

## Архитектура

```mermaid
flowchart LR
  subgraph WinAPI["События Windows (Win32 / WinRT)"]
    M["GSMTC + WIC 128×128"]
    A["WASAPI + IPolicyConfig + LCD/DDC-CI"]
    C["Clipboard + OLE DragDrop + LAN HTTP"]
    P["Registry Privacy/Theme + Power + SetupAPI"]
    H["Hover / Edge-Push / Hotkeys / Kova Pipe"]
  end

  subgraph Core["Rust Core (Tauri 2)"]
    S["Shared State + Profiles + Diagnostics + Updater"]
  end

  subgraph UI["WebView2 UI (Vanilla JS / CSS)"]
    R["Split-Deck v1.0 + 60–240 FPS Spring + SVG QR + i18n"]
  end

  M & A & C & P & H --> S --> R
```

<details>
<summary><b>📁 Структура исходного кода</b></summary>

```text
dynamic-island/
├── src-tauri/src/
│   ├── lib.rs          # Tauri Core, трей, профили, диагностика, IPC-команды, логи
│   ├── media.rs        # Событийный GSMTC, мульти-сессии и WIC 128×128
│   ├── audio.rs        # Core Audio (IMMNotificationClient), микшер WASAPI, IPolicyConfig, Mic Mute
│   ├── brightness.rs   # Управление яркостью ноутбуков (\\.\LCD) и внешних мониторов (DDC/CI)
│   ├── shelf.rs        # Полка файлов, OLE DoDragDrop, ZIP (tar.exe) и локальный LAN HTTP-сервер
│   ├── clipboard.rs    # AddClipboardFormatListener, RAM-история текста/скриншотов, CF_HDROP
│   ├── kova_ipc.rs     # Именованный канал \\.\pipe\kova-dynamic-island и наблюдатель темы Windows
│   ├── hover.rs        # Click-through (WS_EX_TRANSPARENT), topbusy, edge-push, DPI и fullscreen
│   ├── devices.rs      # Заряд Bluetooth-устройств через SetupAPI
│   ├── privacy.rs      # Индикаторы микрофона и камеры (реестр + WASAPI)
│   ├── power.rs        # RegisterPowerSettingNotification для батареи
│   ├── keyboard.rs     # Раскладка клавиатуры и Caps Lock
│   ├── hotkeys.rs      # Глобальные горячие клавиши RegisterHotKey
│   ├── settings.rs     # Конфигурация, автозапуск, 30-дневная история и 7-дневная матрица
│   ├── sysinfo.rs      # ЦП, память и скорость сети ↓/↑
│   ├── updater.rs      # Бесшовное самообновление и GitHub Releases через WinHttp
│   ├── wic.rs          # Общие утилиты WIC и RAII-обёртка COM
│   └── winmsg.rs       # Общий цикл скрытых окон сообщений HWND_MESSAGE
└── ui/
    ├── index.html      # 4-вкладочный Split-Deck, спутник и 17 аппаратных состояний HUD
    ├── island.css      # Дизайн-система «Anodized Instrument» (Graphite / OLED / Aluminum / Glass)
    ├── spring.js       # Физика затухающих пружин (60–240 FPS, dt-clamp)
    ├── qr.js           # Автономный генератор SVG QR-кодов (ISO/IEC 18004)
    ├── island.js       # Стейт-машина Split-Deck, скраббинг, микшер, QR и Kova-тосты
    ├── i18n.js         # Полная локализация RU / EN
    ├── settings.html   # Студия настроек v1.0 с Live-превью, профилями и диагностикой
    └── settings.js     # Интерактивная логика превью, запись хоткеев и обновления
```

</details>

---

## Сборка из исходников

Понадобятся **Node.js 20+** и **Rust** (`stable-x86_64-pc-windows-msvc`).

```bash
git clone https://github.com/raiyaxkrash/dynamic-island.git
cd dynamic-island
npm install

# Режим разработки
npm run dev

# Проверки JS, Clippy и модульных тестов Rust
node --check ui/spring.js
node --check ui/qr.js
node --check ui/i18n.js
node --check ui/island.js
node --check ui/settings.js
cargo clippy --manifest-path src-tauri/Cargo.toml --all-targets -- -D warnings
cargo test --manifest-path src-tauri/Cargo.toml

# Сборка релиза и NSIS-установщика
npm run build
```

---

<div align="center">

Лицензия **[MIT](LICENSE)** &nbsp;·&nbsp; Сделано на **Rust + Tauri 2** · Часть экосистемы **[Kova](https://github.com/raiyaxkrash/kova)**

</div>
