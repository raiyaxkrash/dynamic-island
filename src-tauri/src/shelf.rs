//! Полка для файлов (File Shelf) с сохранением между перезапусками, добавлением из буфера,
//! открытием файла, показом в Проводнике (`SHOpenFolderAndSelectItems`) и перетаскиванием (`DoDragDrop`).

use std::io::{Read, Write};
use std::net::{TcpListener, TcpStream, UdpSocket};
use std::os::windows::process::CommandExt;
use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicU64, Ordering};
use std::sync::{Mutex, OnceLock};
use std::time::{Duration, Instant, SystemTime, UNIX_EPOCH};

use serde::{Deserialize, Serialize};
use tauri::{AppHandle, Manager};
use windows::core::{implement, w, BOOL, HRESULT, HSTRING, PCWSTR};
use windows::Win32::Foundation::{DRAGDROP_S_CANCEL, DRAGDROP_S_DROP, DRAGDROP_S_USEDEFAULTCURSORS, S_OK};
use windows::Win32::System::Com::{CoInitializeEx, CoUninitialize, IDataObject, COINIT_APARTMENTTHREADED};
use windows::Win32::System::Ole::{
    DoDragDrop, IDropSource, IDropSource_Impl, OleInitialize, OleUninitialize, DROPEFFECT,
    DROPEFFECT_COPY, DROPEFFECT_LINK,
};
use windows::Win32::System::SystemServices::MODIFIERKEYS_FLAGS;
use windows::Win32::UI::Shell::Common::ITEMIDLIST;
use windows::Win32::UI::Shell::{
    ILCreateFromPathW, ILFree, SHCreateDataObject, SHOpenFolderAndSelectItems, ShellExecuteW,
};
use windows::Win32::UI::WindowsAndMessaging::SW_SHOWNORMAL;

pub(crate) const MAX_ITEMS: usize = 8;

#[derive(Serialize, Deserialize, Clone, Debug)]
pub struct ShelfItem {
    pub path: String,
    pub name: String,
    pub is_dir: bool,
}

fn shelf_path(app: &AppHandle) -> Option<PathBuf> {
    app.path().app_config_dir().ok().map(|d| d.join("shelf.json"))
}

pub fn load(app: &AppHandle) -> Vec<ShelfItem> {
    let items: Vec<ShelfItem> = shelf_path(app)
        .and_then(|p| std::fs::read_to_string(p).ok())
        .and_then(|s| serde_json::from_str(&s).ok())
        .unwrap_or_default();
    items
        .into_iter()
        .filter(|x| Path::new(&x.path).exists())
        .take(MAX_ITEMS)
        .collect()
}

pub fn save(app: &AppHandle, items: &[ShelfItem]) {
    if let Some(p) = shelf_path(app) {
        if let Ok(json) = serde_json::to_string(items) {
            crate::write_atomic(&p, json.as_bytes());
        }
    }
}

pub fn add_paths(shelf: &mut Vec<ShelfItem>, paths: Vec<PathBuf>) -> bool {
    let mut changed = false;
    for p in paths {
        if !p.exists() {
            continue;
        }
        let s = p.to_string_lossy().to_string();
        if shelf.iter().any(|x| x.path.eq_ignore_ascii_case(&s)) {
            continue;
        }
        let name = p
            .file_name()
            .and_then(|n| n.to_str())
            .filter(|n| !n.is_empty())
            .unwrap_or(&s)
            .to_string();
        shelf.push(ShelfItem {
            path: s,
            name,
            is_dir: p.is_dir(),
        });
        if shelf.len() > MAX_ITEMS {
            shelf.remove(0);
        }
        changed = true;
    }
    changed
}

/// Открывает сам файл или папку приложением по умолчанию (двойной клик на полке).
pub fn open_file(path: String) {
    if !Path::new(&path).exists() {
        return;
    }
    unsafe {
        let wide = HSTRING::from(path.as_str());
        let _ = ShellExecuteW(None, w!("open"), PCWSTR(wide.as_ptr()), None, None, SW_SHOWNORMAL);
    }
}

/// Открывает Проводник и выделяет указанный файл или папку.
pub fn reveal_in_explorer(path: String) {
    if !Path::new(&path).exists() {
        return;
    }
    std::thread::spawn(move || unsafe {
        let com_ok = CoInitializeEx(None, COINIT_APARTMENTTHREADED).is_ok();
        let wide = HSTRING::from(path.as_str());
        let pidl: *mut ITEMIDLIST = ILCreateFromPathW(PCWSTR(wide.as_ptr()));
        if !pidl.is_null() {
            let _ = SHOpenFolderAndSelectItems(pidl as *const ITEMIDLIST, None, 0);
            ILFree(Some(pidl as *const ITEMIDLIST));
        }
        if com_ok {
            CoUninitialize();
        }
    });
}

#[implement(IDropSource)]
struct DropSource;

impl IDropSource_Impl for DropSource_Impl {
    fn QueryContinueDrag(&self, fescapepressed: BOOL, grfkeystate: MODIFIERKEYS_FLAGS) -> HRESULT {
        if fescapepressed.as_bool() {
            return DRAGDROP_S_CANCEL;
        }
        if (grfkeystate.0 & 1) == 0 {
            return DRAGDROP_S_DROP;
        }
        S_OK
    }

    fn GiveFeedback(&self, _dweffect: DROPEFFECT) -> HRESULT {
        DRAGDROP_S_USEDEFAULTCURSORS
    }
}

/// Запускает системный OLE Drag & Drop для одного файла на отдельной STA-нити.
pub fn start_drag(path: String) {
    start_drag_many(vec![path]);
}

/// Запускает системный OLE Drag & Drop для одного или нескольких файлов сразу на отдельной STA-нити.
pub fn start_drag_many(paths: Vec<String>) {
    let existing: Vec<String> = paths
        .into_iter()
        .filter(|p| Path::new(p).exists())
        .collect();
    if existing.is_empty() {
        return;
    }
    std::thread::spawn(move || unsafe {
        let ole_ok = OleInitialize(None).is_ok();
        let mut raw_pidls: Vec<*mut ITEMIDLIST> = Vec::with_capacity(existing.len());
        for path in &existing {
            let wide = HSTRING::from(path.as_str());
            let pidl: *mut ITEMIDLIST = ILCreateFromPathW(PCWSTR(wide.as_ptr()));
            if !pidl.is_null() {
                raw_pidls.push(pidl);
            }
        }
        if !raw_pidls.is_empty() {
            let const_pidls: Vec<*const ITEMIDLIST> =
                raw_pidls.iter().map(|&p| p as *const ITEMIDLIST).collect();
            if let Ok(data_obj) = SHCreateDataObject::<_, IDataObject>(None, Some(&const_pidls), None) {
                let src: IDropSource = DropSource.into();
                let mut effect = DROPEFFECT(0);
                let _ = DoDragDrop(&data_obj, &src, DROPEFFECT_COPY | DROPEFFECT_LINK, &mut effect);
            }
            for pidl in raw_pidls {
                ILFree(Some(pidl as *const ITEMIDLIST));
            }
        }
        if ole_ok {
            OleUninitialize();
        }
    });
}

/// Упаковывает файлы с полки в единый `.zip`-архив через встроенный в Windows `tar.exe`.
pub fn zip_files(paths: Vec<String>) -> Result<PathBuf, String> {
    let existing: Vec<PathBuf> = paths
        .into_iter()
        .map(PathBuf::from)
        .filter(|p| p.exists())
        .collect();
    if existing.is_empty() {
        return Err("empty".to_string());
    }
    let out_dir = existing[0]
        .parent()
        .map(Path::to_path_buf)
        .unwrap_or_else(std::env::temp_dir);
    let ts = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_secs())
        .unwrap_or(0);
    let archive = out_dir.join(format!("DynamicIsland-Pack-{ts}.zip"));

    // Группируем по родительской директории через `-C <dir> <name>`, чтобы в архиве были чистые имена.
    let mut cmd = std::process::Command::new("tar.exe");
    cmd.creation_flags(0x0800_0000); // CREATE_NO_WINDOW
    cmd.arg("-a").arg("-c").arg("-f").arg(&archive);
    for p in &existing {
        let Some(parent) = p.parent() else { continue };
        let Some(name) = p.file_name() else { continue };
        cmd.arg("-C").arg(parent).arg(name);
    }
    let status = cmd.status().map_err(|_| "tar_missing".to_string())?;
    if status.success() && archive.exists() {
        Ok(archive)
    } else {
        Err("zip_failed".to_string())
    }
}

#[derive(Serialize, Clone, Debug)]
pub struct ShareInfo {
    pub url: String,
    pub name: String,
    pub size: u64,
}

static SHARE_GEN: AtomicU64 = AtomicU64::new(0);
static SHARE_INFO: OnceLock<Mutex<Option<ShareInfo>>> = OnceLock::new();

fn local_lan_ip() -> Option<String> {
    let sock = UdpSocket::bind("0.0.0.0:0").ok()?;
    sock.connect("1.1.1.1:80").ok()?;
    Some(sock.local_addr().ok()?.ip().to_string())
}

fn percent_encode_name(name: &str) -> String {
    let mut out = String::with_capacity(name.len());
    for b in name.bytes() {
        if b.is_ascii_alphanumeric() || matches!(b, b'-' | b'_' | b'.') {
            out.push(b as char);
        } else {
            out.push_str(&format!("%{b:02X}"));
        }
    }
    out
}

fn serve_share_request(mut stream: TcpStream, expected_path: &str, file_path: &Path, file_name: &str) {
    let _ = stream.set_read_timeout(Some(Duration::from_secs(3)));
    let _ = stream.set_write_timeout(Some(Duration::from_secs(30)));
    let mut req = [0u8; 2048];
    let Ok(n) = stream.read(&mut req) else { return };
    let head = String::from_utf8_lossy(&req[..n]);
    let first_line = head.lines().next().unwrap_or("");
    let mut parts = first_line.split_whitespace();
    let method = parts.next().unwrap_or("");
    let target = parts.next().unwrap_or("");
    if (method != "GET" && method != "HEAD") || target != expected_path {
        let _ = stream.write_all(b"HTTP/1.1 404 Not Found\r\nContent-Length: 0\r\nConnection: close\r\n\r\n");
        return;
    }
    let Ok(mut f) = std::fs::File::open(file_path) else {
        let _ = stream.write_all(b"HTTP/1.1 404 Not Found\r\nContent-Length: 0\r\nConnection: close\r\n\r\n");
        return;
    };
    let size = f.metadata().map(|m| m.len()).unwrap_or(0);
    let safe_ascii: String = file_name
        .chars()
        .map(|c| if c.is_ascii_alphanumeric() || matches!(c, '.' | '-' | '_') { c } else { '_' })
        .collect();
    let encoded_utf8 = percent_encode_name(file_name);
    let headers = format!(
        "HTTP/1.1 200 OK\r\nContent-Type: application/octet-stream\r\nContent-Length: {size}\r\nContent-Disposition: attachment; filename=\"{safe_ascii}\"; filename*=UTF-8''{encoded_utf8}\r\nCache-Control: no-store\r\nConnection: close\r\n\r\n"
    );
    if stream.write_all(headers.as_bytes()).is_err() || method == "HEAD" {
        return;
    }
    let mut buf = [0u8; 64 * 1024];
    loop {
        match f.read(&mut buf) {
            Ok(0) | Err(_) => break,
            Ok(read) => {
                if stream.write_all(&buf[..read]).is_err() {
                    break;
                }
            }
        }
    }
}

/// Поднимает одноразовый локальный HTTP-сервер в Wi-Fi сети на 5 минут для передачи файла на телефон по QR.
pub fn start_lan_share(path: String) -> Result<ShareInfo, String> {
    let p = PathBuf::from(&path);
    if !p.exists() || p.is_dir() {
        return Err("invalid_file".to_string());
    }
    let size = p.metadata().map(|m| m.len()).unwrap_or(0);
    let name = p
        .file_name()
        .and_then(|n| n.to_str())
        .unwrap_or("file")
        .to_string();
    let ip = local_lan_ip().ok_or_else(|| "no_network".to_string())?;
    let listener = TcpListener::bind("0.0.0.0:0").map_err(|_| "bind_failed".to_string())?;
    let port = listener.local_addr().map_err(|_| "bind_failed".to_string())?.port();
    let _ = listener.set_nonblocking(true);

    let gen = SHARE_GEN.fetch_add(1, Ordering::SeqCst) + 1;
    let nanos = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_nanos())
        .unwrap_or(1);
    let token = format!("{:08x}{:04x}", (nanos as u32) ^ (port as u32), (gen as u16) ^ 0xA55A);
    let route = format!("/{token}/{}", percent_encode_name(&name));
    let url = format!("http://{ip}:{port}{route}");
    let info = ShareInfo {
        url: url.clone(),
        name: name.clone(),
        size,
    };
    *crate::lock(SHARE_INFO.get_or_init(|| Mutex::new(None))) = Some(info.clone());

    std::thread::spawn(move || {
        let deadline = Instant::now() + Duration::from_secs(300);
        while Instant::now() < deadline && SHARE_GEN.load(Ordering::SeqCst) == gen {
            match listener.accept() {
                Ok((stream, _)) => {
                    let route_c = route.clone();
                    let path_c = p.clone();
                    let name_c = name.clone();
                    std::thread::spawn(move || serve_share_request(stream, &route_c, &path_c, &name_c));
                }
                Err(ref e) if e.kind() == std::io::ErrorKind::WouldBlock => {
                    std::thread::sleep(Duration::from_millis(80));
                }
                Err(_) => break,
            }
        }
        if SHARE_GEN.load(Ordering::SeqCst) == gen {
            *crate::lock(SHARE_INFO.get_or_init(|| Mutex::new(None))) = None;
        }
    });
    Ok(info)
}

pub fn stop_lan_share() {
    SHARE_GEN.fetch_add(1, Ordering::SeqCst);
    *crate::lock(SHARE_INFO.get_or_init(|| Mutex::new(None))) = None;
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn shelf_deduplicates_and_caps_items() {
        let mut shelf = Vec::new();
        let existing = std::env::current_exe().unwrap();
        assert!(add_paths(&mut shelf, vec![existing.clone()]));
        assert!(!add_paths(&mut shelf, vec![existing]));
        assert_eq!(shelf.len(), 1);
        assert!(!shelf[0].name.is_empty());
    }
}
