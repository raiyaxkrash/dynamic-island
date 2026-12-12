// Логика студии настроек Dynamic Island v1.2 (Live OLED-превью пружины, профили и диагностика).
(() => {
  const tauri = window.__TAURI__;
  const demoState = {
    accent_color: 'auto', backdrop: 'oled', border_style: 'glow', ui_scale: 100,
    idle_style: 'pill', expand_mode: 'hover', over_maximized: 'sliver', edge_push: false,
    dwell_ms: 450, spring_preset: 'normal', monitor_mode: 'primary', align: 'center',
    top_margin: 6, clock_24h: true, clock_seconds: false, animations: true, hotkeys: true,
    hotkey_toggle: 'Ctrl+Alt+I', hotkey_timer: 'Ctrl+Alt+T', hotkey_capsule: 'Ctrl+Alt+M', hotkey_mic: 'Ctrl+Alt+N',
    devices: true, clipboard: true, privacy: true, keyboard: true, hide_paused: true, sysload: true,
    pomo_work_min: 25, pomo_break_min: 5, timer_end_action: 'sound', quiet_pomo: false, dnd: false,
    capsule_only: false, compact_hub: true, inline_volume: true, capsule_size: 'normal', lang: 'ru', version: '1.2.0',
    pomodoros_today: 3, pomodoros_week: 15, pomodoros_streak: 4, system_light: false,
  };
  const invoke = tauri ? tauri.core.invoke : async (cmd, args) => {
    if (cmd === 'set_setting') { demoState[args.key] = args.value; return demoState; }
    if (cmd === 'apply_profile') {
      if (args.profile === 'minimal') Object.assign(demoState, { backdrop: 'oled', border_style: 'subtle', capsule_only: true, edge_push: true });
      else if (args.profile === 'gamer') Object.assign(demoState, { backdrop: 'oled', border_style: 'none', over_maximized: 'hide', dnd: true });
      else Object.assign(demoState, { backdrop: 'oled', border_style: 'glow', capsule_only: false, dnd: false });
      return demoState;
    }
    if (cmd === 'get_diagnostics') return { gsmtc: true, wasapi: true, brightness: true, bluetooth: true, kova_ipc: true, hotkeys_ok: true };
    return demoState;
  };
  const listen = tauri ? tauri.event.listen : () => {};
  const win = tauri ? tauri.window.getCurrentWindow() : { close: () => {}, show: async () => {}, setFocus: async () => {} };
  const I18N = window.DI_I18N;
  const SPRING = window.DI_SPRING;

  const tabs = [...document.querySelectorAll('.tab-btn')];
  const panes = [...document.querySelectorAll('.pane')];
  const inputs = [...document.querySelectorAll('input[data-key]')];
  const segs = [...document.querySelectorAll('[data-seg]')];
  const swatches = [...document.querySelectorAll('.swatch[data-accent]')];
  const hkBtns = [...document.querySelectorAll('[data-hk]')];
  const profBtns = [...document.querySelectorAll('[data-profile]')];
  const updBtn = document.getElementById('updBtn');
  const updStatus = document.getElementById('updStatus');
  const resetBtn = document.getElementById('resetBtn');
  const pvStage = document.getElementById('previewStage');
  const pvIsland = document.getElementById('pvIsland');

  let cur = {};
  let recording = null;
  let releaseUrl = '';
  let canInstall = false;
  let installing = false;
  let shown = false;

  // ---------- интерактивное превью пружины ----------
  let pvExpanded = false;
  const pvS = { w: SPRING.create(212), h: SPRING.create(34), r: SPRING.create(17) };
  let pvRaf = 0;
  let pvLast = 0;
  function paintPreview() {
    const sc = Math.min(1.15, Math.max(0.85, (cur.ui_scale || 100) / 100));
    pvIsland.style.width = pvS.w.v.toFixed(1) + 'px';
    pvIsland.style.height = pvS.h.v.toFixed(1) + 'px';
    pvIsland.style.borderRadius = pvS.r.v.toFixed(1) + 'px';
    pvIsland.style.transform = `scale(${sc})`;
  }
  function stepPreview(now) {
    const dt = (now - pvLast) / 1000;
    pvLast = now;
    const moving = SPRING.stepAll(pvS, dt);
    paintPreview();
    if (moving) pvRaf = requestAnimationFrame(stepPreview);
    else pvRaf = 0;
  }
  function animPreview() {
    if (cur.animations === false) {
      pvS.w.v = pvS.w.t; pvS.h.v = pvS.h.t; pvS.r.v = pvS.r.t;
      paintPreview();
      return;
    }
    if (!pvRaf) { pvLast = performance.now(); pvRaf = requestAnimationFrame(stepPreview); }
  }
  function syncPreviewLook() {
    const bg = cur.backdrop === 'auto' ? (cur.system_light ? 'aluminum' : 'oled') : (cur.backdrop || 'oled');
    pvIsland.dataset.bg = bg;
    pvIsland.dataset.bd = cur.border_style || 'glow';
    pvStage.classList.toggle('light', bg === 'aluminum');
    const acc = cur.accent_color && cur.accent_color !== 'auto' ? cur.accent_color : '#bf5af2';
    pvIsland.style.setProperty('--pv-accent', acc);
    pvStage.style.setProperty('--stage-accent', acc);
    SPRING.applyPreset(pvS, ['w', 'h', 'r'], cur.spring_preset || 'normal');
    paintPreview();
  }
  if (pvIsland) {
    pvIsland.addEventListener('click', () => {
      pvExpanded = !pvExpanded;
      pvS.w.t = pvExpanded ? 324 : 212;
      pvS.h.t = pvExpanded ? 66 : 34;
      pvS.r.t = pvExpanded ? 24 : 17;
      animPreview();
    });
  }

  function lang() { return I18N.resolveLang(cur.lang); }
  function T(k, v) { return I18N.t(lang(), k, v); }

  const quick = window.DI_QUICK;
  const editor = document.getElementById('quickEditor');
  const slots = quick.defaults.map((_, index) => {
    const label = document.createElement('label');
    const select = document.createElement('select');
    const name = document.createElement('span');
    for (const key of quick.keys) select.add(new Option('', key));
    label.append(name, select);
    editor.append(label);
    select.addEventListener('change', () => {
      const actions = quick.layout(cur);
      const other = actions.indexOf(select.value);
      if (other !== -1) actions[other] = actions[index];
      actions[index] = select.value;
      set('quick_actions', actions);
    });
    return { label, select, name };
  });
  document.getElementById('quickReset').addEventListener('click', () => set('quick_actions', quick.defaults));

  function fillQuick(s) {
    document.getElementById('quickConfig').hidden = s.compact_hub === false;
    quick.layout(s).forEach((key, index) => {
      const { label, select, name } = slots[index];
      if (select.dataset.lang !== lang()) {
        select.dataset.lang = lang();
        select.ariaLabel = T('q_slot', { n: index + 1 });
        for (const opt of select.options) opt.textContent = T('q_' + opt.value);
      }
      select.value = key;
      name.textContent = T('q_' + key);
      if (label.dataset.action !== key) {
        label.dataset.action = key;
        label.querySelector('svg')?.remove();
        label.insertAdjacentHTML('afterbegin', quick.icon(key));
      }
    });
  }

  async function refreshDiagnostics() {
    const d = await invoke('get_diagnostics').catch(() => null);
    if (!d) return;
    const map = [
      ['dgGsmtc', d.gsmtc],
      ['dgWasapi', d.wasapi],
      ['dgBright', d.brightness],
      ['dgBt', d.bluetooth],
      ['dgIpc', d.kova_ipc],
      ['dgHk', d.hotkeys_ok],
    ];
    for (const [id, ok] of map) {
      const el = document.getElementById(id);
      if (el) {
        el.classList.toggle('ok', !!ok);
        el.title = ok ? T('s_diag_ok') : T('s_diag_off');
      }
    }
  }

  for (const tb of tabs) {
    tb.addEventListener('click', () => {
      const id = tb.dataset.tab;
      tabs.forEach((b) => b.classList.toggle('active', b === tb));
      panes.forEach((p) => p.classList.toggle('active', p.dataset.pane === id));
      if (id === 'system') refreshDiagnostics();
    });
  }

  function applyLocale() {
    const l = lang();
    document.documentElement.lang = l;
    document.title = T('s_title');
    document.querySelectorAll('[data-i18n]').forEach((el) => { el.textContent = T(el.dataset.i18n); });
    document.getElementById('close').ariaLabel = T('close');
  }

  function fill(s) {
    cur = s || {};
    applyLocale();
    fillQuick(cur);
    for (const el of inputs) el.checked = !!s[el.dataset.key];
    for (const seg of segs) {
      const key = seg.dataset.seg;
      const isNum = seg.dataset.type === 'num';
      const val = String(s[key] ?? seg.dataset.default);
      const buttons = [...seg.querySelectorAll('button')];
      let idx = buttons.findIndex((b) => (isNum ? +b.dataset.v === +val : b.dataset.v === val));
      if (idx < 0) idx = buttons.findIndex((b) => (isNum ? +b.dataset.v === +seg.dataset.default : b.dataset.v === seg.dataset.default));
      if (idx < 0) idx = 0;
      buttons.forEach((b, i) => b.setAttribute('aria-pressed', String(i === idx)));
      seg.querySelector('.pill').style.transform = `translateX(${idx * 100}%)`;
    }
    const accent = (s.accent_color || 'auto').toLowerCase();
    for (const sw of swatches) sw.setAttribute('aria-pressed', String(sw.dataset.accent.toLowerCase() === accent));
    for (const b of hkBtns) {
      if (recording !== b) b.textContent = s[b.dataset.hk] || '';
      const ok = s[b.dataset.hk + '_ok'] !== false;
      b.classList.toggle('err', !ok && !!s.hotkeys);
      b.title = !ok && !!s.hotkeys ? T('s_hk_busy') : '';
    }
    document.getElementById('ver').textContent = T('s_ver', { v: s.version || '1.2.0' });
    document.getElementById('verTop').textContent = `v${s.version || '1.2.0'}`;
    document.getElementById('pomoStats').textContent = T('s_pomo_fmt', {
      t: s.pomodoros_today || 0,
      w: s.pomodoros_week || 0,
      s: s.pomodoros_streak || 0,
    });
    if (s.update && s.update.available && !installing) {
      releaseUrl = s.update.url || '';
      canInstall = !!(s.update.portable_url || s.update.download_url);
      updStatus.classList.remove('err');
      updStatus.textContent = T('s_upd_avail', { v: s.update.version });
      updBtn.textContent = T('s_upd_avail', { v: s.update.version });
      updBtn.classList.add('accent');
    }
    syncPreviewLook();

    if (!shown) {
      shown = true;
      requestAnimationFrame(() => {
        if (win.show) win.show().catch(() => {});
        if (win.setFocus) win.setFocus().catch(() => {});
      });
    }
  }

  async function set(key, value) {
    try {
      fill(await invoke('set_setting', { key, value }));
      if (key === 'spring_preset') {
        pvExpanded = !pvExpanded;
        pvS.w.t = pvExpanded ? 324 : 212;
        pvS.h.t = pvExpanded ? 66 : 34;
        pvS.r.t = pvExpanded ? 24 : 17;
        animPreview();
      }
    } catch { /* ignore */ }
  }

  for (const el of inputs) el.addEventListener('change', () => set(el.dataset.key, el.checked));
  for (const seg of segs) {
    const key = seg.dataset.seg;
    const isNum = seg.dataset.type === 'num';
    seg.querySelectorAll('button').forEach((b) =>
      b.addEventListener('click', () => set(key, isNum ? +b.dataset.v : seg.dataset.type === 'bool' ? b.dataset.v === 'true' : b.dataset.v))
    );
  }
  for (const sw of swatches) sw.addEventListener('click', () => set('accent_color', sw.dataset.accent));
  for (const pb of profBtns) {
    pb.addEventListener('click', async () => {
      try {
        fill(await invoke('apply_profile', { profile: pb.dataset.profile }));
        profBtns.forEach((b) => b.classList.toggle('done', b === pb));
        setTimeout(() => pb.classList.remove('done'), 900);
      } catch { /* ignore */ }
    });
  }

  function keyLabel(e) {
    if (['Control', 'Alt', 'Shift', 'Meta'].includes(e.key)) return null;
    const mods = [];
    if (e.ctrlKey) mods.push('Ctrl');
    if (e.altKey) mods.push('Alt');
    if (e.shiftKey) mods.push('Shift');
    if (!mods.length) return null;
    let k = e.code;
    if (k.startsWith('Key')) k = k.slice(3);
    else if (k.startsWith('Digit')) k = k.slice(5);
    else if (e.key === ' ') k = 'Space';
    else if (e.key === 'Enter') k = 'Enter';
    else if (e.key === 'Tab') k = 'Tab';
    else if (/^F([1-9]|1[0-2])$/i.test(e.key)) k = e.key.toUpperCase();
    else return null;
    return [...mods, k].join('+');
  }

  for (const b of hkBtns) {
    b.addEventListener('click', () => {
      if (recording) recording.classList.remove('rec');
      recording = b;
      b.classList.add('rec');
      b.textContent = T('s_hk_press');
    });
  }

  listen('settings', (e) => { if (!recording && e.payload) fill(Object.assign({}, cur, e.payload)); });
  listen('update-progress', (e) => {
    const p = Math.min(100, Math.max(0, Number(e.payload) || 0));
    const txt = p >= 100 ? T('s_upd_launching') : T('s_upd_downloading', { p });
    updStatus.textContent = txt;
    updBtn.textContent = txt;
  });

  updBtn.addEventListener('click', async () => {
    if (installing) return;
    if (releaseUrl) {
      if (canInstall) {
        installing = true; updBtn.disabled = true; updStatus.classList.remove('err');
        updStatus.textContent = T('s_upd_downloading', { p: 0 });
        try { await invoke('install_update'); }
        catch { canInstall = false; updStatus.classList.add('err'); updStatus.textContent = T('s_upd_dl_err'); updBtn.textContent = 'GitHub'; }
        finally { installing = false; updBtn.disabled = false; }
      } else invoke('open_release_url', { url: releaseUrl }).catch(() => {});
      return;
    }
    updBtn.disabled = true; updStatus.classList.remove('err'); updStatus.textContent = T('s_upd_checking');
    try {
      const info = await invoke('check_update');
      if (info && info.available) {
        cur.update = info; releaseUrl = info.url; canInstall = !!(info.portable_url || info.download_url);
        updStatus.textContent = T('s_upd_avail', { v: info.version });
        updBtn.textContent = T('s_upd_avail', { v: info.version });
        updBtn.classList.add('accent');
      } else if (info && info.error) {
        updStatus.classList.add('err');
        updStatus.textContent = info.error === 'rate_limit' ? T('s_upd_rate') : T('s_upd_err');
      } else updStatus.textContent = T('s_upd_latest');
    } catch { updStatus.classList.add('err'); updStatus.textContent = T('s_upd_err'); }
    finally { updBtn.disabled = false; }
  });

  if (resetBtn) {
    resetBtn.addEventListener('click', async () => {
      try {
        fill(await invoke('reset_settings'));
        resetBtn.textContent = T('s_reset_done');
        setTimeout(() => { resetBtn.textContent = T('s_reset_btn'); }, 1200);
      } catch { /* ignore */ }
    });
  }

  document.getElementById('close').addEventListener('click', () => win.close());
  window.addEventListener('keydown', (e) => {
    if (recording) {
      e.preventDefault();
      if (e.key === 'Escape') {
        recording.classList.remove('rec'); recording.textContent = cur[recording.dataset.hk] || ''; recording = null; return;
      }
      const combo = keyLabel(e);
      if (combo) {
        const btn = recording;
        const dup = hkBtns.some((o) => o !== btn && (cur[o.dataset.hk] || '').toLowerCase() === combo.toLowerCase());
        if (dup) {
          btn.classList.remove('rec'); btn.classList.add('err'); btn.textContent = cur[btn.dataset.hk] || ''; btn.title = T('s_hk_dup');
          recording = null; setTimeout(() => fill(cur), 1400); return;
        }
        recording = null; btn.classList.remove('rec'); set(btn.dataset.hk, combo);
      }
      return;
    }
    if (e.key === 'Escape') win.close();
  });

  if (tauri && tauri.event) {
    tauri.event.listen('settings', () => { invoke('get_settings').then(fill).catch(() => {}); });
  }
  invoke('get_settings').then((s) => { fill(s); refreshDiagnostics(); }).catch(() => {
    if (win.show) win.show().catch(() => {});
  });
})();
