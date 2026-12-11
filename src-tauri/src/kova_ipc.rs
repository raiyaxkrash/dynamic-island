//! Локальная шина экосистемы Kova (`\\.\pipe\kova-dynamic-island`) и событийный наблюдатель
//! светлой/тёмной темы Windows (`AppsUseLightTheme`).
//!
//! Любая локальная утилита (SnapShot, Zapret2 GUI, SwiftTab, Kova) может отправить компактный
//! JSON в именованный канал, чтобы показать живой тост/активность прямо в Dynamic Island.

use std::sync::atomic::{AtomicBool, Ordering};

use serde::{Deserialize, Serialize};
use serde_json::json;
use tauri::AppHandle;
use windows::core::w;
use windows::Win32::Foundation::{CloseHandle, ERROR_PIPE_CONNECTED};
use windows::Win32::Storage::FileSystem::{ReadFile, PIPE_ACCESS_INBOUND};
use windows::Win32::System::Pipes::{
    ConnectNamedPipe, CreateNamedPipeW, DisconnectNamedPipe, PIPE_READMODE_BYTE, PIPE_TYPE_BYTE,
    PIPE_WAIT,
};
use windows::Win32::System::Registry::{
    RegCloseKey, RegNotifyChangeKeyValue, RegOpenKeyExW, HKEY, HKEY_CURRENT_USER, KEY_NOTIFY,
    REG_NOTIFY_CHANGE_LAST_SET,
};

const PIPE_NAME: windows::core::PCWSTR = w!(r"\\.\pipe\kova-dynamic-island");

static PIPE_READY: AtomicBool = AtomicBool::new(false);

#[derive(Serialize, Deserialize, Clone, Debug, PartialEq, Eq)]
pub struct KovaEvent {
    pub source: String,
    pub kind: String,
    pub title: String,
    #[serde(default)]
    pub subtitle: String,
    #[serde(default)]
    pub path: Option<String>,
    #[serde(default)]
    pub thumb: Option<String>,
}

pub fn is_active() -> bool {
    PIPE_READY.load(Ordering::Relaxed)
}

pub fn parse_event(raw: &[u8]) -> Option<KovaEvent> {
    let text = std::str::from_utf8(raw).ok()?.trim();
    if text.is_empty() {
        return None;
    }
    let mut ev: KovaEvent = serde_json::from_str(text).ok()?;
    ev.source = ev.source.trim().chars().take(32).collect();
    ev.kind = ev.kind.trim().chars().take(32).collect();
    ev.title = ev.title.trim().chars().take(120).collect();
    ev.subtitle = ev.subtitle.trim().chars().take(160).collect();
    if ev.title.is_empty() {
        return None;
    }
    Some(ev)
}

/// Запускает слушатель именованного канала `\\.\pipe\kova-dynamic-island`.
pub fn spawn(app: AppHandle) {
    // 1. Слушатель Named Pipe (0% CPU в простое — поток спит в ConnectNamedPipe).
    let pipe_app = app.clone();
    std::thread::spawn(move || unsafe {
        loop {
            let pipe = CreateNamedPipeW(
                PIPE_NAME,
                PIPE_ACCESS_INBOUND,
                PIPE_TYPE_BYTE | PIPE_READMODE_BYTE | PIPE_WAIT,
                4,
                0,
                64 * 1024,
                0,
                None,
            );
            if pipe.is_invalid() {
                PIPE_READY.store(false, Ordering::Relaxed);
                std::thread::sleep(std::time::Duration::from_secs(5));
                continue;
            }
            PIPE_READY.store(true, Ordering::Relaxed);
            let connected = ConnectNamedPipe(pipe, None).is_ok()
                || windows::Win32::Foundation::GetLastError() == ERROR_PIPE_CONNECTED;
            if connected {
                let mut payload = Vec::with_capacity(4096);
                let mut chunk = [0u8; 4096];
                let mut total = 0usize;
                while total < 256 * 1024 {
                    let mut read = 0u32;
                    if ReadFile(pipe, Some(&mut chunk), Some(&mut read), None).is_err() || read == 0 {
                        break;
                    }
                    payload.extend_from_slice(&chunk[..read as usize]);
                    total += read as usize;
                }
                if let Some(ev) = parse_event(&payload) {
                    crate::publish(&pipe_app, "kova-event", json!(ev));
                }
            }
            let _ = DisconnectNamedPipe(pipe);
            let _ = CloseHandle(pipe);
        }
    });

    // 2. Событийный наблюдатель темы Windows (AppsUseLightTheme) без опросов.
    let theme_app = app;
    std::thread::spawn(move || {
        let mut last = crate::settings::system_is_light_theme();
        crate::publish(&theme_app, "system-theme", json!({ "light": last }));
        unsafe {
            let mut key = HKEY::default();
            if RegOpenKeyExW(
                HKEY_CURRENT_USER,
                w!(r"Software\Microsoft\Windows\CurrentVersion\Themes\Personalize"),
                Some(0),
                KEY_NOTIFY,
                &mut key,
            )
            .is_err()
            {
                return;
            }
            loop {
                if RegNotifyChangeKeyValue(key, false, REG_NOTIFY_CHANGE_LAST_SET, None, false).is_err() {
                    break;
                }
                let now = crate::settings::system_is_light_theme();
                if now != last {
                    last = now;
                    crate::publish(&theme_app, "system-theme", json!({ "light": now }));
                }
            }
            let _ = RegCloseKey(key);
        }
    });
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn parses_valid_kova_event_and_rejects_empty() {
        let raw = br#"{"source":"snapshot","kind":"screenshot","title":"SnapShot","subtitle":"1240x720","path":"C:\\img.png"}"#;
        let ev = parse_event(raw).expect("should parse");
        assert_eq!(ev.source, "snapshot");
        assert_eq!(ev.kind, "screenshot");
        assert_eq!(ev.title, "SnapShot");
        assert_eq!(ev.path.as_deref(), Some(r"C:\img.png"));

        assert!(parse_event(br#"{"source":"x","kind":"y","title":"   "}"#).is_none());
        assert!(parse_event(b"not-json").is_none());
    }
}
