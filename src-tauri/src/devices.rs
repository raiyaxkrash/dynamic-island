//! Монитор заряда периферийных устройств:
//! - Bluetooth Classic / BLE (`DEVPKEY_Bluetooth_Battery`) с дедупликацией сервисов
//! - 2.4 ГГц мыши и периферия Compx / Areson (`VID_25A7`) по HID (`0xFF02` + `0xFF01`)
//! - Стандартный HID Battery (`UsagePage 0x06 / Usage 0x20`)
//!
//! Для спящих беспроводных мышей сохраняет последний валидный замер в кэше, пока ресивер подключён.

use std::collections::{BTreeMap, HashMap, HashSet};
use std::sync::{Mutex, OnceLock};
use std::time::{Duration, Instant};

use serde::Serialize;
use serde_json::json;
use tauri::{AppHandle, Manager};
use windows::core::{GUID, HSTRING, PCWSTR};
use windows::Win32::Devices::DeviceAndDriverInstallation::{
    SetupDiDestroyDeviceInfoList, SetupDiEnumDeviceInfo, SetupDiEnumDeviceInterfaces, SetupDiGetClassDevsW,
    SetupDiGetDeviceInstanceIdW, SetupDiGetDeviceInterfaceDetailW, SetupDiGetDevicePropertyW,
    SetupDiGetDeviceRegistryPropertyW, DIGCF_ALLCLASSES, DIGCF_DEVICEINTERFACE, DIGCF_PRESENT,
    SETUP_DI_REGISTRY_PROPERTY, SPDRP_CLASS, SPDRP_DEVICEDESC, SPDRP_FRIENDLYNAME,
    SP_DEVICE_INTERFACE_DATA, SP_DEVICE_INTERFACE_DETAIL_DATA_W, SP_DEVINFO_DATA,
};
use windows::Win32::Devices::HumanInterfaceDevice::{
    HidD_FreePreparsedData, HidD_GetAttributes, HidD_GetFeature, HidD_GetHidGuid, HidD_GetInputReport,
    HidD_GetManufacturerString, HidD_GetPreparsedData, HidD_GetProductString, HidD_SetFeature,
    HidP_GetCaps, HidP_GetValueCaps, HidP_Input, HidP_Feature, HIDD_ATTRIBUTES, HIDP_CAPS,
    HIDP_VALUE_CAPS, PHIDP_PREPARSED_DATA,
};
use windows::Win32::Devices::Properties::DEVPROPTYPE;
use windows::Win32::Foundation::{
    CloseHandle, DEVPROPKEY, GENERIC_READ, GENERIC_WRITE, HANDLE, INVALID_HANDLE_VALUE, WAIT_OBJECT_0,
};
use windows::Win32::Storage::FileSystem::{
    CreateFileW, ReadFile, FILE_ATTRIBUTE_NORMAL, FILE_FLAG_OVERLAPPED, FILE_SHARE_READ, FILE_SHARE_WRITE,
    OPEN_EXISTING,
};
use windows::Win32::System::IO::{CancelIoEx, GetOverlappedResult, OVERLAPPED};
use windows::Win32::System::Threading::{CreateEventW, WaitForSingleObject};

use crate::{publish, Shared};

const BATTERY: DEVPROPKEY = DEVPROPKEY {
    fmtid: GUID::from_u128(0x104ea319_6ee2_4701_bd47_8ddbf425bbe5),
    pid: 2,
};

#[derive(Serialize, Clone, Debug, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct DeviceBattery {
    pub id: String,
    pub name: String,
    pub kind: String,
    pub bus: String,
    pub percent: u8,
    pub charging: bool,
    pub cached: bool,
    pub age_secs: u64,
}

#[derive(Clone, Debug)]
struct CachedReading {
    name: String,
    kind: String,
    bus: String,
    percent: u8,
    charging: bool,
    updated_at: Instant,
}

static HID_CACHE: OnceLock<Mutex<HashMap<String, CachedReading>>> = OnceLock::new();

fn hid_cache() -> &'static Mutex<HashMap<String, CachedReading>> {
    HID_CACHE.get_or_init(|| Mutex::new(HashMap::new()))
}

fn utf16_from_bytes(buf: &[u8]) -> String {
    let wide: Vec<u16> = buf
        .as_chunks::<2>()
        .0
        .iter()
        .map(|&c| u16::from_le_bytes(c))
        .take_while(|&c| c != 0)
        .collect();
    String::from_utf16_lossy(&wide).trim().to_string()
}

fn utf16_from_words(buf: &[u16]) -> String {
    let end = buf.iter().position(|&c| c == 0).unwrap_or(buf.len());
    String::from_utf16_lossy(&buf[..end]).trim().to_string()
}

unsafe fn reg_prop(set: windows::Win32::Devices::DeviceAndDriverInstallation::HDEVINFO, info: &SP_DEVINFO_DATA, prop: SETUP_DI_REGISTRY_PROPERTY) -> Option<String> {
    let mut buf = [0u8; 512];
    SetupDiGetDeviceRegistryPropertyW(set, info, prop, None, Some(&mut buf), None).ok()?;
    let s = utf16_from_bytes(&buf);
    (!s.is_empty()).then_some(s)
}

unsafe fn instance_id(set: windows::Win32::Devices::DeviceAndDriverInstallation::HDEVINFO, info: &SP_DEVINFO_DATA) -> String {
    let mut buf = [0u16; 256];
    if SetupDiGetDeviceInstanceIdW(set, info, Some(&mut buf), None).is_ok() {
        utf16_from_words(&buf)
    } else {
        String::new()
    }
}

fn clean_bt_name(raw: &str) -> String {
    let mut s = raw.trim().to_string();
    for suffix in [
        " Hands-Free AG",
        " Hands-Free HF Audio",
        " Hands-Free HF",
        " Hands-Free",
        " A2DP SNK",
        " Stereo",
        " Avrcp Transport",
        " Transport",
    ] {
        if s.len() > suffix.len() && s.to_lowercase().ends_with(&suffix.to_lowercase()) {
            s.truncate(s.len() - suffix.len());
            s = s.trim().to_string();
        }
    }
    if s.starts_with("Транспорт AVRCP ") {
        s = s.trim_start_matches("Транспорт AVRCP ").trim().to_string();
    }
    s
}

fn extract_bt_key(inst: &str, clean_name: &str) -> String {
    let up = inst.to_ascii_uppercase();
    if let Some(pos) = up.find("DEV_") {
        let rest = &up[pos + 4..];
        let mac: String = rest.chars().take_while(|c| c.is_ascii_hexdigit()).collect();
        if mac.len() == 12 {
            return format!("bt:{mac}");
        }
    }
    for part in up.split(['\\', '_', '&']) {
        if part.len() == 12 && part.chars().all(|c| c.is_ascii_hexdigit()) {
            return format!("bt:{part}");
        }
    }
    format!("bt:{}", clean_name.to_lowercase())
}

fn classify_kind(name: &str, dev_class: &str) -> &'static str {
    let n = name.to_lowercase();
    let c = dev_class.to_lowercase();
    if n.contains("mouse") || n.contains("мышь") || c == "mouse" {
        "mouse"
    } else if n.contains("keyboard") || n.contains("клавиатур") || c == "keyboard" {
        "keyboard"
    } else if n.contains("xbox")
        || n.contains("dualsense")
        || n.contains("dualshock")
        || n.contains("controller")
        || n.contains("gamepad")
        || n.contains("геймпад")
        || c == "xboxcomposite"
    {
        "gamepad"
    } else if n.contains("станция") || n.contains("speaker") || n.contains("колонк") || n.contains("soundbar") {
        "speakers"
    } else if n.contains("hands-free") || n.contains("headset") || n.contains("гарнитур") || n.contains("a500") {
        "headset"
    } else if n.contains("pods")
        || n.contains("buds")
        || n.contains("headphone")
        || n.contains("наушник")
        || n.contains("wh-")
        || n.contains("wf-")
        || c == "media"
    {
        "headphones"
    } else {
        "device"
    }
}

/// Ищет среди подключённых устройств то, чьё имя совпадает с `name`, и у которого есть заряд.
pub fn bluetooth_battery(name: &str) -> Option<u8> {
    let want = name.to_lowercase();
    if want.is_empty() {
        return None;
    }
    collect_bluetooth()
        .into_iter()
        .find(|d| {
            let dn = d.name.to_lowercase();
            dn.contains(&want) || want.contains(&dn)
        })
        .map(|d| d.percent)
}

fn collect_bluetooth() -> Vec<DeviceBattery> {
    let mut map: BTreeMap<String, DeviceBattery> = BTreeMap::new();
    unsafe {
        let Ok(set) = SetupDiGetClassDevsW(None, None, None, DIGCF_PRESENT | DIGCF_ALLCLASSES) else {
            return Vec::new();
        };
        let mut i = 0u32;
        loop {
            let mut info = SP_DEVINFO_DATA {
                cbSize: std::mem::size_of::<SP_DEVINFO_DATA>() as u32,
                ..Default::default()
            };
            if SetupDiEnumDeviceInfo(set, i, &mut info).is_err() {
                break;
            }
            i += 1;

            let mut ty = DEVPROPTYPE::default();
            let mut level = [0u8; 4];
            if SetupDiGetDevicePropertyW(set, &info, &BATTERY, &mut ty, Some(&mut level), None, 0).is_err() {
                continue;
            }
            if level[0] > 100 {
                continue;
            }
            let raw_name = reg_prop(set, &info, SPDRP_FRIENDLYNAME)
                .or_else(|| reg_prop(set, &info, SPDRP_DEVICEDESC))
                .unwrap_or_default();
            if raw_name.is_empty() {
                continue;
            }
            let dev_class = reg_prop(set, &info, SPDRP_CLASS).unwrap_or_default();
            let inst = instance_id(set, &info);
            let clean = clean_bt_name(&raw_name);
            let key = extract_bt_key(&inst, &clean);
            let bus = if inst.to_ascii_uppercase().contains("BTHLE") { "BLE" } else { "BT" };
            let kind = classify_kind(&raw_name, &dev_class);

            map.entry(key.clone())
                .and_modify(|existing| {
                    // Предпочитаем более чистое (короткое) имя и более точный тип устройства.
                    if clean.len() < existing.name.len() && !clean.is_empty() {
                        existing.name = clean.clone();
                    }
                    if existing.kind == "device" && kind != "device" {
                        existing.kind = kind.to_string();
                    }
                    existing.percent = level[0];
                })
                .or_insert_with(|| DeviceBattery {
                    id: key,
                    name: if clean.is_empty() { raw_name } else { clean },
                    kind: kind.to_string(),
                    bus: bus.to_string(),
                    percent: level[0],
                    charging: false,
                    cached: false,
                    age_secs: 0,
                });
        }
        let _ = SetupDiDestroyDeviceInfoList(set);
    }
    map.into_values().collect()
}

struct HidInterface {
    path: String,
    vid: u16,
    pid: u16,
    manufacturer: String,
    product: String,
    caps: HIDP_CAPS,
    has_std_batt: bool,
    std_batt_report_id: u8,
    std_batt_is_feature: bool,
    std_batt_max: i32,
}

unsafe fn open_hid(path: &str, access: u32, overlapped: bool) -> Option<HANDLE> {
    let wide = HSTRING::from(path);
    let flags = if overlapped { FILE_FLAG_OVERLAPPED } else { FILE_ATTRIBUTE_NORMAL };
    let h = CreateFileW(
        PCWSTR(wide.as_ptr()),
        access,
        FILE_SHARE_READ | FILE_SHARE_WRITE,
        None,
        OPEN_EXISTING,
        flags,
        None,
    )
    .ok()?;
    if h == INVALID_HANDLE_VALUE {
        None
    } else {
        Some(h)
    }
}

unsafe fn inspect_std_battery(ppd: PHIDP_PREPARSED_DATA, caps: &HIDP_CAPS) -> Option<(u8, bool, i32)> {
    for (report_type, count, is_feat) in [
        (HidP_Feature, caps.NumberFeatureValueCaps, true),
        (HidP_Input, caps.NumberInputValueCaps, false),
    ] {
        if count == 0 {
            continue;
        }
        let mut vc = vec![HIDP_VALUE_CAPS::default(); count as usize];
        let mut len = count;
        if HidP_GetValueCaps(report_type, vc.as_mut_ptr(), &mut len, ppd).is_ok() {
            for cap in &vc[..len as usize] {
                let u = cap.Anonymous.NotRange.Usage;
                // 0x06/0x20: Generic Device Controls -> Battery Strength
                // 0x85/0x65..0x66: Battery System -> RelativeStateOfCharge / AbsoluteStateOfCharge
                let is_batt = (cap.UsagePage == 0x06 && u == 0x20)
                    || (cap.UsagePage == 0x85 && (u == 0x65 || u == 0x66));
                if is_batt {
                    let max_v = if cap.LogicalMax > 0 { cap.LogicalMax } else { 100 };
                    return Some((cap.ReportID, is_feat, max_v));
                }
            }
        }
    }
    None
}

fn enumerate_hid() -> Vec<HidInterface> {
    let mut out = Vec::new();
    unsafe {
        let guid = HidD_GetHidGuid();
        let Ok(set) = SetupDiGetClassDevsW(Some(&guid), None, None, DIGCF_PRESENT | DIGCF_DEVICEINTERFACE) else {
            return out;
        };
        let mut i = 0u32;
        loop {
            let mut ifd = SP_DEVICE_INTERFACE_DATA {
                cbSize: std::mem::size_of::<SP_DEVICE_INTERFACE_DATA>() as u32,
                ..Default::default()
            };
            if SetupDiEnumDeviceInterfaces(set, None, &guid, i, &mut ifd).is_err() {
                break;
            }
            i += 1;

            let mut req = 0u32;
            let _ = SetupDiGetDeviceInterfaceDetailW(set, &ifd, None, 0, Some(&mut req), None);
            if !(8..=4096).contains(&req) {
                continue;
            }
            let mut buf = vec![0u8; req as usize];
            let detail = buf.as_mut_ptr() as *mut SP_DEVICE_INTERFACE_DETAIL_DATA_W;
            (*detail).cbSize = std::mem::size_of::<SP_DEVICE_INTERFACE_DETAIL_DATA_W>() as u32;
            if SetupDiGetDeviceInterfaceDetailW(set, &ifd, Some(detail), req, None, None).is_err() {
                continue;
            }
            let path_ptr = (*detail).DevicePath.as_ptr();
            let mut plen = 0usize;
            while *path_ptr.add(plen) != 0 {
                plen += 1;
            }
            let path = String::from_utf16_lossy(std::slice::from_raw_parts(path_ptr, plen));
            if path.to_ascii_lowercase().contains("syn1b8b") {
                continue;
            }

            let Some(h) = open_hid(&path, 0, false) else {
                continue;
            };
            let mut attr = HIDD_ATTRIBUTES {
                Size: std::mem::size_of::<HIDD_ATTRIBUTES>() as u32,
                ..Default::default()
            };
            let got_attr = HidD_GetAttributes(h, &mut attr);
            let mut m_buf = [0u16; 128];
            let mut p_buf = [0u16; 128];
            let mfr = if HidD_GetManufacturerString(h, m_buf.as_mut_ptr() as _, (m_buf.len() * 2) as u32) {
                utf16_from_words(&m_buf)
            } else {
                String::new()
            };
            let prod = if HidD_GetProductString(h, p_buf.as_mut_ptr() as _, (p_buf.len() * 2) as u32) {
                utf16_from_words(&p_buf)
            } else {
                String::new()
            };

            let mut ppd = PHIDP_PREPARSED_DATA::default();
            let mut caps = HIDP_CAPS::default();
            let mut std_batt = None;
            if HidD_GetPreparsedData(h, &mut ppd) {
                let _ = HidP_GetCaps(ppd, &mut caps);
                std_batt = inspect_std_battery(ppd, &caps);
                let _ = HidD_FreePreparsedData(ppd);
            }
            let _ = CloseHandle(h);

            if !got_attr {
                continue;
            }
            out.push(HidInterface {
                path,
                vid: attr.VendorID,
                pid: attr.ProductID,
                manufacturer: mfr,
                product: prod,
                caps,
                has_std_batt: std_batt.is_some(),
                std_batt_report_id: std_batt.map(|x| x.0).unwrap_or(0),
                std_batt_is_feature: std_batt.map(|x| x.1).unwrap_or(false),
                std_batt_max: std_batt.map(|x| x.2).unwrap_or(100),
            });
        }
        let _ = SetupDiDestroyDeviceInfoList(set);
    }
    out
}

/// Чтение заряда 2.4G-мышей на базе Compx / Areson (`VID_25A7`):
/// SetFeature `08 04 ... 49` на `0xFF02` + Overlapped `ReadFile` на `0xFF01`.
fn query_compx_25a7(p_in: &str, p_feat: &str, in_len: usize) -> Option<(u8, bool)> {
    if in_len < 17 {
        return None;
    }
    unsafe {
        let h_in = open_hid(p_in, GENERIC_READ.0 | GENERIC_WRITE.0, true)?;
        let Some(h_feat) = open_hid(p_feat, GENERIC_READ.0 | GENERIC_WRITE.0, false) else {
            let _ = CloseHandle(h_in);
            return None;
        };
        let Ok(ev) = CreateEventW(None, true, false, None) else {
            let _ = CloseHandle(h_in);
            let _ = CloseHandle(h_feat);
            return None;
        };

        let mut ov = OVERLAPPED {
            hEvent: ev,
            ..Default::default()
        };
        let mut rbuf = vec![0u8; in_len];
        let mut got = 0u32;
        let _ = ReadFile(h_in, Some(&mut rbuf), Some(&mut got), Some(&mut ov));

        let mut result = None;
        let mut req = [0u8; 17];
        req[0] = 0x08;
        req[1] = 0x04;
        req[16] = 0x49;
        if HidD_SetFeature(h_feat, req.as_ptr() as _, 17) && WaitForSingleObject(ev, 260) == WAIT_OBJECT_0 {
            if GetOverlappedResult(h_in, &ov, &mut got, false).is_ok() && got >= 17 {
                let sum: u8 = rbuf[..16].iter().fold(0u8, |a, &b| a.wrapping_add(b));
                let expected = 0x55u8.wrapping_sub(sum);
                if rbuf[0] == 0x09 && rbuf[1] == 0x04 && rbuf[16] == expected && rbuf[6] <= 100 {
                    result = Some((rbuf[6], rbuf[7] != 0));
                }
            }
        } else {
            let _ = CancelIoEx(h_in, Some(&ov));
        }

        let _ = CloseHandle(ev);
        let _ = CloseHandle(h_in);
        let _ = CloseHandle(h_feat);
        result
    }
}

fn query_std_hid_battery(iface: &HidInterface) -> Option<u8> {
    let rlen = if iface.std_batt_is_feature {
        iface.caps.FeatureReportByteLength as usize
    } else {
        iface.caps.InputReportByteLength as usize
    };
    if rlen < 2 {
        return None;
    }
    unsafe {
        let h = open_hid(&iface.path, GENERIC_READ.0, false)
            .or_else(|| open_hid(&iface.path, 0, false))?;
        let mut buf = vec![0u8; rlen];
        buf[0] = iface.std_batt_report_id;
        let ok = if iface.std_batt_is_feature {
            HidD_GetFeature(h, buf.as_mut_ptr() as _, rlen as u32)
        } else {
            HidD_GetInputReport(h, buf.as_mut_ptr() as _, rlen as u32)
        };
        let _ = CloseHandle(h);
        if !ok {
            return None;
        }
        let raw = buf[1] as i32;
        if raw < 0 {
            return None;
        }
        let max_v = iface.std_batt_max.max(1);
        let pct = ((raw as f64 / max_v as f64) * 100.0).round().clamp(0.0, 100.0) as u8;
        Some(pct)
    }
}

fn pretty_hid_name(vid: u16, mfr: &str, prod: &str, kind: &str) -> String {
    let p = prod.trim();
    if vid == 0x25a7 && (p.is_empty() || p.eq_ignore_ascii_case("2.4G Wireless Receiver")) {
        return if mfr.is_empty() {
            "Мышь 2.4G".to_string()
        } else {
            format!("Мышь ({mfr} 2.4G)")
        };
    }
    if !p.is_empty() {
        return p.to_string();
    }
    match kind {
        "mouse" => format!("Mouse ({vid:04X})"),
        "keyboard" => format!("Keyboard ({vid:04X})"),
        "gamepad" => format!("Gamepad ({vid:04X})"),
        _ => format!("HID ({vid:04X})"),
    }
}

fn collect_hid(query_hw: bool) -> Vec<DeviceBattery> {
    let ifaces = enumerate_hid();
    let mut by_dev: BTreeMap<(u16, u16), Vec<&HidInterface>> = BTreeMap::new();
    for iface in &ifaces {
        by_dev.entry((iface.vid, iface.pid)).or_default().push(iface);
    }

    let mut present_keys = HashSet::new();
    let mut results = Vec::new();
    let mut cache = crate::lock(hid_cache());

    for ((vid, pid), list) in by_dev {
        let mfr = list.iter().find(|x| !x.manufacturer.is_empty()).map(|x| x.manufacturer.as_str()).unwrap_or("");
        let prod = list.iter().find(|x| !x.product.is_empty()).map(|x| x.product.as_str()).unwrap_or("");

        // 1. Compx / Areson 2.4G (VID_25A7)
        if vid == 0x25a7 {
            let p_in = list.iter().find(|x| x.caps.UsagePage == 0xFF01 && x.caps.InputReportByteLength >= 17);
            let p_feat = list.iter().find(|x| x.caps.UsagePage == 0xFF02 && x.caps.FeatureReportByteLength == 17);
            if let (Some(i_in), Some(i_feat)) = (p_in, p_feat) {
                let key = format!("hid:{vid:04x}:{pid:04x}");
                present_keys.insert(key.clone());
                let name = pretty_hid_name(vid, mfr, prod, "mouse");
                let live = if query_hw {
                    query_compx_25a7(&i_in.path, &i_feat.path, i_in.caps.InputReportByteLength as usize)
                } else {
                    None
                };

                if let Some((pct, chg)) = live {
                    cache.insert(
                        key.clone(),
                        CachedReading {
                            name: name.clone(),
                            kind: "mouse".to_string(),
                            bus: "2.4G".to_string(),
                            percent: pct,
                            charging: chg,
                            updated_at: Instant::now(),
                        },
                    );
                    results.push(DeviceBattery {
                        id: key,
                        name,
                        kind: "mouse".to_string(),
                        bus: "2.4G".to_string(),
                        percent: pct,
                        charging: chg,
                        cached: false,
                        age_secs: 0,
                    });
                } else if let Some(prev) = cache.get(&key) {
                    results.push(DeviceBattery {
                        id: key,
                        name: prev.name.clone(),
                        kind: prev.kind.clone(),
                        bus: prev.bus.clone(),
                        percent: prev.percent,
                        charging: prev.charging,
                        cached: true,
                        age_secs: prev.updated_at.elapsed().as_secs(),
                    });
                }
                continue;
            }
        }

        // 2. Стандартный HID Battery Strength (геймпады, клавиатуры, прочие мыши)
        if let Some(std_iface) = list.iter().find(|x| x.has_std_batt) {
            let key = format!("hidstd:{vid:04x}:{pid:04x}");
            present_keys.insert(key.clone());
            let kind = if list.iter().any(|x| x.caps.UsagePage == 0x01 && x.caps.Usage == 0x02) {
                "mouse"
            } else if list.iter().any(|x| x.caps.UsagePage == 0x01 && x.caps.Usage == 0x06) {
                "keyboard"
            } else if list.iter().any(|x| x.caps.UsagePage == 0x01 && (x.caps.Usage == 0x04 || x.caps.Usage == 0x05)) {
                "gamepad"
            } else {
                classify_kind(prod, "")
            };
            let name = pretty_hid_name(vid, mfr, prod, kind);
            let live = if query_hw { query_std_hid_battery(std_iface) } else { None };
            if let Some(pct) = live {
                cache.insert(
                    key.clone(),
                    CachedReading {
                        name: name.clone(),
                        kind: kind.to_string(),
                        bus: "HID".to_string(),
                        percent: pct,
                        charging: false,
                        updated_at: Instant::now(),
                    },
                );
                results.push(DeviceBattery {
                    id: key,
                    name,
                    kind: kind.to_string(),
                    bus: "HID".to_string(),
                    percent: pct,
                    charging: false,
                    cached: false,
                    age_secs: 0,
                });
            } else if let Some(prev) = cache.get(&key) {
                results.push(DeviceBattery {
                    id: key,
                    name: prev.name.clone(),
                    kind: prev.kind.clone(),
                    bus: prev.bus.clone(),
                    percent: prev.percent,
                    charging: prev.charging,
                    cached: true,
                    age_secs: prev.updated_at.elapsed().as_secs(),
                });
            }
        }
    }

    // Удаляем из кэша отключённые донглы
    cache.retain(|k, _| present_keys.contains(k));
    results
}

pub fn list_all(query_hid: bool) -> Vec<DeviceBattery> {
    let mut all = collect_hid(query_hid);
    all.extend(collect_bluetooth());
    // Сначала устройства с низким зарядом (или живые перед кэшем), далее по алфавиту.
    all.sort_by(|a, b| a.percent.cmp(&b.percent).then_with(|| a.name.cmp(&b.name)));
    all
}

pub fn spawn(app: AppHandle) {
    std::thread::spawn(move || {
        let mut last_snapshot: Option<Vec<(String, u8, bool, bool)>> = None;
        let mut last_hid_poll = Instant::now() - Duration::from_secs(120);
        let mut known_usb_count = 0usize;

        loop {
            let enabled = crate::lock(&app.state::<Shared>().settings).devices;
            if enabled {
                let cur_usb = enumerate_hid().iter().map(|x| (x.vid, x.pid)).collect::<HashSet<_>>().len();
                let should_query_hid =
                    last_hid_poll.elapsed() >= Duration::from_secs(45) || cur_usb != known_usb_count;
                known_usb_count = cur_usb;
                if should_query_hid {
                    last_hid_poll = Instant::now();
                }

                let list = list_all(should_query_hid);
                let sig: Vec<(String, u8, bool, bool)> = list
                    .iter()
                    .map(|d| (d.id.clone(), d.percent, d.charging, d.cached))
                    .collect();

                if last_snapshot.as_ref() != Some(&sig) {
                    last_snapshot = Some(sig);
                    publish(&app, "devices", json!(list));
                }
            }
            std::thread::sleep(Duration::from_secs(12));
        }
    });
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn cleans_and_dedups_bluetooth_names() {
        assert_eq!(clean_bt_name("A500 Hands-Free AG"), "A500");
        assert_eq!(clean_bt_name("Станция Мини new A2DP SNK"), "Станция Мини new");
        assert_eq!(clean_bt_name("Транспорт AVRCP A500"), "A500");
        let k1 = extract_bt_key(r"BTHENUM\DEV_B0F00C5CB313\8&310A20B0&0&BLUETOOTHDEVICE_B0F00C5CB313", "A500");
        let k2 = extract_bt_key(r"BTHENUM\{0000111E-0000-1000-8000-00805F9B34FB}_VID&000105D6_PID&000A\8&310A20B0&0&B0F00C5CB313_C00000000", "A500");
        assert_eq!(k1, "bt:B0F00C5CB313");
        assert_eq!(k1, k2);
    }

    #[test]
    fn classifies_device_kinds() {
        assert_eq!(classify_kind("Compx 2.4G Mouse", "Mouse"), "mouse");
        assert_eq!(classify_kind("Keychron K2", "Keyboard"), "keyboard");
        assert_eq!(classify_kind("Xbox Wireless Controller", "Bluetooth"), "gamepad");
        assert_eq!(classify_kind("A500 Hands-Free AG", "System"), "headset");
        assert_eq!(classify_kind("Станция Мини new", "MEDIA"), "speakers");
    }

    #[test]
    fn reads_live_devices_without_panic() {
        let list = list_all(true);
        println!("LIVE_DEVICES={}", serde_json::to_string(&list).unwrap());
        for d in &list {
            assert!(d.percent <= 100);
        }
    }
}
