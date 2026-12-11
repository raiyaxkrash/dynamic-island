<div align="center">

<img src="assets/banner.png" alt="Dynamic Island for Windows" width="100%">

<br>

<h1>Dynamic Island for Windows</h1>
<p><b>Native hardware-grade HUD &amp; 4-tab Split-Deck for Windows 10 / 11 built with Rust + Tauri 2</b><br>Media controls, 10-LED system telemetry, tactile audio &amp; brightness faders, unified Pocket with ZIP &amp; local Wi-Fi QR phone sharing, Pomodoro heatmap, and the Kova IPC bus.</p>

[![Release](https://img.shields.io/github/v/release/raiyaxkrash/dynamic-island?style=flat-square&logo=github&label=Release&color=f09a36)](https://github.com/raiyaxkrash/dynamic-island/releases/latest)
[![Windows](https://img.shields.io/badge/Windows-10%20%7C%2011%20(x64)-1f1f24?style=flat-square&logo=windows&logoColor=white)](https://github.com/raiyaxkrash/dynamic-island/releases/latest)
[![Tauri 2](https://img.shields.io/badge/Tauri-2.0-f09a36?style=flat-square&logo=tauri&logoColor=black)](https://tauri.app/)
[![Rust](https://img.shields.io/badge/Rust-Win32%20%2F%20WinRT-DEA584?style=flat-square&logo=rust&logoColor=black)](https://www.rust-lang.org/)
[![License](https://img.shields.io/badge/License-MIT-45c486?style=flat-square)](LICENSE)

<p align="center">
  <a href="README.md">🇷🇺 Русский</a> &nbsp;·&nbsp; <b>🇬🇧 English</b>
</p>

<p align="center">
  <a href="#showcase">Showcase</a> &nbsp;•&nbsp;
  <a href="#features">What's New in v1.0</a> &nbsp;•&nbsp;
  <a href="#controls">Shortcuts &amp; Gestures</a> &nbsp;•&nbsp;
  <a href="#kova-ipc">Kova Bus</a> &nbsp;•&nbsp;
  <a href="#install">Install</a> &nbsp;•&nbsp;
  <a href="#architecture">Architecture</a>
</p>

<a href="https://github.com/raiyaxkrash/dynamic-island/releases/latest"><img src="https://img.shields.io/badge/⬇_Download_Release-v1.0.1_x64-F09A36?style=for-the-badge&logoColor=black" alt="Download Release"></a>&nbsp;&nbsp;<a href="https://github.com/raiyaxkrash/kova"><img src="https://img.shields.io/badge/⚡_Install_via-Kova_Launcher-1F1F24?style=for-the-badge" alt="Kova Launcher"></a>

</div>

<br>

<table>
  <tr>
    <td width="25%" valign="top">
      <b>⚡ Event-Driven Rust Core</b><br>
      <sub>Zero idle polling: <code>GSMTC</code>, <code>WASAPI</code>, <code>DDC/CI</code>, OS theme/privacy registry, and power notifications wake the UI only on real OS events.</sub>
    </td>
    <td width="25%" valign="top">
      <b>🎛️ 4-Tab Split-Deck</b><br>
      <sub><code>Deck</code>, <code>Audio</code>, <code>Pocket</code>, and <code>Focus</code> in 1 click (or keys <code>1–4</code>) at a locked height — no jumping windows or nested back-buttons.</sub>
    </td>
    <td width="25%" valign="top">
      <b>🌊 60–240 FPS Spring Physics</b><br>
      <sub><code>dt</code>-clamped damped spring solver with 0% idle CPU, <code>WS_EX_TRANSPARENT</code> click-through, and browser tab protection.</sub>
    </td>
    <td width="25%" valign="top">
      <b>🔒 100% Local &amp; Private</b><br>
      <sub>RAM-only clipboard respects password manager flags; Wi-Fi QR file sharing runs strictly on your local LAN with a random token. Zero telemetry.</sub>
    </td>
  </tr>
</table>

---

<a id="showcase"></a>

## Interface Showcase — v1.0 ("Anodized Instrument")

<table>
  <tr>
    <td width="50%" align="center" valign="top">
      <img src="assets/screenshots/hub.png" alt="Split-Deck Hub (Graphite)" width="100%">
      <br>
      <b>Deck · 60/40 Split-Deck (Graphite)</b><br>
      <sub>Live media player with adaptive optical tint bar alongside 10-LED CPU/RAM/network telemetry. Automatically converts to a clean clock &amp; quick focus panel when nothing is playing.</sub>
    </td>
    <td width="50%" align="center" valign="top">
      <img src="assets/screenshots/aluminum.png" alt="Raw Aluminum Light Chassis" width="100%">
      <br>
      <b>Raw Aluminum Light Chassis &amp; Auto Theme</b><br>
      <sub>5 precision materials (<code>Graphite</code>, <code>OLED</code>, <code>Aluminum</code>, <code>Auto</code> following Windows OS theme, and <code>Glass</code>) with crisp 1px top bevels.</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" align="center" valign="top">
      <img src="assets/screenshots/audio.png" alt="Audio Faders and Inline Mixer" width="100%">
      <br>
      <b>Audio · Tick Faders &amp; Inline Mixer</b><br>
      <sub>Tactile volume and monitor brightness (<code>LCD / DDC-CI</code>) faders on the left; 1-click output switching (<code>IPolicyConfig</code>) and per-app <code>WASAPI</code> mixer inline on the right.</sub>
    </td>
    <td width="50%" align="center" valign="top">
      <img src="assets/screenshots/pocket.png" alt="Pocket: File Shelf and RAM Clipboard" width="100%">
      <br>
      <b>Pocket · Unified File Shelf &amp; Clipboard</b><br>
      <sub>Two-way OLE Drag &amp; Drop ("Drag all"), 1-click <code>ZIP</code> archive packing, and volatile RAM clipboard history for text and PNG screenshots with pinning.</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" align="center" valign="top">
      <img src="assets/screenshots/qr.png" alt="Local Wi-Fi QR File Transfer" width="100%">
      <br>
      <b>Instant Phone Transfer via Wi-Fi QR</b><br>
      <sub>Click <code>QR</code> on any shelf file to spin up an ephemeral 5-minute LAN HTTP endpoint with an inline zero-dependency SVG QR code right inside the island.</sub>
    </td>
    <td width="50%" align="center" valign="top">
      <img src="assets/screenshots/mini.png" alt="Collapsed Mini Player with Detached Satellite Timer" width="100%">
      <br>
      <b>Collapsed Cluster &amp; Satellite Pill</b><br>
      <sub>When music and a focus timer run together, the timer detaches into a satellite pill on the right next to the hardware mic/camera privacy LED pod.</sub>
    </td>
  </tr>
</table>

<details>
<summary><b>⚙️ Settings Studio v1.0 (Live Spring Preview, Quick Profiles &amp; Diagnostics)</b></summary>
<br>
<div align="center">
  <img src="assets/screenshots/settings.png" alt="Dynamic Island Settings Studio v1.0" width="440">
  <p><sub>Interactive live island preview (click to feel spring presets), 3 one-click profiles (<code>Studio</code> / <code>Minimal</code> / <code>Gamer</code>), refined hardware accent palette, top-edge push browser guard, hotkey recorder, and live module diagnostics.</sub></p>
</div>
</details>

---

<a id="features"></a>

## What's New in v1.0

### 1. Unified 4-Tab Split-Deck (`Deck` · `Audio` · `Pocket` · `Focus`)
- **1-click navigation:** jump between every mode via the bottom sliding Mode Rail or keys `1`–`4` with zero window height jitter.
- **Smart empty state:** when no media is active, the left cell smoothly turns into a large tabular clock, date, session counter, and instant `5m / 15m / 25m` buttons.
- **Media & scrubbing:** Windows GSMTC integration (Spotify, browsers, Apple Music, PotPlayer, mpv), multi-session switching (`1/2 ▾`), hover timecode preview on the scrub track, and ±5s mousewheel seeking.

### 2. Audio, Monitor Brightness & Hardware Micro-HUDs
- **Tactile faders** for master volume and screen brightness (laptops via `\\.\LCD` + external monitors via `DDC/CI`) paired with an inline `[Devices | Mixer]` switcher.
- **Hardware LED HUDs:** 16-segment volume and brightness meters, physical keycap chips for keyboard layout (`[EN]`/`[RU]`), `Caps Lock` (`[⇪]`), and hardware Mic Mute (`[MUTE]`, `Ctrl+Alt+N`).
- **Privacy indicators:** live mic & camera LEDs driven by Windows Registry notifications and active `WASAPI` capture sessions.

### 3. Pocket: File Shelf, ZIP Packing, Wi-Fi QR & RAM Clipboard
- **Two-way native OLE Drag & Drop:** drop files directly onto the collapsed island, paste from clipboard (`+`), double-click to open, click to reveal in Explorer, or drag all items out at once.
- **1-click ZIP (`tar.exe`)** and **local Wi-Fi QR sharing** — send any file from PC to phone with zero cloud uploads.
- **RAM-only clipboard:** last 6 texts and screenshots with thumbnails, pinning, and drag-out `.png` export.

### 4. Focus Studio & Browser Tab Protection
- **7-day activity heatmap** powered by real 30-day persistence (`stats.json`) plus selectable timer end actions (**Chime**, **Silent**, or **Sleep PC**).
- **Zero accidental triggers over browser tabs:** the maximized-window `sliver` displays a live dwell progress fill, and optional **Top-edge push (`y = 0`)** expands only when you push the cursor into the very top screen edge.

---

<a id="controls"></a>

## Shortcuts & Gestures

| Action | Shortcut or Gesture |
| :--- | :--- |
| **Expand / pin island** | <kbd>Ctrl</kbd> + <kbd>Alt</kbd> + <kbd>I</kbd> *(customizable)* or hover |
| **Switch expanded deck tab** | <kbd>1</kbd> <kbd>2</kbd> <kbd>3</kbd> <kbd>4</kbd> or click bottom Mode Rail |
| **Start Pomodoro / pause timer** | <kbd>Ctrl</kbd> + <kbd>Alt</kbd> + <kbd>T</kbd> *(customizable)* |
| **Toggle Capsule Only mode** | <kbd>Ctrl</kbd> + <kbd>Alt</kbd> + <kbd>M</kbd> *(customizable)* |
| **Toggle Hardware Mic Mute** | <kbd>Ctrl</kbd> + <kbd>Alt</kbd> + <kbd>N</kbd> *(customizable)* |
| **Volume / Monitor brightness** | **Scroll wheel** / <kbd>Shift</kbd> + **scroll wheel** over island |
| **Mute system audio** | **Middle-click** the island |
| **Seek ±5s / adjust focus minutes** | **Scroll wheel** over media card in Deck or timer card in Focus |
| **Next / previous track** | Two-finger horizontal **touchpad swipe** or transport buttons |
| **Play / pause** | <kbd>Space</kbd> on Deck tab or **double-click** album art |
| **Collapse / close QR overlay** | <kbd>Esc</kbd> |

---

<a id="kova-ipc"></a>

## Kova Ecosystem Bus (`\\.\pipe\kova-dynamic-island`)

Dynamic Island listens on a local Windows Named Pipe (0% idle CPU) so companion utilities (**SnapShot**, **Zapret2 GUI**, **Kova**, or custom scripts) can surface live preview toasts with drag-out file support directly inside the island:

```json
{
  "source": "snapshot",
  "kind": "screenshot",
  "title": "SnapShot · Copied",
  "subtitle": "1240 × 720 · Drag directly into chat",
  "path": "C:\\Users\\user\\Pictures\\SnapShot\\SnapShot-2026-12-11.png"
}
```

---

<a id="install"></a>

## Installation

1. Install in 1 click via **[Kova Launcher](https://github.com/raiyaxkrash/kova)** or download the latest release from [GitHub Releases](https://github.com/raiyaxkrash/dynamic-island/releases/latest):
   - **`Dynamic-Island-*-x64-setup.exe`** — standard per-user Windows installer.
   - **`dynamic-island-*-x64-portable.exe`** — single portable executable with no installation.
2. Launch Dynamic Island — left-click the tray icon to open **Settings Studio**. Future updates install seamlessly in-place.

> [!NOTE]
> **Windows SmartScreen:** binaries are not signed with a paid Authenticode certificate yet. On first launch click **More info → Run anyway**, or build directly from source.

---

<a id="architecture"></a>

## Architecture

```mermaid
flowchart LR
  subgraph WinAPI["Windows Events (Win32 / WinRT)"]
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
<summary><b>📁 Source Code Layout</b></summary>

```text
dynamic-island/
├── src-tauri/src/
│   ├── lib.rs          # Tauri Core, tray, profiles, diagnostics, IPC commands, log rotation
│   ├── media.rs        # Event-driven GSMTC, multi-sessions, and WIC 128×128 artwork
│   ├── audio.rs        # Core Audio, per-app WASAPI mixer, IPolicyConfig, hardware Mic Mute
│   ├── brightness.rs   # Laptop (\\.\LCD) and external monitor (DDC/CI) brightness control
│   ├── shelf.rs        # Persistent File Shelf, OLE DoDragDrop, ZIP (tar.exe) & LAN HTTP share
│   ├── clipboard.rs    # AddClipboardFormatListener, RAM history for text/screenshots, CF_HDROP
│   ├── kova_ipc.rs     # \\.\pipe\kova-dynamic-island listener & Windows OS theme watcher
│   ├── hover.rs        # Click-through (WS_EX_TRANSPARENT), topbusy, edge-push, DPI & fullscreen
│   ├── devices.rs      # Bluetooth headset battery readout via SetupAPI
│   ├── privacy.rs      # Mic & camera indicators (Registry + live WASAPI capture)
│   ├── power.rs        # RegisterPowerSettingNotification for battery status
│   ├── keyboard.rs     # Keyboard layout & Caps Lock detection
│   ├── hotkeys.rs      # Global RegisterHotKey manager
│   ├── settings.rs     # Preferences, autostart, 30-day history & 7-day heatmap
│   ├── sysinfo.rs      # CPU, RAM, and live network ↓/↑ throughput
│   ├── updater.rs      # Seamless in-place self-updater via WinHttp
│   ├── wic.rs          # Shared WIC helpers and COM RAII guard
│   └── winmsg.rs       # Shared HWND_MESSAGE hidden message loop
└── ui/
    ├── index.html      # 4-tab Split-Deck, satellite pill & 17 hardware HUD views
    ├── island.css      # "Anodized Instrument" design system (Graphite / OLED / Aluminum / Glass)
    ├── spring.js       # 60–240 FPS dt-clamped damped spring engine
    ├── qr.js           # Zero-dependency ISO/IEC 18004 SVG QR encoder
    ├── island.js       # Split-Deck state machine, scrubbing, mixer, QR & Kova toasts
    ├── i18n.js         # Full RU / EN localization dictionary
    ├── settings.html   # Settings Studio v1.0 with Live Preview, Profiles & Diagnostics
    └── settings.js     # Interactive preview physics, hotkey recorder & updater UI
```

</details>

---

## Build from Source

Requires **Node.js 20+** and **Rust** (`stable-x86_64-pc-windows-msvc`).

```bash
git clone https://github.com/raiyaxkrash/dynamic-island.git
cd dynamic-island
npm install

# Run in development mode
npm run dev

# Run JS syntax checks, Clippy, and Rust unit tests
node --check ui/spring.js
node --check ui/qr.js
node --check ui/i18n.js
node --check ui/island.js
node --check ui/settings.js
cargo clippy --manifest-path src-tauri/Cargo.toml --all-targets -- -D warnings
cargo test --manifest-path src-tauri/Cargo.toml

# Build optimized release & NSIS installer
npm run build
```

---

<div align="center">

**[MIT](LICENSE)** License &nbsp;·&nbsp; Built with **Rust + Tauri 2** · Part of the **[Kova](https://github.com/raiyaxkrash/kova)** ecosystem

</div>
