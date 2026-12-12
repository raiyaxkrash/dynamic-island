<div align="center">

<img src="assets/banner.png" alt="Dynamic Island для Windows" width="100%">

<br>

<h1>Dynamic Island для Windows</h1>
<p><b>Премиальный монолитный OLED-остров для Windows 10 / 11 на Rust + Tauri 2</b><br>Живая музыка с адаптивным свечением, домашний центр, звук и яркость монитора, полка файлов с ZIP и Wi-Fi QR на телефон, RAM-буфер, спутник-таймер и шина экосистемы Kova.</p>

[![Версия](https://img.shields.io/github/v/release/raiyaxkrash/dynamic-island?style=flat-square&logo=github&label=Релиз&color=0a84ff)](https://github.com/raiyaxkrash/dynamic-island/releases/latest)
[![Windows](https://img.shields.io/badge/Windows-10%20%7C%2011%20(x64)-1c1c22?style=flat-square&logo=windows&logoColor=white)](https://github.com/raiyaxkrash/dynamic-island/releases/latest)
[![Tauri 2](https://img.shields.io/badge/Tauri-2.0-5ac8fa?style=flat-square&logo=tauri&logoColor=black)](https://tauri.app/)
[![Rust](https://img.shields.io/badge/Rust-Win32%20%2F%20WinRT-DEA584?style=flat-square&logo=rust&logoColor=black)](https://www.rust-lang.org/)
[![Лицензия](https://img.shields.io/badge/License-MIT-30d158?style=flat-square)](LICENSE)

<p align="center">
  <b>🇷🇺 Русский</b> &nbsp;·&nbsp; <a href="README.en.md">🇬🇧 English</a>
</p>

<p align="center">
  <a href="#showcase">Интерфейс</a> &nbsp;•&nbsp;
  <a href="#features">Возможности v1.2</a> &nbsp;•&nbsp;
  <a href="#controls">Жесты и клавиши</a> &nbsp;•&nbsp;
  <a href="#kova-ipc">Шина Kova</a> &nbsp;•&nbsp;
  <a href="#install">Установка</a> &nbsp;•&nbsp;
  <a href="#architecture">Архитектура</a>
</p>

<a href="https://github.com/raiyaxkrash/dynamic-island/releases/latest"><img src="https://img.shields.io/badge/⬇_Скачать_релиз-v1.2.0_x64-0A84FF?style=for-the-badge&logoColor=white" alt="Скачать установщик"></a>&nbsp;&nbsp;<a href="https://github.com/raiyaxkrash/kova"><img src="https://img.shields.io/badge/⚡_Установить_через-Kova_Launcher-1C1C22?style=for-the-badge" alt="Kova Launcher"></a>

</div>

<br>

<table>
  <tr>
    <td width="25%" valign="top">
      <b>✨ Чистый OLED и адаптивный свет</b><br>
      <sub>Монолитный чёрный корпус без лишних рамок, мягкое свечение под обложку трека, плюс светлый корпус <code>Алюминий</code> и <code>Авто</code> по теме Windows.</sub>
    </td>
    <td width="25%" valign="top">
      <b>⚡ Событийный Rust-бэкенд</b><br>
      <sub>Ноль холостых опросов: <code>GSMTC</code>, <code>WASAPI</code>, <code>DDC/CI</code>, реестр темы/приватности и питание будят интерфейс только по событиям Windows.</sub>
    </td>
    <td width="25%" valign="top">
      <b>🌊 Пружина 60–240 FPS</b><br>
      <sub>Затухающая пружина морфинга с защитой <code>dt</code>, 0% CPU в покое, <code>WS_EX_TRANSPARENT</code> click-through и защитой вкладок браузера.</sub>
    </td>
    <td width="25%" valign="top">
      <b>🔒 100% локально и приватно</b><br>
      <sub>RAM-буфер игнорирует менеджеры паролей, QR-передача работает только в локальной Wi-Fi сети со случайным токеном. Никаких облаков.</sub>
    </td>
  </tr>
</table>

---

<a id="showcase"></a>

## Витрина интерфейса v1.2

<table>
  <tr>
    <td width="50%" align="center" valign="top">
      <img src="assets/screenshots/music.png" alt="Плеер Dynamic Island OLED" width="100%">
      <br>
      <b>Музыка · Чистый OLED и живой эквалайзер</b><br>
      <sub>Обложка 60×60 с защитой от устаревших миниатюр, 5-полосный эквалайзер в тон треку, скраббинг с таймкодом при наведении и мульти-источники (<code>1/2 ▾</code>).</sub>
    </td>
    <td width="50%" align="center" valign="top">
      <img src="assets/screenshots/home.png" alt="Домашний экран и Помодоро" width="100%">
      <br>
      <b>Домашний экран · Телеметрия и Помодоро</b><br>
      <sub>Часы, дата, счётчик фокус-сессий, ЦП, ОЗУ и скорость сети, батарея, быстрые кнопки полки/буфера/звука и кольцевой таймер с выбором действия по окончании.</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" align="center" valign="top">
      <img src="assets/screenshots/audio.png" alt="Звук, яркость и микшер" width="100%">
      <br>
      <b>Звук · Яркость монитора и микшер WASAPI</b><br>
      <sub>Плавные ползунки громкости и яркости (<code>LCD / DDC-CI</code>), переключение вывода в 1 клик (<code>IPolicyConfig</code>) и встроенный поприложенческий микшер.</sub>
    </td>
    <td width="50%" align="center" valign="top">
      <img src="assets/screenshots/shelf.png" alt="Полка файлов с ZIP и QR" width="100%">
      <br>
      <b>Полка файлов · Drag &amp; Drop, ZIP и QR</b><br>
      <sub>Бросайте файлы прямо на остров, вставляйте из буфера, вытягивайте всё разом, упаковывайте в <code>ZIP</code> или отправляйте на смартфон кнопкой <code>QR</code>.</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" align="center" valign="top">
      <img src="assets/screenshots/qr.png" alt="Передача на телефон по Wi-Fi QR" width="100%">
      <br>
      <b>Мгновенный QR для файлов и буфера</b><br>
      <sub>Нажмите <code>QR</code> на файле с полки (локальный HTTP-сервер на 5 минут) или на любой ссылке/тексте в буфере — автономный SVG QR откроется прямо внутри острова.</sub>
    </td>
    <td width="50%" align="center" valign="top">
      <img src="assets/screenshots/mini.png" alt="Свёрнутый мини-плеер и спутник-таймер" width="100%">
      <br>
      <b>Мини-плеер, спутник-таймер и приватность</b><br>
      <sub>Когда одновременно играет музыка и идёт таймер, фокус отстыковывается мини-спутником справа рядом с парящим индикатором микрофона/камеры.</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" align="center" valign="top">
      <img src="assets/screenshots/clips.png" alt="RAM-буфер обмена с QR и закреплением" width="100%">
      <br>
      <b>RAM-буфер обмена с закреплением и QR</b><br>
      <sub>До 6 текстов и скриншотов только в оперативной памяти: закрепляйте важное (Pin), тяните PNG в окна или передавайте ссылки на телефон по <code>QR</code>.</sub>
    </td>
    <td width="50%" align="center" valign="top">
      <img src="assets/screenshots/aluminum.png" alt="Светлая тема Алюминий" width="100%">
      <br>
      <b>Светлый «Алюминий» и Авто-тема Windows</b><br>
      <sub>5 материалов на выбор: <code>OLED</code>, <code>Графит</code>, <code>Алюминий</code>, <code>Авто</code> (следит за темой Windows в реальном времени) и полупрозрачное <code>Стекло</code>.</sub>
    </td>
  </tr>
</table>

<details>
<summary><b>⚙️ Студия настроек v1.2 (Live OLED-превью пружины, профили и диагностика)</b></summary>
<br>
<div align="center">
  <img src="assets/screenshots/settings.png" alt="Студия настроек Dynamic Island v1.2" width="440">
  <p><sub>Интерактивное OLED-превью прямо в окне настроек (клик проверяет физику пружины), 8 фирменных акцентов, 3 быстрых профиля (<code>Студия</code> / <code>Минималист</code> / <code>Игровой</code>), защита вкладок «Упор в верхний край», запись хоткеев и диагностика модулей.</sub></p>
</div>
</details>

---

<a id="features"></a>

## Возможности v1.2

### Минималистичный главный экран

Нажмите на четыре квадрата в плеере. По умолчанию откроются «Таймер», «Буфер», «Полка» и «Звук». Нажмите на часы для просмотра системных показателей, на батарею для просмотра заряда устройств или на миниатюру обложки для возврата к музыке.

В **Настройки → Оформление → Быстрые действия** нажмите на любую из четырёх кнопок и выберите новое действие. Если оно уже есть на панели, две кнопки поменяются местами. Там же можно вернуть классический экран и отключить показ громкости вместо полосы трека при прокрутке.

После удаления файла с полки или очистки списка на шесть секунд появляется кнопка «Вернуть». Сами файлы остаются на диске.


### 1. Премиальный плеер и точные обложки
- **Чистая OLED-эстетика:** монолитный корпус со скруглениями `30–38px`, обложкой `60×60`, 5-полосным эквалайзером и крупными открытыми кнопками транспорта.
- **Умный GSMTC-кэш обложек:** хеширование байтов (FNV-1a) и отложенная перепроверка гарантируют, что Spotify и браузеры не «залипают» на обложке прошлого трека.
- **Скраббинг и жесты:** живой таймкод при наведении на полосу прогресса, перемотка ±5 сек колёсиком мыши, мульти-сессии (`1/2 ▾`) и горизонтальный свайп двумя пальцами.

### 2. Звук, яркость монитора и приватность
- **Единая панель аудио:** плавные ползунки громкости и яркости (ноутбуки через `\\.\LCD` + внешние мониторы по `DDC/CI`), переключение устройства вывода (`IPolicyConfig`) и поприложенческий микшер `WASAPI`.
- **Чистые микро-HUD:** громкость, яркость, зарядка, раскладка клавиатуры, `Caps Lock`, Bluetooth-гарнитуры с зарядом и аппаратный Mute микрофона (`Ctrl+Alt+N`).
- **Индикаторы приватности:** парящие светящиеся точки микрофона и камеры по реестру Windows и активным сессиям захвата `WASAPI`.

### 3. Полка файлов, ZIP, Wi-Fi QR и RAM-буфер
- **Двусторонний OLE Drag & Drop:** бросайте файлы прямо на свёрнутый остров, вставляйте из буфера (`+ Из буфера`), вытягивайте всё разом (`Тянуть всё`) и упаковывайте в `ZIP` (`tar.exe`).
- **Встроенный QR (ISO/IEC 18004):** кнопка `QR` работает как для файлов с полки (одноразовый локальный Wi-Fi HTTP-сервер на 5 минут), так и для ссылок/текста из буфера обмена.
- **RAM-буфер обмена:** последние 6 текстов и скриншотов с закреплением (Pin) и вытягиванием PNG — ничего не пишется на диск, пароли из менеджеров игнорируются.

### 4. Спутник-таймер, Помодоро и защита вкладок
- **Спутник таймера:** когда одновременно играет музыка и запущен таймер, таймер мягко отстыковывается пилюлей справа от мини-плеера.
- **Действие по окончании таймера:** звуковой сигнал, тихое завершение или перевод ПК в сон.
- **Защита вкладок браузера:** полоска `sliver` над развёрнутыми окнами с плавным заполнением задержки и опцией **«Упор в верхний край (`y = 0`)»**.

---

<a id="controls"></a>

## Жесты и горячие клавиши

| Действие | Сочетание или жест |
| :--- | :--- |
| **Раскрыть / закрепить остров** | <kbd>Ctrl</kbd> + <kbd>Alt</kbd> + <kbd>I</kbd> *(переназначается)* или наведение |
| **Старт Помодоро / пауза таймера** | <kbd>Ctrl</kbd> + <kbd>Alt</kbd> + <kbd>T</kbd> *(переназначается)* |
| **Режим «Просто капсула» (вкл / выкл)** | <kbd>Ctrl</kbd> + <kbd>Alt</kbd> + <kbd>M</kbd> *(переназначается)* |
| **Выключить / включить микрофон (Mute Mic)** | <kbd>Ctrl</kbd> + <kbd>Alt</kbd> + <kbd>N</kbd> *(переназначается)* |
| **Громкость / Яркость монитора** | **Колёсико мыши** / <kbd>Shift</kbd> + **колёсико** над островом |
| **Mute системного звука** | **Средняя кнопка мыши** по острову |
| **Перемотка трека ±5 сек** | **Колёсико мыши** над полосой прогресса плеера |
| **Следующий / предыдущий трек** | Горизонтальный **свайп двумя пальцами** или кнопки плеера |
| **Пауза / воспроизведение** | Двойной клик по названию или кнопка паузы. В минималистичном режиме клик по большой обложке сворачивает остров |
| **Закрыть раскрытый остров / QR-экран** | <kbd>Esc</kbd> |

---

<a id="kova-ipc"></a>

## Шина экосистемы Kova (`\\.\pipe\kova-dynamic-island`)

Dynamic Island слушает локальный именованный канал Windows (0% CPU в ожидании) — любая утилита экосистемы (**SnapShot**, **Zapret2 GUI**, **Kova** или собственный скрипт) может вывести живой OLED-тост с миниатюрой, кнопкой «Папка» и перетаскиванием файла прямо в чат:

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
    M["GSMTC + WIC 128×128 + FNV-1a"]
    A["WASAPI + IPolicyConfig + LCD/DDC-CI"]
    C["Clipboard + OLE DragDrop + LAN HTTP"]
    P["Registry Privacy/Theme + Power + SetupAPI"]
    H["Hover / Edge-Push / Hotkeys / Kova Pipe"]
  end

  subgraph Core["Rust Core (Tauri 2)"]
    S["Shared State + Profiles + Diagnostics + Updater"]
  end

  subgraph UI["WebView2 UI (Vanilla JS / CSS)"]
    R["Pure OLED UI + 60–240 FPS Spring + SVG QR + i18n"]
  end

  M & A & C & P & H --> S --> R
```

<details>
<summary><b>📁 Структура исходного кода</b></summary>

```text
dynamic-island/
├── src-tauri/src/
│   ├── lib.rs          # Tauri Core, трей, профили, диагностика, IPC-команды, логи
│   ├── media.rs        # Событийный GSMTC, мульти-сессии, WIC 128×128 и защита от старых обложек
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
│   ├── settings.rs     # Конфигурация, автозапуск и 30-дневная статистика Помодоро
│   ├── sysinfo.rs      # ЦП, память и скорость сети ↓/↑
│   ├── updater.rs      # Бесшовное самообновление и GitHub Releases через WinHttp
│   ├── wic.rs          # Общие утилиты WIC и RAII-обёртка COM
│   └── winmsg.rs       # Общий цикл скрытых окон сообщений HWND_MESSAGE
└── ui/
    ├── index.html      # Монолитный OLED-остров, спутник-таймер, панели и микро-HUD
    ├── island.css      # Премиальные темы (OLED / Graphite / Aluminum / Glass) и адаптивное свечение
    ├── spring.js       # Физика затухающих пружин (60–240 FPS, dt-clamp)
    ├── qr.js           # Автономный генератор SVG QR-кодов (ISO/IEC 18004)
    ├── island.js       # Стейт-машина морфинга, скраббинг, микшер, QR и Kova-тосты
    ├── i18n.js         # Полная локализация RU / EN
    ├── settings.html   # Студия настроек v1.2 с Live OLED-превью, профилями и диагностикой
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
