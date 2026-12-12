<div align="center">

<img src="assets/banner.png" alt="Dynamic Island for Windows" width="100%">

<br>

<h1>Dynamic Island for Windows</h1>
<p><b>Luxury monolithic OLED Dynamic Island for Windows 10 / 11 built with Rust + Tauri 2</b><br>Adaptive-glow media player, home hub, monitor brightness &amp; WASAPI mixer, File Shelf with ZIP &amp; Wi-Fi QR phone sharing, RAM clipboard, detached satellite timer, and the Kova IPC bus.</p>

[![Release](https://img.shields.io/github/v/release/raiyaxkrash/dynamic-island?style=flat-square&logo=github&label=Release&color=0a84ff)](https://github.com/raiyaxkrash/dynamic-island/releases/latest)
[![Windows](https://img.shields.io/badge/Windows-10%20%7C%2011%20(x64)-1c1c22?style=flat-square&logo=windows&logoColor=white)](https://github.com/raiyaxkrash/dynamic-island/releases/latest)
[![Tauri 2](https://img.shields.io/badge/Tauri-2.0-5ac8fa?style=flat-square&logo=tauri&logoColor=black)](https://tauri.app/)
[![Rust](https://img.shields.io/badge/Rust-Win32%20%2F%20WinRT-DEA584?style=flat-square&logo=rust&logoColor=black)](https://www.rust-lang.org/)
[![License](https://img.shields.io/badge/License-MIT-30d158?style=flat-square)](LICENSE)

<p align="center">
  <a href="README.md">🇷🇺 Русский</a> &nbsp;·&nbsp; <b>🇬🇧 English</b>
</p>

<p align="center">
  <a href="#showcase">Showcase</a> &nbsp;•&nbsp;
  <a href="#features">Features v1.2</a> &nbsp;•&nbsp;
  <a href="#controls">Shortcuts &amp; Gestures</a> &nbsp;•&nbsp;
  <a href="#kova-ipc">Kova Bus</a> &nbsp;•&nbsp;
  <a href="#install">Install</a> &nbsp;•&nbsp;
  <a href="#architecture">Architecture</a>
</p>

<a href="https://github.com/raiyaxkrash/dynamic-island/releases/latest"><img src="https://img.shields.io/badge/⬇_Download_Release-v1.2.0_x64-0A84FF?style=for-the-badge&logoColor=white" alt="Download Release"></a>&nbsp;&nbsp;<a href="https://github.com/raiyaxkrash/kova"><img src="https://img.shields.io/badge/⚡_Install_via-Kova_Launcher-1C1C22?style=for-the-badge" alt="Kova Launcher"></a>

</div>

<br>

<table>
  <tr>
    <td width="25%" valign="top">
      <b>✨ Pure OLED &amp; Adaptive Glow</b><br>
      <sub>Seamless pure-black OLED surface with organic radii and cover-matched border glow, plus light <code>Aluminum</code> and <code>Auto</code> OS theme sync.</sub>
    </td>
    <td width="25%" valign="top">
      <b>⚡ Event-Driven Rust Core</b><br>
      <sub>Zero idle polling: <code>GSMTC</code>, <code>WASAPI</code>, <code>DDC/CI</code>, OS theme/privacy registry, and power notifications wake the UI only on real OS events.</sub>
    </td>
    <td width="25%" valign="top">
      <b>🌊 60–240 FPS Spring Morphing</b><br>
      <sub><code>dt</code>-clamped damped spring physics with 0% idle CPU, <code>WS_EX_TRANSPARENT</code> click-through, and browser tab protection.</sub>
    </td>
    <td width="25%" valign="top">
      <b>🔒 100% Local &amp; Private</b><br>
      <sub>RAM-only clipboard respects password manager flags; Wi-Fi QR file sharing runs strictly on your local LAN with a random token. Zero telemetry.</sub>
    </td>
  </tr>
</table>

---

<a id="showcase"></a>

## Interface Showcase — v1.2

<table>
  <tr>
    <td width="50%" align="center" valign="top">
      <img src="assets/screenshots/music.png" alt="OLED Media Player" width="100%">
      <br>
      <b>Media · Pure OLED &amp; Live Equalizer</b><br>
      <sub>60×60 album artwork with stale-thumbnail protection, 5-bar cover-tinted equalizer, hover timecode scrubbing, and multi-session switching (<code>1/2 ▾</code>).</sub>
    </td>
    <td width="50%" align="center" valign="top">
      <img src="assets/screenshots/home.png" alt="Home Hub and Pomodoro" width="100%">
      <br>
      <b>Home Hub · System Telemetry &amp; Focus</b><br>
      <sub>Clock, date, Pomodoro counter, CPU/RAM/network bars, battery status, quick chips for Shelf/Clips/Audio, and ring timer with custom end actions.</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" align="center" valign="top">
      <img src="assets/screenshots/audio.png" alt="Audio Output, Brightness & WASAPI Mixer" width="100%">
      <br>
      <b>Audio · Monitor Brightness &amp; WASAPI Mixer</b><br>
      <sub>Smooth master volume and display brightness (<code>LCD / DDC-CI</code>) bars, 1-click output switching (<code>IPolicyConfig</code>), and built-in per-app mixer.</sub>
    </td>
    <td width="50%" align="center" valign="top">
      <img src="assets/screenshots/shelf.png" alt="File Shelf with ZIP and QR" width="100%">
      <br>
      <b>File Shelf · Drag &amp; Drop, ZIP &amp; QR</b><br>
      <sub>Drop files onto the island, paste from clipboard, drag all out at once, pack into a <code>ZIP</code> archive, or beam straight to your phone via <code>QR</code>.</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" align="center" valign="top">
      <img src="assets/screenshots/qr.png" alt="Local Wi-Fi QR Sharing" width="100%">
      <br>
      <b>Instant QR for Files &amp; Clipboard</b><br>
      <sub>Click <code>QR</code> on any shelf file (5-minute local Wi-Fi HTTP server) or any clipboard link/text to show a zero-dependency SVG QR right inside the island.</sub>
    </td>
    <td width="50%" align="center" valign="top">
      <img src="assets/screenshots/mini.png" alt="Collapsed Mini Player & Satellite Timer" width="100%">
      <br>
      <b>Mini Player, Satellite Pill &amp; Privacy</b><br>
      <sub>When music and a timer run simultaneously, the countdown detaches into an OLED satellite pill on the right alongside floating mic/camera LEDs.</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" align="center" valign="top">
      <img src="assets/screenshots/clips.png" alt="RAM Clipboard with Pin & QR" width="100%">
      <br>
      <b>RAM Clipboard with Pinning &amp; QR</b><br>
      <sub>Last 6 texts and screenshots strictly in RAM: pin favorites, drag PNG screenshots straight into chats, or send links to your phone via <code>QR</code>.</sub>
    </td>
    <td width="50%" align="center" valign="top">
      <img src="assets/screenshots/aluminum.png" alt="Light Aluminum Theme" width="100%">
      <br>
      <b>Light "Aluminum" &amp; Auto Windows Theme</b><br>
      <sub>5 materials: <code>OLED</code>, <code>Graphite</code>, <code>Aluminum</code>, <code>Auto</code> (tracks Windows light/dark theme live), and translucent <code>Glass</code>.</sub>
    </td>
  </tr>
</table>

<details>
<summary><b>⚙️ Settings Studio v1.2 (Live OLED Spring Preview, Quick Profiles &amp; Diagnostics)</b></summary>
<br>
<div align="center">
  <img src="assets/screenshots/settings.png" alt="Dynamic Island Settings Studio v1.2" width="440">
  <p><sub>Interactive OLED island preview inside Settings (click to feel spring presets), 8 signature accent swatches, 3 one-click profiles (<code>Studio</code> / <code>Minimal</code> / <code>Gamer</code>), top-edge push browser guard, hotkey recorder, and live module diagnostics.</sub></p>
</div>
</details>

---

<a id="features"></a>

## Features in v1.2

### Minimal home screen

Click the four squares in the player to open Timer, Clipboard, Shelf and Sound. Click the clock for system activity, the battery for device charge levels or the small cover to return to the player.

Under **Settings → Appearance → Quick actions**, click a shortcut to replace it. Choosing an action already on the panel swaps the two shortcuts. Appearance also lets you switch back to Classic and disable the temporary volume slider that appears when scrolling over the player.

After removing a file or clearing the shelf, you have six seconds to undo the change. The files stay on disk.


### 1. Luxury Media Player & Accurate Artwork
- **Monolithic OLED aesthetic:** seamless pure-black surface with generous `30–38px` radii, `60×60` artwork, 5-bar equalizer, and open borderless transport controls.
- **Zero stale album covers:** FNV-1a raw-byte hashing and delayed GSMTC re-checks prevent browsers and Spotify from getting stuck on the previous track's cover.
- **Scrubbing & gestures:** hover timecode bubble on the progress track, ±5s mousewheel seeking, multi-session switching (`1/2 ▾`), and two-finger swipe track skipping.

### 2. Audio, Monitor Brightness & Privacy
- **Unified audio panel:** smooth volume and display brightness (`\\.\LCD` + `DDC/CI`) bars, 1-click output device switching (`IPolicyConfig`), and a per-app `WASAPI` mixer.
- **Clean micro-HUDs:** volume, brightness, charging, keyboard layout, `Caps Lock`, Bluetooth headset battery readout, and hardware Mic Mute (`Ctrl+Alt+N`).
- **Privacy indicators:** floating glowing mic & camera dots driven by Windows Registry notifications and active `WASAPI` capture sessions.

### 3. File Shelf, ZIP Packing, Wi-Fi QR & RAM Clipboard
- **Two-way native OLE Drag & Drop:** drop files straight onto the collapsed island, paste from clipboard, drag all files out at once, or pack into a `ZIP` archive (`tar.exe`).
- **Built-in QR (ISO/IEC 18004):** click `QR` on any shelf file (ephemeral 5-minute LAN HTTP server) or any clipboard URL/text for instant phone transfer.
- **RAM-only clipboard:** last 6 texts and PNG screenshots with pinning — never touches disk and automatically ignores password managers.

### 4. Satellite Timer, Pomodoro & Browser Tab Guard
- **Detached satellite pill:** running music and a timer together splits the countdown into a sleek OLED pill next to the mini-player.
- **Timer end actions:** choose between soft chime, silent completion, or putting your PC to sleep.
- **Browser tab protection:** maximized-window `sliver` shows dwell fill progress, and optional **Top-edge push (`y = 0`)** expands only when pushing the cursor into the very top screen edge.

---

<a id="controls"></a>

## Shortcuts & Gestures

| Action | Shortcut or Gesture |
| :--- | :--- |
| **Expand / pin island** | <kbd>Ctrl</kbd> + <kbd>Alt</kbd> + <kbd>I</kbd> *(customizable)* or hover |
| **Start Pomodoro / pause timer** | <kbd>Ctrl</kbd> + <kbd>Alt</kbd> + <kbd>T</kbd> *(customizable)* |
| **Toggle Capsule Only mode** | <kbd>Ctrl</kbd> + <kbd>Alt</kbd> + <kbd>M</kbd> *(customizable)* |
| **Toggle Hardware Mic Mute** | <kbd>Ctrl</kbd> + <kbd>Alt</kbd> + <kbd>N</kbd> *(customizable)* |
| **Volume / Monitor brightness** | **Scroll wheel** / <kbd>Shift</kbd> + **scroll wheel** over island |
| **Mute system audio** | **Middle-click** the island |
| **Seek ±5s** | **Scroll wheel** over the media progress bar |
| **Next / previous track** | Two-finger horizontal **touchpad swipe** or transport buttons |
| **Play / pause** | Double-click the title or press play/pause. Click the large cover to collapse in Minimal mode |
| **Collapse / close QR overlay** | <kbd>Esc</kbd> |

---

<a id="kova-ipc"></a>

## Kova Ecosystem Bus (`\\.\pipe\kova-dynamic-island`)

Dynamic Island listens on a local Windows Named Pipe (0% idle CPU) so companion utilities (**SnapShot**, **Zapret2 GUI**, **Kova**, or custom scripts) can surface live OLED toasts with preview thumbnail, Folder button, and drag-out file support:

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
<summary><b>📁 Source Code Layout</b></summary>

```text
dynamic-island/
├── src-tauri/src/
│   ├── lib.rs          # Tauri Core, tray, profiles, diagnostics, IPC commands, log rotation
│   ├── media.rs        # Event-driven GSMTC, multi-sessions, WIC 128×128 & stale-cover guard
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
│   ├── settings.rs     # Preferences, autostart & 30-day Pomodoro history
│   ├── sysinfo.rs      # CPU, RAM, and live network ↓/↑ throughput
│   ├── updater.rs      # Seamless in-place self-updater via WinHttp
│   ├── wic.rs          # Shared WIC helpers and COM RAII guard
│   └── winmsg.rs       # Shared HWND_MESSAGE hidden message loop
└── ui/
    ├── index.html      # Monolithic OLED island, satellite pill, panels & micro-HUD views
    ├── island.css      # Luxury themes (OLED / Graphite / Aluminum / Glass) & adaptive glow
    ├── spring.js       # 60–240 FPS dt-clamped damped spring engine
    ├── qr.js           # Zero-dependency ISO/IEC 18004 SVG QR encoder
    ├── island.js       # Shape-shifting state machine, scrubbing, mixer, QR & Kova toasts
    ├── i18n.js         # Full RU / EN localization dictionary
    ├── settings.html   # Settings Studio v1.2 with Live OLED Preview, Profiles & Diagnostics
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
