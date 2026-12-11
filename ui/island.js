// Логика Dynamic Island v1.0 («Anodized Instrument»):
// 4-вкладочный Split-Deck, спутниковая пилюля, LED-индикаторы, QR-шаринг, шина Kova и пружина 60–240 FPS.
(() => {
  const tauri = window.__TAURI__;
  const invoke = tauri ? tauri.core.invoke : async () => null;
  const listen = tauri ? tauri.event.listen : () => {};
  const I18N = window.DI_I18N;
  const SPRING = window.DI_SPRING;
  const QR = window.DI_QR;
  const $ = (id) => document.getElementById(id);

  const island = $('island');
  const satellite = $('satellite');
  const pdots = $('pdots');
  const views = [...document.querySelectorAll('.view')];
  const railSlider = $('railSlider');
  const L = () => I18N.resolveLang(st.settings.lang);
  const T = (k, v) => I18N.t(L(), k, v);
  let reduceMotion = false;

  const SIZE = {
    hidden: [90, 26, 13],
    sliver: [152, 6, 5],
    sliverHot: [176, 8, 6],
    idle: [132, 32, 16],
    mini: [204, 32, 16],
    tmini: [152, 32, 16],
    deck: [460, 218, 22],
    peek: [330, 54, 24],
    volume: [286, 42, 21],
    bright: [286, 42, 21],
    charge: [290, 40, 20],
    low: [290, 40, 20],
    clip: [330, 42, 21],
    device: [312, 54, 22],
    layout: [196, 40, 20],
    caps: [224, 40, 20],
    mic: [228, 40, 20],
    done: [424, 62, 24],
    kova: [340, 64, 22],
  };
  const VIEW = { sliverHot: 'sliver' };
  const MINI_SIZES = {
    compact: [156, 26, 13],
    normal: [204, 32, 16],
    large: [244, 36, 18],
  };
  const DWELL = { normal: 85, busy: 450 };
  const topMargin = () => (typeof st.settings.top_margin === 'number' ? st.settings.top_margin : 6);

  // Инициализация эквалайзеров, 10-LED телеметрии, 16-LED шкал HUD и 7-дневной матрицы.
  document.querySelectorAll('.eq').forEach((e) => { e.innerHTML = '<i><b></b></i>'.repeat(4); });
  ['cpuLeds', 'memLeds'].forEach((id) => { const el = $(id); if (el) el.innerHTML = '<i></i>'.repeat(10); });
  ['volSegs', 'brtSegs'].forEach((id) => { const el = $(id); if (el) el.innerHTML = '<i></i>'.repeat(16); });
  {
    const sg = $('streakGrid');
    if (sg) sg.innerHTML = '<div class="streak-cell"></div>'.repeat(7);
  }
  for (const v of views) {
    const dim = SIZE[v.dataset.view];
    if (dim) { v.style.width = dim[0] + 'px'; v.style.height = dim[1] + 'px'; }
  }

  const st = {
    media: { active: false },
    mediaHidden: false,
    power: null,
    volume: { level: 0, muted: false },
    brightness: null,
    hover: false,
    pinned: false,
    dragHover: false,
    deckTab: 0,
    audioTab: 'devices',
    pending: false,
    hud: null,
    device: null,
    shelf: [],
    clips: [],
    update: null,
    dnd: false,
    full: false,
    topbusy: false,
    systemLight: false,
    privacy: { mic: [], cam: [] },
    settings: { sounds: true, top_margin: 6, lang: 'auto', backdrop: 'graphite', timer_end_action: 'sound' },
    demo: false,
    sys: null,
    pomodoros: 0,
    streak: 0,
    days: [0, 0, 0, 0, 0, 0, 0],
    pausedSince: 0,
    qrActive: false,
    kova: null,
  };

  let hudTimer = null;
  let hoverTimer = null;
  let wheelUntil = 0;
  let lastRect = '';
  let customMin = 25;
  let customDirty = false;
  let capsuleFlash = '';
  let capsuleFlashTimer = null;

  // ---------- пружины (60–240 FPS, 0 wakeups в покое) ----------
  const uiScale = () => Math.min(1.15, Math.max(0.85, (st.settings.ui_scale || 100) / 100));
  const pomoWorkMin = () => st.settings.pomo_work_min || 25;
  const pomoBreakMin = () => st.settings.pomo_break_min || 5;
  const S = {
    w: SPRING.create(132),
    h: SPRING.create(32),
    r: SPRING.create(16),
    rt: SPRING.create(16),
    top: SPRING.create(6),
    x: SPRING.create(0, 220, 20),
  };
  let raf = 0;
  let lastT = 0;
  let perf = null;

  function frame(now) {
    const gap = now - lastT;
    const dt = Math.min(gap / 1000, 1 / 30);
    lastT = now;
    if (perf) { perf.n++; perf.max = Math.max(perf.max, gap); perf.sum += gap; }
    const moving = SPRING.stepAll(S, dt);
    paint();
    maybeShowView();
    if (moving) raf = requestAnimationFrame(frame);
    else { raf = 0; showView(); finishPerf(); }
  }
  function animate() {
    if (raf) return;
    lastT = performance.now();
    if (st.demo && !perf) perf = { n: 0, max: 0, sum: 0, t0: lastT, label: island.dataset.mode };
    raf = requestAnimationFrame(frame);
  }
  function paint() {
    const w = Math.max(0, S.w.v);
    const h = Math.max(0, S.h.v);
    const r = Math.min(Math.max(0, S.r.v), h / 2);
    const rt = Math.min(Math.max(0, S.rt.v), h / 2);
    const sc = uiScale();
    const s = island.style;
    s.width = w.toFixed(2) + 'px';
    s.height = h.toFixed(2) + 'px';
    s.top = S.top.v.toFixed(2) + 'px';
    s.borderRadius = `${rt.toFixed(2)}px ${rt.toFixed(2)}px ${r.toFixed(2)}px ${r.toFixed(2)}px`;
    s.transform = sc === 1
      ? `translateX(calc(-50% + ${S.x.v.toFixed(2)}px))`
      : `translateX(calc(-50% + ${S.x.v.toFixed(2)}px)) scale(${sc})`;

    // Позиционирование спутника и аппаратного модуля приватности справа от корпуса.
    let rightEdge = (w * sc) / 2 + S.x.v;
    const satShow = satellite.classList.contains('visible') && !satellite.hidden;
    if (satShow) {
      const satY = Math.max(2, S.top.v + (h * sc - 32 * sc) / 2);
      satellite.style.transform = `translate(${(rightEdge + 8).toFixed(2)}px, ${satY.toFixed(2)}px) scale(${sc})`;
      rightEdge += 8 + (satellite.offsetWidth || 68) * sc;
    }
    const dotY = Math.max(2, S.top.v + (h * sc) / 2 - 10);
    pdots.style.transform = `translate(${(rightEdge + 7).toFixed(2)}px, ${dotY.toFixed(2)}px)`;
  }
  function setTargets(w, h, r, rt, top) {
    for (const [sp, t] of [[S.w, w], [S.h, h], [S.r, r], [S.rt, rt], [S.top, top]]) {
      if (sp.t !== t) { sp.from = sp.v; sp.t = t; }
    }
    if (reduceMotion) {
      for (const sp of Object.values(S)) { sp.v = sp.t; sp.vel = 0; }
      paint();
      showView();
      return;
    }
    animate();
  }
  function kick(dir) {
    if (reduceMotion) return;
    S.x.vel += dir * 150;
    animate();
  }

  // ---------- экраны ----------
  let curView = '';
  let nextView = '';
  let nextAt = 0;
  let viewTimer = null;
  function requestView(v) {
    if (v === curView && !nextView) return;
    if (v === nextView) return;
    for (const el of views) if (el.dataset.view === curView) el.classList.remove('on');
    curView = '';
    nextView = v;
    nextAt = performance.now() + 180;
    if (!raf || reduceMotion) { showView(); return; }
    clearTimeout(viewTimer);
    viewTimer = setTimeout(showView, 220);
  }
  function progress() {
    let p = 1;
    for (const sp of [S.w, S.h]) {
      const span = Math.abs(sp.t - sp.from);
      if (span > 1) p = Math.min(p, 1 - Math.abs(sp.t - sp.v) / span);
    }
    return p;
  }
  function maybeShowView() { if (nextView && (progress() > 0.55 || performance.now() > nextAt)) showView(); }
  function showView() {
    if (!nextView) return;
    for (const el of views) el.classList.toggle('on', el.dataset.view === nextView);
    curView = nextView;
    nextView = '';
  }

  function sizeOf(m) {
    if (m === 'idle') {
      const showClk = st.settings.capsule_only
        ? st.settings.capsule_clock !== false
        : st.settings.idle_style === 'clock';
      return [showClk && st.settings.clock_seconds ? 144 : 132, 32, 16];
    }
    if (m === 'mini') return MINI_SIZES[st.settings.capsule_size] || MINI_SIZES.normal;
    return SIZE[m] || SIZE.idle;
  }

  // ---------- вкладки Split-Deck (1 клик / клавиши 1–4) ----------
  function setDeckTab(idx, refreshData = true) {
    const next = Math.max(0, Math.min(3, Number(idx) || 0));
    if (st.deckTab !== next && st.qrActive) stopQrShare();
    st.deckTab = next;
    if (railSlider) railSlider.style.transform = `translateX(${next * 100}%)`;
    document.querySelectorAll('.rail-tab').forEach((b, i) => b.classList.toggle('active', i === next));
    document.querySelectorAll('.deck-pane').forEach((p, i) => p.classList.toggle('active', i === next));
    if (refreshData && next === 1) refreshAudioDeck();
  }

  // ---------- выбор состояния ----------
  function longPaused() {
    return st.settings.hide_paused !== false && !st.media.playing && st.pausedSince && Date.now() - st.pausedSince > 180000;
  }
  setInterval(() => { if (!st.hover && !st.pinned && !st.hud && mode() !== island.dataset.mode) render(); }, 5000);

  function compact() {
    if (st.topbusy) {
      const om = st.settings.over_maximized || 'sliver';
      if (om === 'hide') return 'hidden';
      if (om === 'sliver') return 'sliver';
    }
    if (st.media.active && !st.mediaHidden && !longPaused()) return 'mini';
    if (timer.running()) return 'tmini';
    return 'idle';
  }

  function mode() {
    if (st.full) return 'hidden';
    if (st.settings.capsule_only) {
      if (st.hud && st.hud.type === 'done') return 'done';
      if (st.topbusy) {
        const om = st.settings.over_maximized || 'sliver';
        if (om === 'hide') return 'hidden';
        if (om === 'sliver') return 'sliver';
      }
      if (st.settings.capsule_media !== false && st.media.active && !st.mediaHidden && !longPaused()) return 'mini';
      if (st.settings.capsule_timer !== false && timer.running()) return 'tmini';
      return 'idle';
    }
    if (st.dragHover) return 'deck';
    const expanded = st.hover || st.pinned;
    if (st.hud && (st.hud.force || !expanded)) return st.hud.type;
    if (expanded) return 'deck';
    const c = compact();
    if (c === 'sliver' && st.pending) return 'sliverHot';
    return c;
  }

  function resolveTheme() {
    const bg = st.settings.backdrop || 'graphite';
    if (bg === 'auto') return st.systemLight ? 'aluminum' : 'graphite';
    return bg;
  }

  function render() {
    const m = mode();
    const v = VIEW[m] || m;
    const capOnly = !!st.settings.capsule_only;
    document.body.dataset.theme = resolveTheme();
    document.body.classList.toggle('expanded-open', m === 'deck');
    island.dataset.mode = m;
    island.dataset.capSize = st.settings.capsule_size || 'normal';
    island.style.setProperty('--dwell-ms', `${DWELL.busy}ms`);
    island.classList.toggle('playing', !!st.media.playing && !st.mediaHidden);
    const dropScrim = $('dropScrim');
    if (dropScrim) dropScrim.hidden = !(!capOnly && st.dragHover);

    // Спутниковая пилюля видна, когда в свёрнутом состоянии одновременно играют музыка и таймер.
    const showSat = m === 'mini' && timer.running() && (!capOnly || st.settings.capsule_timer !== false);
    satellite.hidden = !showSat;
    satellite.classList.toggle('visible', showSat);

    // Левый блок «Пульта»: активный плеер или чистый экран часов без пустоты.
    const hasMedia = !!(st.media.active && !st.mediaHidden);
    const mediaOn = $('hubMediaOn');
    const mediaEmpty = $('hubMediaEmpty');
    if (mediaOn && mediaEmpty) {
      mediaOn.hidden = !hasMedia;
      mediaEmpty.hidden = hasMedia;
    }

    const [w, h, r] = sizeOf(m);
    if (m === 'idle' || m === 'mini' || m === 'tmini') {
      const viewEl = document.querySelector(`[data-view="${m}"]`);
      if (viewEl) { viewEl.style.width = w + 'px'; viewEl.style.height = h + 'px'; }
    }
    const sliver = v === 'sliver';
    const top = topMargin();
    const showIdleClk = capsuleFlash || (capOnly ? st.settings.capsule_clock !== false : st.settings.idle_style === 'clock');
    island.dataset.idle = showIdleClk ? 'clock' : 'pill';
    island.classList.toggle('stealth', !capOnly && m === 'idle' && st.settings.idle_style === 'hidden' && !st.pending);
    setTargets(w, h, r, sliver ? 0 : r, sliver ? 0 : top);
    requestView(v);

    const sc = uiScale();
    const sw = w * sc;
    const sh = h * sc;
    const expMode = st.settings.expand_mode || 'hover';
    const interactive = (!capOnly && (st.hover || st.pinned || st.dragHover)) || m === 'done' || m === 'kova';
    const allowOverMax = !st.topbusy || st.settings.over_maximized === 'pill';
    const clickTrigger = !capOnly && !interactive && expMode === 'click' && allowOverMax && (m === 'idle' || m === 'mini' || m === 'tmini') && st.settings.idle_style !== 'hidden';
    const wheelOnly = !capOnly && !interactive && !!st.settings.wheel_collapsed && allowOverMax && (m === 'idle' || m === 'mini' || m === 'tmini');
    if ((capOnly && m !== 'done') || m === 'hidden' || (!interactive && expMode === 'hotkey')) {
      sendRect(0, 0, 0, 0, false);
    } else if (sliver) {
      sendRect((innerWidth - 104 * sc) / 2, 0, 104 * sc, 8, false);
    } else if (!interactive) {
      const extraSat = showSat ? 80 * sc : 0;
      sendRect((innerWidth - sw) / 2, 0, sw + extraSat, top + sh, wheelOnly || clickTrigger || showSat);
    } else {
      sendRect((innerWidth - sw) / 2 - 6, 0, sw + 12, top + sh + 6, true);
    }
    live();
  }

  function sendRect(x, y, w, h, interactive) {
    const key = [x, y, w, h].map(Math.round).join(',') + (interactive ? '+' : '-');
    if (key === lastRect) return;
    lastRect = key;
    invoke('set_hit_rect', { x, y, w, h, interactive }).catch(() => {});
  }

  const HUD_PRIO = { done: 100, low: 80, kova: 70, device: 60, charge: 60, peek: 40, volume: 30, bright: 30, mic: 30, clip: 20, layout: 10, caps: 10 };
  function isQuiet() {
    return st.dnd || (!!st.settings.quiet_pomo && timer.running() && !timer.paused && timer.kind === 'work');
  }
  function setHud(type, ms, force) {
    if (st.settings.capsule_only && type !== 'done') return;
    if (!force && isQuiet() && (HUD_PRIO[type] || 0) < 50) return;
    if (st.hud && (HUD_PRIO[type] || 0) < (HUD_PRIO[st.hud.type] || 0)) return;
    st.hud = { type, force: !!force };
    clearTimeout(hudTimer);
    hudTimer = setTimeout(() => { st.hud = null; render(); }, ms);
    render();
  }
  function clearHud() { clearTimeout(hudTimer); st.hud = null; render(); }

  // ---------- время и живые обновления ----------
  const pad = (n) => String(n).padStart(2, '0');
  const setLive = (key, text) => document.querySelectorAll(`[data-live="${key}"]`).forEach((el) => {
    if (el.textContent !== text) el.textContent = text;
  });
  function fmt(sec) {
    sec = Math.max(0, Math.ceil(sec));
    const h = Math.floor(sec / 3600);
    const m = Math.floor((sec % 3600) / 60);
    return h ? `${h}:${pad(m)}:${pad(sec % 60)}` : `${m}:${pad(sec % 60)}`;
  }

  function live() {
    const d = new Date();
    const lang = L();
    const use24 = st.settings.clock_24h !== false;
    const rawH = d.getHours();
    const hStr = use24 ? pad(rawH) : String(rawH % 12 || 12);
    const secStr = st.settings.clock_seconds ? `:${pad(d.getSeconds())}` : '';
    const clockText = `${hStr}:${pad(d.getMinutes())}${secStr}`;
    setLive('time', clockText);
    const idleClk = document.querySelector('.idle-clk');
    if (idleClk) idleClk.textContent = capsuleFlash || clockText;
    const date = d.toLocaleDateString(lang === 'en' ? 'en-US' : 'ru-RU', { weekday: 'short', day: 'numeric', month: 'short' });
    setLive('date', date);

    const pomoBadge = $('hubPomoBadge');
    if (pomoBadge) {
      pomoBadge.hidden = !st.pomodoros;
      if (st.pomodoros) pomoBadge.textContent = `${st.pomodoros}×`;
    }

    const running = timer.running();
    island.classList.toggle('has-timer', running);
    island.classList.toggle('tpaused', running && timer.paused);
    const runCtrls = $('focusRunCtrls');
    const presetsEl = $('focusPresets');
    if (runCtrls) runCtrls.hidden = !running;
    if (presetsEl) presetsEl.hidden = running;

    const fDigits = $('focusDigits');
    const fSub = $('focusSub');
    const qVal = $('quickFocusVal');
    if (running) {
      const left = timer.left();
      if (left <= 0 && !timer.paused) { finishTimer(); return; }
      const leftStr = fmt(left);
      setLive('tleft', leftStr);
      if (fDigits) fDigits.textContent = leftStr;
      if (fSub) fSub.textContent = timer.paused ? T('paused') : timer.label();
      if (qVal) qVal.textContent = `${leftStr} ▸`;
      const off = (50.27 * (1 - left / timer.total)).toFixed(2);
      document.querySelectorAll('.ring .rfg').forEach((c) => { c.style.strokeDashoffset = off; });
    } else {
      const showMin = customDirty ? customMin : pomoWorkMin();
      if (fDigits) fDigits.textContent = `${pad(showMin)}:00`;
      if (fSub) fSub.textContent = T('focus_idle');
      if (qVal) qVal.textContent = `${showMin}м ▸`;
      const goBtn = $('customStartBtn');
      if (goBtn) goBtn.hidden = !customDirty;
    }
    if (curView === 'deck' || nextView === 'deck') tickProgress();
  }
  setInterval(live, 250);

  // ---------- таймер и помодоро ----------
  const timer = {
    total: 0, end: 0, rest: 0, paused: false, min: 0, kind: '',
    label() {
      if (this.kind === 'work') return T('pomo_work');
      if (this.kind === 'break') return T('pomo_break');
      return T('timer_for', { n: this.min });
    },
    running() { return this.total > 0; },
    left() { return this.paused ? this.rest : Math.max(0, (this.end - Date.now()) / 1000); },
  };
  const TIMER_KEY = 'di_timer_v1';
  function saveTimer() {
    try {
      if (!timer.running()) localStorage.removeItem(TIMER_KEY);
      else localStorage.setItem(TIMER_KEY, JSON.stringify({
        total: timer.total, end: timer.end, rest: timer.rest,
        paused: timer.paused, min: timer.min, kind: timer.kind,
      }));
    } catch { /* ignore */ }
  }
  function restoreTimer() {
    try {
      const raw = localStorage.getItem(TIMER_KEY);
      if (!raw) return;
      const t = JSON.parse(raw);
      if (!t || !t.total || (!t.paused && t.end <= Date.now())) { localStorage.removeItem(TIMER_KEY); return; }
      Object.assign(timer, t);
    } catch { /* ignore */ }
  }
  function startTimer(min, kind) {
    customDirty = false;
    timer.total = min * 60;
    timer.min = min;
    timer.end = Date.now() + timer.total * 1000;
    timer.paused = false;
    timer.kind = kind || 'plain';
    saveTimer();
    render();
  }
  function pauseTimer() {
    if (timer.paused) { timer.end = Date.now() + timer.rest * 1000; timer.paused = false; }
    else { timer.rest = timer.left(); timer.paused = true; }
    saveTimer();
    render();
  }
  function addMinute() {
    if (!timer.running()) return;
    timer.total += 60;
    timer.min = Math.round(timer.total / 60);
    if (timer.paused) timer.rest += 60;
    else timer.end += 60000;
    saveTimer();
    live();
  }
  function stopTimer() { timer.total = 0; saveTimer(); render(); }
  function finishTimer() {
    const kind = timer.kind;
    const min = Math.round(timer.total / 60);
    timer.total = 0;
    saveTimer();
    $('doneTitle').textContent = kind === 'work' ? T('pomo_done') : kind === 'break' ? T('break_done') : T('time_up');
    $('doneSub').textContent = kind === 'work' ? T('time_to_rest') : kind === 'break' ? T('back_to_work') : T('elapsed_min', { n: min });
    const btn = $('doneBreak');
    if (kind === 'work') {
      btn.hidden = false;
      btn.textContent = T('break_n', { n: pomoBreakMin() });
      btn.dataset.nextKind = 'break';
    } else if (kind === 'break') {
      btn.hidden = false;
      btn.textContent = T('another_pomo');
      btn.dataset.nextKind = 'work';
    } else {
      btn.hidden = true;
    }
    if (kind === 'work') invoke('pomodoro_done').catch(() => {});
    const act = st.settings.timer_end_action || 'sound';
    if (act === 'sound') chime();
    if (act === 'sleep') {
      chime();
      setTimeout(() => invoke('system_sleep').catch(() => {}), 2500);
    }
    setHud('done', 12000, true);
  }

  let audioCtx;
  function chime() {
    const vol = st.settings.sound_volume ?? 70;
    if (!st.settings.sounds || vol <= 0) return;
    const peak = 0.2 * (vol / 100);
    try {
      audioCtx = audioCtx || new AudioContext();
      if (audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
      const t0 = audioCtx.currentTime;
      [0, 0.75].forEach((rep) => [880, 1174.7, 1568].forEach((f, i) => {
        const t = t0 + rep + i * 0.16;
        const o = audioCtx.createOscillator();
        const g = audioCtx.createGain();
        o.type = 'sine';
        o.frequency.value = f;
        g.gain.setValueAtTime(0, t);
        g.gain.linearRampToValueAtTime(peak, t + 0.02);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.9);
        o.connect(g).connect(audioCtx.destination);
        o.start(t);
        o.stop(t + 1);
      }));
    } catch { /* ignore */ }
  }

  function paintStats() {
    const cells = document.querySelectorAll('#streakGrid .streak-cell');
    const days = Array.isArray(st.days) && st.days.length === 7 ? st.days : [0, 0, 0, 0, 0, 0, 0];
    cells.forEach((c, i) => {
      const n = days[i] || 0;
      c.className = 'streak-cell' + (n >= 4 ? ' l3' : n >= 2 ? ' l2' : n >= 1 ? ' l1' : '');
      c.title = String(n);
    });
    const lbl = $('streakNum');
    if (lbl) lbl.textContent = T('days_short', { n: st.streak || 0 });
  }

  function syncEndActionBtn() {
    const btn = $('endActionBtn');
    if (!btn) return;
    const act = st.settings.timer_end_action || 'sound';
    const map = { sound: T('end_sound'), silent: T('end_silent'), sleep: T('end_sleep') };
    btn.textContent = `${map[act] || map.sound} ▾`;
  }

  // ---------- музыка ----------
  let trackKey = '';
  let artSrc = null;
  let artTimer = null;
  let autoAccent = '#f09a36';

  function syncAccent() {
    const custom = st.settings.accent_color;
    island.style.setProperty('--accent', custom && custom !== 'auto' ? custom : autoAccent);
  }

  function tickProgress() {
    if (seeking) return;
    const m = st.media;
    const bar = $('bar');
    if (!bar) return;
    if (!m.active || !m.dur) { bar.classList.add('off'); return; }
    bar.classList.remove('off');
    let cur = m.pos || 0;
    if (m.playing && m.updated) cur += (Date.now() - m.updated) / 1000;
    cur = Math.min(Math.max(cur, 0), m.dur);
    $('fill').style.transform = `scaleX(${(cur / m.dur).toFixed(4)})`;
    $('tCur').textContent = fmt(Math.floor(cur));
    $('tLeft').textContent = '-' + fmt(Math.floor(m.dur - cur));
  }

  function setArt(src) {
    if (src === artSrc) return;
    artSrc = src;
    const arts = document.querySelectorAll('.art');
    const apply = () => {
      arts.forEach((el) => {
        el.style.backgroundImage = src ? `url("${src}")` : '';
        el.classList.toggle('empty', !src);
        el.classList.remove('fading');
      });
    };
    clearTimeout(artTimer);
    if (reduceMotion || !curView) apply();
    else {
      arts.forEach((el) => el.classList.add('fading'));
      artTimer = setTimeout(apply, 180);
    }
    if (src) accentFrom(src);
    else { autoAccent = '#f09a36'; syncAccent(); }
  }

  function accentFrom(src) {
    const img = new Image();
    img.onload = () => {
      if (src !== artSrc) return;
      const c = document.createElement('canvas');
      c.width = c.height = 16;
      const ctx = c.getContext('2d');
      ctx.drawImage(img, 0, 0, 16, 16);
      const d = ctx.getImageData(0, 0, 16, 16).data;
      let r = 0, g = 0, b = 0, n = 0;
      for (let i = 0; i < d.length; i += 4) {
        const mx = Math.max(d[i], d[i + 1], d[i + 2]);
        const sat = mx - Math.min(d[i], d[i + 1], d[i + 2]);
        if (sat > 30 && mx > 50) { r += d[i] * sat; g += d[i + 1] * sat; b += d[i + 2] * sat; n += sat; }
      }
      if (!n) { autoAccent = '#f09a36'; syncAccent(); return; }
      const [h, s] = rgbToHs(r / n, g / n, b / n);
      autoAccent = `hsl(${h} ${Math.min(72, Math.max(s, 42))}% 62%)`;
      syncAccent();
    };
    img.src = src;
  }
  function rgbToHs(r, g, b) {
    r /= 255; g /= 255; b /= 255;
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
    const l = (mx + mn) / 2;
    if (!d) return [0, 0];
    const s = d / (1 - Math.abs(2 * l - 1));
    let h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
    h = Math.round(h * 60);
    if (h < 0) h += 360;
    return [h, Math.round(s * 100)];
  }

  function applyMedia(m, initial) {
    m = m || { active: false };
    const prevKey = trackKey;
    const wasActive = st.media.active;
    trackKey = m.active ? JSON.stringify([m.source || m.app, m.title, m.artist]) : '';
    if (trackKey !== prevKey) st.mediaHidden = false;
    st.media = m;
    if (!m.active) { st.pausedSince = 0; render(); return; }

    document.querySelectorAll('[data-bind]').forEach((el) => {
      const v = m[el.dataset.bind] || (el.dataset.bind === 'artist' ? T('unknown_artist') : '');
      if (el.textContent !== v) el.textContent = v;
    });
    const srcEl = $('mediaSrc');
    const multi = (m.sessions || 0) > 1;
    const srcLabel = multi ? `${m.app || ''} · ${(m.sessionIndex || 0) + 1}/${m.sessions} ▾` : (m.app || '');
    if (srcEl.textContent !== srcLabel) srcEl.textContent = srcLabel;
    srcEl.classList.toggle('multi', multi);
    srcEl.title = multi ? T('switch_source') : '';
    if (m.playing) st.pausedSince = 0;
    else if (!st.pausedSince) st.pausedSince = Date.now();

    if (!initial && wasActive && trackKey !== prevKey && m.playing && !st.hover && !st.pinned) setHud('peek', 2600);
    else render();
  }

  function media(action) {
    if (action === 'toggle') {
      if (st.media.playing) {
        let cur = st.media.pos || 0;
        if (st.media.updated) cur += (Date.now() - st.media.updated) / 1000;
        if (st.media.dur) cur = Math.min(Math.max(cur, 0), st.media.dur);
        st.media.pos = cur;
      }
      st.media.playing = !st.media.playing;
      st.media.updated = Date.now();
      island.classList.toggle('playing', st.media.playing && !st.mediaHidden);
      tickProgress();
    }
    if (action === 'next') kick(1);
    if (action === 'prev') kick(-1);
    invoke('media_action', { action }).catch(() => {});
  }

  // ---------- 16-LED сегментные шкалы громкости и яркости ----------
  function paintSegBar(id, pct) {
    const el = $(id);
    if (!el) return;
    const lit = Math.round((Math.min(100, Math.max(0, pct)) / 100) * 16);
    [...el.children].forEach((node, i) => node.classList.toggle('lit', i < lit));
  }

  let volDragging = false;
  let volSendAt = 0;
  function paintAudioVol(level, muted) {
    const lvl = muted ? 0 : Math.min(100, Math.max(0, Math.round(level || 0)));
    const muteBtn = $('muteBtn');
    if (muteBtn) muteBtn.classList.toggle('muted', !!muted || lvl === 0);
    const fill = $('aVolFill');
    if (fill) fill.style.width = lvl + '%';
    const pct = $('aVolPct');
    if (pct) pct.textContent = lvl + '%';
  }
  function applyVolume(v) {
    st.volume = v || { level: 0, muted: false };
    const view = island.querySelector('.v-volume');
    view.classList.toggle('muted', !!st.volume.muted || st.volume.level === 0);
    view.classList.toggle('lowvol', st.volume.level < 40);
    paintSegBar('volSegs', st.volume.muted ? 0 : st.volume.level);
    $('vPct').textContent = st.volume.muted ? '0' : String(st.volume.level);
    if (!volDragging) paintAudioVol(st.volume.level, st.volume.muted);
  }

  let brightDragging = false;
  let brightSendAt = 0;
  function paintBrightness(level) {
    const lvl = Math.min(100, Math.max(0, Math.round(level || 0)));
    st.brightness = lvl;
    paintSegBar('brtSegs', lvl);
    $('bHudPct').textContent = String(lvl);
    const fill = $('aBrightFill');
    if (fill) fill.style.width = lvl + '%';
    const pct = $('aBrightPct');
    if (pct) pct.textContent = lvl + '%';
  }

  function wireTickFader(hitId, onMoveVal, setFlag) {
    const el = $(hitId);
    if (!el) return;
    const fracOf = (e) => {
      const r = el.getBoundingClientRect();
      return Math.min(Math.max((e.clientX - r.left) / (r.width || 1), 0), 1);
    };
    let active = false;
    el.addEventListener('pointerdown', (e) => {
      active = true;
      setFlag(true);
      el.setPointerCapture(e.pointerId);
      onMoveVal(fracOf(e), true);
    });
    el.addEventListener('pointermove', (e) => { if (active) onMoveVal(fracOf(e), false); });
    el.addEventListener('pointerup', (e) => {
      if (!active) return;
      active = false;
      setFlag(false);
      onMoveVal(fracOf(e), true);
    });
  }

  wireTickFader('aVolHit', (f, force) => {
    const lvl = Math.round(f * 100);
    paintAudioVol(lvl, lvl === 0);
    const now = performance.now();
    if (force || now - volSendAt > 35) {
      volSendAt = now;
      invoke('volume_set', { level: f }).catch(() => {});
    }
  }, (v) => { volDragging = v; });

  wireTickFader('aBrightHit', (f, force) => {
    const lvl = Math.round(f * 100);
    paintBrightness(lvl);
    const now = performance.now();
    if (force || now - brightSendAt > 45) {
      brightSendAt = now;
      invoke('set_brightness', { level: lvl }).catch(() => {});
    }
  }, (v) => { brightDragging = v; });

  // ---------- аудио устройства и встроенный микшер ----------
  const DEV_ICON = {
    headphones: '<svg viewBox="0 0 24 24"><path d="M4 15v-3a8 8 0 0 1 16 0v3" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><rect x="3" y="14" width="4.5" height="7" rx="2" fill="currentColor"/><rect x="16.5" y="14" width="4.5" height="7" rx="2" fill="currentColor"/></svg>',
    headset: '<svg viewBox="0 0 24 24"><path d="M4 14v-2a8 8 0 0 1 16 0v2" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><rect x="3" y="13" width="4.5" height="6.5" rx="2" fill="currentColor"/><rect x="16.5" y="13" width="4.5" height="6.5" rx="2" fill="currentColor"/><path d="M19 19.5c0 1.5-2 2.5-5 2.5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>',
    display: '<svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="12" rx="2" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M8 20h8M12 16v4" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>',
    speakers: '<svg viewBox="0 0 24 24"><rect x="6" y="3" width="12" height="18" rx="2.5" fill="none" stroke="currentColor" stroke-width="1.8"/><circle cx="12" cy="14" r="3.2" fill="none" stroke="currentColor" stroke-width="1.8"/><circle cx="12" cy="7.5" r="1.2" fill="currentColor"/></svg>',
  };

  function syncAudioTabs() {
    document.querySelectorAll('#audioTabs .atab').forEach((b) => b.classList.toggle('active', b.dataset.tab === st.audioTab));
    $('audioList').hidden = st.audioTab !== 'devices';
    $('mixerList').hidden = st.audioTab !== 'mixer';
  }
  async function loadAudioDevices() {
    const list = (await invoke('get_audio_devices').catch(() => null)) || (tauri ? [] : st._demoDevices || []);
    const box = $('audioList');
    box.innerHTML = '';
    for (const dev of list) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'adev' + (dev.active ? ' active' : '');
      btn.dataset.a = 'set-audio-dev';
      btn.dataset.id = dev.id;
      const bat = dev.active && st.device && typeof st.device.battery === 'number' ? `${st.device.battery}%` : (dev.active ? '✓' : '');
      btn.innerHTML = `${DEV_ICON[dev.kind] || DEV_ICON.speakers}<span class="adev-name"></span><span class="adev-chk"></span>`;
      btn.querySelector('.adev-name').textContent = dev.name;
      btn.querySelector('.adev-chk').textContent = bat;
      box.appendChild(btn);
    }
  }
  async function loadAudioMixer() {
    const sessions = (await invoke('get_audio_sessions').catch(() => null)) || (tauri ? [] : st._demoMixer || []);
    const box = $('mixerList');
    box.innerHTML = '';
    if (!sessions.length) {
      const empty = document.createElement('div');
      empty.className = 'amix-empty';
      empty.textContent = T('mixer_empty');
      box.appendChild(empty);
      return;
    }
    for (const s of sessions) {
      const row = document.createElement('div');
      row.className = 'amix-row';
      row.dataset.vol = String(s.volume);
      const mute = document.createElement('button');
      mute.type = 'button';
      mute.className = 'amix-mute' + (s.muted || s.volume === 0 ? ' muted' : '');
      mute.dataset.a = 'app-mute';
      mute.dataset.pid = String(s.pid);
      mute.innerHTML = '<svg class="i-unmuted" viewBox="0 0 24 24"><path d="M4 9.5h3.2L12 5.6v12.8l-4.8-3.9H4a1 1 0 0 1-1-1v-3a1 1 0 0 1 1-1Z" fill="currentColor"/><path d="M15.5 9.2a4 4 0 0 1 0 5.6" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg><svg class="i-muted" viewBox="0 0 24 24"><path d="M4 9.5h3.2L12 5.6v12.8l-4.8-3.9H4a1 1 0 0 1-1-1v-3a1 1 0 0 1 1-1Z" fill="currentColor"/><path d="M16 9.5l5 5m0-5l-5 5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>';
      const name = document.createElement('span');
      name.className = 'amix-name';
      name.textContent = s.name;
      name.title = s.name;
      const hit = document.createElement('div');
      hit.className = 'track-hit amix-hit';
      hit.innerHTML = '<div class="track"><div class="fill"></div></div>';
      const fill = hit.querySelector('.fill');
      fill.style.transform = `scaleX(${s.muted ? 0 : s.volume / 100})`;
      const pct = document.createElement('span');
      pct.className = 'amix-pct';
      pct.textContent = (s.muted ? 0 : s.volume) + '%';

      let drag = false;
      let sentAt = 0;
      const frac = (e) => { const r = hit.getBoundingClientRect(); return Math.min(Math.max((e.clientX - r.left) / (r.width || 1), 0), 1); };
      const push = (f, force) => {
        const lvl = Math.round(f * 100);
        row.dataset.vol = String(lvl);
        fill.style.transform = `scaleX(${f.toFixed(3)})`;
        pct.textContent = lvl + '%';
        mute.classList.toggle('muted', lvl === 0);
        const now = performance.now();
        if (force || now - sentAt > 35) { sentAt = now; invoke('set_app_volume', { pid: s.pid, level: f }).catch(() => {}); }
      };
      hit.addEventListener('pointerdown', (e) => { drag = true; hit.setPointerCapture(e.pointerId); push(frac(e), true); });
      hit.addEventListener('pointermove', (e) => { if (drag) push(frac(e), false); });
      hit.addEventListener('pointerup', (e) => { if (!drag) return; drag = false; push(frac(e), true); });

      row.append(mute, name, hit, pct);
      box.appendChild(row);
    }
  }
  async function refreshAudioDeck() {
    syncAudioTabs();
    const bRow = $('aBrightRow');
    const bNa = $('aBrightNa');
    if (tauri) {
      invoke('get_brightness').then((lvl) => {
        const ok = typeof lvl === 'number';
        if (bRow) bRow.hidden = !ok;
        if (bNa) bNa.hidden = ok;
        if (ok) paintBrightness(lvl);
      }).catch(() => { if (bRow) bRow.hidden = true; if (bNa) bNa.hidden = false; });
    }
    if (st.audioTab === 'mixer') await loadAudioMixer();
    else await loadAudioDevices();
  }

  // ---------- полка, ZIP, QR и буфер обмена (КАРМАН) ----------
  const dragAllBtn = $('shelfDragAllBtn');
  if (dragAllBtn) {
    dragAllBtn.addEventListener('pointerdown', (e) => {
      if (e.button !== 0 || st.shelf.length === 0) return;
      const x0 = e.clientX, y0 = e.clientY;
      const onMove = (ev) => {
        if (Math.hypot(ev.clientX - x0, ev.clientY - y0) > 6) { cleanup(); invoke('shelf_drag_all').catch(() => {}); }
      };
      const cleanup = () => { window.removeEventListener('pointermove', onMove); window.removeEventListener('pointerup', cleanup); };
      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', cleanup);
    });
  }

  function shelfBadge(item) {
    if (item.is_dir) return ['DIR', 'b-dir'];
    const m = /\.([a-z0-9]{1,5})$/i.exec(item.name || '');
    const ext = m ? m[1].toUpperCase() : 'FILE';
    if (ext === 'PDF') return [ext, 'b-pdf'];
    if (/^(PNG|JPG|JPEG|WEBP|GIF|SVG|BMP|ICO|AVIF)$/.test(ext)) return [ext, 'b-img'];
    if (/^(ZIP|RAR|7Z|TAR|GZ|XZ)$/.test(ext)) return [ext, 'b-zip'];
    if (/^(DOC|DOCX|TXT|MD|RTF|XLS|XLSX|PPT|PPTX|CSV)$/.test(ext)) return [ext, 'b-doc'];
    return [ext.slice(0, 4), ''];
  }

  function syncPocketBadge() {
    const b = $('pocketBadge');
    const n = st.shelf.length;
    if (b) { b.hidden = n === 0; b.textContent = String(n); }
  }

  function applyShelf(items) {
    st.shelf = Array.isArray(items) ? items : [];
    $('shelfCount').textContent = String(st.shelf.length);
    $('shelfClearBtn').hidden = st.shelf.length === 0;
    $('shelfZipBtn').hidden = st.shelf.length === 0;
    $('shelfHint').hidden = st.shelf.length > 0;
    if (dragAllBtn) dragAllBtn.hidden = st.shelf.length < 2;
    syncPocketBadge();

    const grid = $('shelfGrid');
    grid.innerHTML = '';
    for (const item of st.shelf) {
      const row = document.createElement('div');
      row.className = 'shelf-item';
      row.title = T('shelf_item_tip', { path: item.path });
      const [badgeTxt, badgeCls] = shelfBadge(item);
      const ico = document.createElement('span');
      ico.className = 'shelf-badge' + (badgeCls ? ' ' + badgeCls : '');
      ico.textContent = badgeTxt;
      const name = document.createElement('span');
      name.className = 'shelf-name';
      name.textContent = item.name;
      row.append(ico, name);
      if (!item.is_dir) {
        const qrBtn = document.createElement('button');
        qrBtn.type = 'button';
        qrBtn.className = 'shelf-qr';
        qrBtn.dataset.a = 'shelf-qr';
        qrBtn.dataset.path = item.path;
        qrBtn.title = T('shelf_qr_tip');
        qrBtn.textContent = T('shelf_qr');
        row.appendChild(qrBtn);
      }
      const rm = document.createElement('button');
      rm.type = 'button';
      rm.className = 'shelf-x';
      rm.dataset.a = 'shelf-remove';
      rm.dataset.path = item.path;
      rm.textContent = '×';
      row.appendChild(rm);

      let clickTimer = null;
      row.addEventListener('pointerdown', (e) => {
        if (e.button !== 0 || e.target.closest('button')) return;
        const x0 = e.clientX, y0 = e.clientY;
        let dragged = false;
        const onMove = (ev) => {
          if (Math.hypot(ev.clientX - x0, ev.clientY - y0) > 6) {
            dragged = true; clearTimeout(clickTimer); clickTimer = null; cleanup();
            invoke('shelf_drag', { path: item.path }).catch(() => {});
          }
        };
        const onUp = (ev) => {
          cleanup();
          if (dragged) return;
          if (ev.detail >= 2) { clearTimeout(clickTimer); clickTimer = null; invoke('shelf_open', { path: item.path }).catch(() => {}); }
          else { clearTimeout(clickTimer); clickTimer = setTimeout(() => { clickTimer = null; invoke('shelf_reveal', { path: item.path }).catch(() => {}); }, 200); }
        };
        const cleanup = () => { window.removeEventListener('pointermove', onMove); window.removeEventListener('pointerup', onUp); };
        window.addEventListener('pointermove', onMove);
        window.addEventListener('pointerup', onUp);
      });
      grid.appendChild(row);
    }
  }

  function showTextQr(text) {
    const clean = (text || '').trim();
    if (!clean) return;
    const svg = QR ? QR.toSvg(clean.slice(0, 130)) : '';
    if (!svg) return;
    st.qrActive = true;
    $('pocketCols').hidden = true;
    $('qrOverlay').hidden = false;
    $('qrFileName').textContent = clean.length > 36 ? clean.slice(0, 36) + '…' : clean;
    $('qrHintText').textContent = T('qr_text_hint');
    $('qrUrlText').textContent = clean;
    $('qrSvgWrap').innerHTML = svg;
  }

  async function startQrShare(path) {
    try {
      const info = tauri
        ? await invoke('shelf_share_start', { path })
        : { url: 'http://192.168.1.42:54321/a7f9c1/design-spec.pdf', name: path.split(/[\\/]/).pop(), size: 482000 };
      if (!info || !info.url) return;
      st.qrActive = true;
      $('pocketCols').hidden = true;
      $('qrOverlay').hidden = false;
      $('qrFileName').textContent = info.name;
      $('qrHintText').textContent = T('qr_hint');
      $('qrUrlText').textContent = info.url;
      $('qrSvgWrap').innerHTML = QR ? QR.toSvg(info.url) : '';
    } catch {
      $('qrHintText').textContent = T('qr_err');
    }
  }
  function stopQrShare() {
    if (!st.qrActive) return;
    st.qrActive = false;
    $('qrOverlay').hidden = true;
    $('pocketCols').hidden = false;
    invoke('shelf_share_stop').catch(() => {});
  }

  function applyClips(items) {
    st.clips = Array.isArray(items) ? items : [];
    $('clipsCount').textContent = String(st.clips.length);
    $('clipsClearBtn').hidden = st.clips.length === 0;
    $('clipsEmpty').hidden = st.clips.length > 0;
    const list = $('clipsList');
    list.innerHTML = '';
    const PIN_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 4.5 19.5 9l-3 1.5-2.5 2.5.5 3.5-2 2-3.5-3.5-4 4-.5-.5 4-4-3.5-3.5 2-2 3.5.5 2.5-2.5Z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg>';
    st.clips.forEach((raw, i) => {
      const item = typeof raw === 'string' ? { id: i + 1, kind: 'text', text: raw, pinned: false } : raw;
      const btn = document.createElement('div');
      btn.setAttribute('role', 'button');
      btn.tabIndex = 0;
      btn.className = 'adev' + (item.pinned ? ' active' : '');
      btn.dataset.a = 'clip-pick';
      btn.dataset.idx = String(i);
      const pinBtn = document.createElement('button');
      pinBtn.type = 'button';
      pinBtn.className = 'clip-pin' + (item.pinned ? ' on' : '');
      pinBtn.dataset.a = 'clip-pin';
      pinBtn.dataset.id = String(item.id);
      pinBtn.title = T('clip_pin');
      pinBtn.innerHTML = PIN_SVG;

      if (item.kind === 'image') {
        btn.title = T('clip_img_tip', { dim: item.text || 'PNG' });
        if (item.preview) {
          const img = document.createElement('img');
          img.className = 'clip-thumb';
          img.src = item.preview;
          img.alt = '';
          btn.appendChild(img);
        }
        const name = document.createElement('span');
        name.className = 'adev-name';
        name.textContent = `${T('image')} · ${item.text || 'PNG'}`;
        const chk = document.createElement('span');
        chk.className = 'adev-chk';
        btn.append(name, chk, pinBtn);
        btn.addEventListener('pointerdown', (e) => {
          if (e.button !== 0 || e.target.closest('.clip-pin')) return;
          const x0 = e.clientX, y0 = e.clientY;
          const onMove = (ev) => { if (Math.hypot(ev.clientX - x0, ev.clientY - y0) > 6) { cleanup(); invoke('clip_drag', { id: item.id }).catch(() => {}); } };
          const cleanup = () => { window.removeEventListener('pointermove', onMove); window.removeEventListener('pointerup', cleanup); };
          window.addEventListener('pointermove', onMove);
          window.addEventListener('pointerup', cleanup);
        });
      } else {
        const txt = item.text || '';
        btn.title = txt.slice(0, 300);
        const name = document.createElement('span');
        name.className = 'adev-name';
        name.textContent = txt.replace(/\s+/g, ' ').trim();
        const chk = document.createElement('span');
        chk.className = 'adev-chk';
        btn.append(name, chk);
        if (txt.trim().length > 0 && txt.trim().length <= 130) {
          const cqr = document.createElement('button');
          cqr.type = 'button';
          cqr.className = 'shelf-qr';
          cqr.dataset.a = 'clip-qr';
          cqr.dataset.idx = String(i);
          cqr.title = T('clip_qr_tip');
          cqr.textContent = 'QR';
          btn.appendChild(cqr);
        }
        btn.appendChild(pinBtn);
      }
      list.appendChild(btn);
    });
  }

  // ---------- батарея, приватность, система, раскладка, Kova ----------
  function applyPower(p, initial) {
    const prev = st.power;
    st.power = p;
    const batt = $('clkBatt');
    batt.hidden = !p.battery;
    batt.classList.toggle('charging', p.ac);
    batt.classList.toggle('low', !p.ac && p.percent <= 20);
    $('clkPct').textContent = p.percent + '%';
    const fillW = Math.max(1.5, 21.5 * p.percent / 100);
    document.querySelectorAll('.bfill').forEach((el) => el.setAttribute('width', fillW));
    $('chPct').textContent = p.percent + '%';
    $('lowPct').textContent = p.percent + '%';
    if (initial || !prev || !p.battery) { render(); return; }
    if (!prev.ac && p.ac) { $('chLbl').textContent = T('charging'); setHud('charge', 2800); }
    else if (p.ac && p.percent >= 100 && prev.percent < 100) { $('chLbl').textContent = T('charged'); setHud('charge', 3200); }
    else if (!p.ac && ((prev.percent > 20 && p.percent <= 20) || (prev.percent > 10 && p.percent <= 10))) setHud('low', 4500);
    else render();
  }

  function applyPrivacy(p) {
    st.privacy = p || { mic: [], cam: [] };
    const { mic, cam } = st.privacy;
    document.body.classList.toggle('mic-on', mic.length > 0);
    document.body.classList.toggle('cam-on', cam.length > 0);
    const chip = $('privLine');
    const txt = $('privText');
    const led = $('privLed');
    if (mic.length || cam.length) {
      chip.hidden = false;
      led.className = 'led ' + (mic.length ? 'amber' : 'green');
      txt.textContent = mic.length ? `${mic[0]} · ${T('mic')}` : `${cam[0]} · ${T('cam')}`;
    } else {
      chip.hidden = true;
    }
    render();
  }

  function applyClipboard(c) {
    let text = '';
    if (c.kind === 'text') text = c.text;
    else if (c.kind === 'image') text = T('image');
    else if (c.kind === 'files') text = `${c.count} ${I18N.plural(L(), c.count, 'files_plural')}`;
    else return;
    $('clipText').textContent = text;
    if (st.hover || st.pinned) return;
    setHud('clip', 1800);
  }

  function applyDevice(d, initial) {
    if (!d || !d.name) return;
    st.device = d;
    if (st.deckTab === 1 && curView === 'deck') loadAudioDevices();
    if (initial || d.silent) { render(); return; }
    $('devIco').innerHTML = DEV_ICON[d.kind] || DEV_ICON.speakers;
    $('devName').textContent = d.name;
    const plural = d.kind === 'headphones' || d.kind === 'speakers';
    $('devSub').textContent = plural ? T('connected_pl') : T('connected_sg');
    const has = typeof d.battery === 'number';
    const box = $('devBatt');
    box.hidden = !has;
    if (has) {
      $('devPct').textContent = d.battery;
      box.classList.toggle('low', d.battery <= 20);
      const ring = box.querySelector('.dfg');
      ring.style.strokeDashoffset = '50.27';
      requestAnimationFrame(() => requestAnimationFrame(() => { ring.style.strokeDashoffset = (50.27 * (1 - d.battery / 100)).toFixed(2); }));
    }
    if (!st.hover && !st.pinned) setHud('device', 3400);
  }

  function fmtRate(bps) {
    const n = bps || 0;
    if (n >= 1024 * 1024) return (n / (1024 * 1024)).toFixed(1) + 'M';
    if (n >= 1024) return Math.round(n / 1024) + 'K';
    return '0';
  }
  function paintLedMeter(id, pct) {
    const el = $(id);
    if (!el) return;
    const lit = Math.round((Math.min(100, Math.max(0, pct)) / 100) * 10);
    [...el.children].forEach((cell, i) => {
      const on = i < lit;
      cell.className = on ? (i >= 8 ? 'on hot' : i >= 6 ? 'on warn' : 'on') : '';
    });
  }
  function applySys(v) {
    st.sys = v;
    const cpu = v?.cpu || 0;
    const mem = v?.mem || 0;
    paintLedMeter('cpuLeds', cpu);
    paintLedMeter('memLeds', mem);
    $('cpuVal').textContent = cpu + '%';
    $('memVal').textContent = mem + '%';
    if (v && v.totalGb) {
      const mr = $('memRow');
      if (mr) mr.title = T('mem_detail', { u: v.usedGb, t: v.totalGb });
    }
    $('netRx').textContent = '↓ ' + fmtRate(v?.rxBps);
    $('netTx').textContent = '↑ ' + fmtRate(v?.txBps);
  }

  function applyMicMute(m) {
    if (!m) return;
    const muted = !!m.muted;
    $('micMuteBtn').classList.toggle('muted', muted);
    island.querySelector('.v-mic').classList.toggle('muted', muted);
    $('micHudState').textContent = muted ? 'MUTE' : 'LIVE';
    if (!m.silent && !st.hover && !st.pinned) setHud('mic', 1500);
  }

  function applyLayout(l) {
    $('langShort').textContent = l.short;
    $('langLong').textContent = l.long;
    if (!st.hover && !st.pinned) setHud('layout', 1300);
  }
  function applyCaps(on) {
    island.querySelector('.v-caps').classList.toggle('lit', !!on);
    $('capsState').textContent = on ? T('caps_on') : T('caps_off');
    if (!st.hover && !st.pinned) setHud('caps', 1400);
  }

  function applyKovaEvent(ev) {
    if (!ev || !ev.title) return;
    st.kova = ev;
    $('kovaTitle').textContent = ev.title;
    $('kovaSub').textContent = ev.subtitle || (ev.path ? T('kova_drag_hint') : '');
    const thumb = $('kovaThumb');
    if (ev.thumb) {
      thumb.style.backgroundImage = `url("${ev.thumb}")`;
      thumb.innerHTML = '';
    } else {
      thumb.style.backgroundImage = '';
      thumb.innerHTML = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="4" y="5" width="16" height="14" rx="2"/><circle cx="12" cy="12" r="3"/></svg>';
    }
    const fBtn = $('kovaFolderBtn');
    if (fBtn) fBtn.hidden = !ev.path;
    setHud('kova', 4200, true);
  }

  // Drag-out прямо из тоста Kova / SnapShot
  const kovaView = $('kovaView');
  if (kovaView) {
    kovaView.addEventListener('pointerdown', (e) => {
      if (e.button !== 0 || e.target.closest('button') || !st.kova?.path) return;
      const x0 = e.clientX, y0 = e.clientY;
      const path = st.kova.path;
      const onMove = (ev) => {
        if (Math.hypot(ev.clientX - x0, ev.clientY - y0) > 6) { cleanup(); invoke('shelf_drag', { path }).catch(() => {}); }
      };
      const cleanup = () => { window.removeEventListener('pointermove', onMove); window.removeEventListener('pointerup', cleanup); };
      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', cleanup);
    });
  }

  function applyUpdate(info) {
    st.update = info || null;
    const badge = $('updBadge');
    const show = !!(info && info.available);
    badge.hidden = !show;
    if (show) badge.title = T('upd_badge', { v: info.version });
  }

  function applyLocale() {
    document.documentElement.lang = L();
    document.querySelectorAll('[data-i18n]').forEach((el) => { el.textContent = T(el.dataset.i18n); });
    document.querySelectorAll('[data-i18n-min]').forEach((el) => { el.textContent = T('min_short', { n: el.dataset.i18nMin }); });
    const wm = pomoWorkMin();
    const pb = $('pomoPresetBtn');
    if (pb) { pb.dataset.t = String(wm); pb.textContent = `${wm}м`; }
    const pq = $('pomoQuickBtn');
    if (pq) { pq.dataset.t = String(wm); pq.textContent = `${wm}м`; }
    $('privLine').title = T('privacy_tip');
    $('soundSettingsBtn').title = T('sound_settings');
    $('muteBtn').title = T('mute_toggle');
    $('dndBtn').title = T('dnd_tip');
    $('micMuteBtn').title = T('mic_mute_tip');
    $('gearBtn').title = T('settings');
    $('shelfZipBtn').title = T('shelf_zip_tip');
    if (dragAllBtn) dragAllBtn.title = T('shelf_drag_all_tip');
    syncEndActionBtn();
    paintStats();
    if (st.media?.active) applyMedia(st.media, true);
  }

  function applySettings(v) {
    st.settings = Object.assign({}, st.settings, v || {});
    reduceMotion = st.settings.animations === false;
    if (st.settings.dwell_ms) DWELL.busy = st.settings.dwell_ms;
    if (typeof st.settings.dnd === 'boolean') {
      st.dnd = st.settings.dnd;
      $('dndBtn').classList.toggle('on', st.dnd);
    }
    if (st.settings.capsule_only) { st.hover = false; st.pinned = false; st.hud = null; }
    SPRING.applyPreset(S, ['w', 'h', 'r', 'rt', 'top'], st.settings.spring_preset);
    island.dataset.border = st.settings.border_style || 'subtle';
    syncAccent();
    $('sysRow').hidden = st.settings.sysload === false;
    lastRect = '';
    applyLocale();
    paint();
    render();
    document.body.classList.toggle('no-motion', reduceMotion);
  }

  // ---------- клики, жесты и скраббинг ----------
  satellite.addEventListener('click', () => {
    st.hover = true;
    setDeckTab(3);
    render();
  });

  island.addEventListener('click', (e) => {
    if (!st.hover && !st.pinned && island.dataset.mode !== 'done' && island.dataset.mode !== 'kova' && st.settings.expand_mode === 'click') {
      st.hover = true;
      render();
      return;
    }
    const tabBtn = e.target.closest('[data-deck-tab]');
    if (tabBtn) { setDeckTab(+tabBtn.dataset.deckTab); return; }

    const t = e.target.closest('[data-t]');
    if (t) { startTimer(+t.dataset.t, t.dataset.kind); return; }

    const b = e.target.closest('[data-a]');
    if (!b) return;
    const a = b.dataset.a;

    if (a === 'quick-focus') { setDeckTab(3); return; }
    if (a === 'tpause') pauseTimer();
    else if (a === 'tstop') stopTimer();
    else if (a === 'tplus') addMinute();
    else if (a === 'tcustom-start') startTimer(customMin, 'plain');
    else if (a === 'cycle-end-action') {
      const order = ['sound', 'silent', 'sleep'];
      const next = order[(order.indexOf(st.settings.timer_end_action || 'sound') + 1) % order.length];
      st.settings.timer_end_action = next;
      syncEndActionBtn();
      invoke('set_setting', { key: 'timer_end_action', value: next }).catch(() => {});
    }
    else if (a === 'break') {
      clearHud();
      const next = b.dataset.nextKind === 'work' ? [pomoWorkMin(), 'work'] : [pomoBreakMin(), 'break'];
      startTimer(next[0], next[1]);
    }
    else if (a === 'dismiss') clearHud();
    else if (a === 'settings') invoke('open_settings').catch(() => {});
    else if (a === 'privacy-settings') invoke('open_privacy_settings').catch(() => {});
    else if (a === 'sound-settings') invoke('open_sound_settings').catch(() => {});
    else if (a === 'audio-tab') {
      st.audioTab = b.dataset.tab === 'mixer' ? 'mixer' : 'devices';
      refreshAudioDeck();
    }
    else if (a === 'set-audio-dev') {
      invoke('set_audio_device', { id: b.dataset.id }).then(() => loadAudioDevices()).catch(() => {});
    }
    else if (a === 'app-mute') {
      const pid = +b.dataset.pid;
      invoke('toggle_app_mute', { pid }).then((muted) => {
        b.classList.toggle('muted', !!muted);
        const row = b.closest('.amix-row');
        if (row) {
          const vol = +(row.dataset.vol || 100);
          row.querySelector('.fill').style.transform = `scaleX(${muted ? 0 : vol / 100})`;
          row.querySelector('.amix-pct').textContent = (muted ? 0 : vol) + '%';
        }
      }).catch(() => {});
    }
    else if (a === 'mute-toggle') invoke('volume_mute_toggle').catch(() => {});
    else if (a === 'mic-mute-toggle') invoke('mic_mute_toggle').catch(() => {});
    else if (a === 'toggle-dnd') {
      st.dnd = !st.dnd;
      st.settings.dnd = st.dnd;
      $('dndBtn').classList.toggle('on', st.dnd);
      invoke('set_setting', { key: 'dnd', value: st.dnd }).catch(() => {});
    }
    else if (a === 'open-update') {
      if (st.update && (st.update.portable_url || st.update.download_url)) {
        $('updBadge').textContent = '0%';
        invoke('install_update').catch(() => {
          $('updBadge').textContent = '↑';
          if (st.update?.url) invoke('open_release_url', { url: st.update.url }).catch(() => {});
        });
      } else if (st.update?.url) invoke('open_release_url', { url: st.update.url }).catch(() => {});
    }
    else if (a === 'shelf-paste') invoke('shelf_from_clipboard').catch(() => {});
    else if (a === 'shelf-clear') invoke('shelf_clear').catch(() => {});
    else if (a === 'shelf-remove') invoke('shelf_remove', { path: b.dataset.path }).catch(() => {});
    else if (a === 'shelf-zip') {
      b.textContent = '…';
      invoke('shelf_zip').then(() => { b.textContent = '✓'; setTimeout(() => { b.textContent = T('shelf_zip'); }, 1100); })
        .catch(() => { b.textContent = T('shelf_zip'); });
    }
    else if (a === 'shelf-qr') startQrShare(b.dataset.path);
    else if (a === 'clip-qr') {
      e.stopPropagation();
      const item = st.clips[+b.dataset.idx];
      if (item) showTextQr(typeof item === 'string' ? item : item.text);
    }
    else if (a === 'qr-stop') stopQrShare();
    else if (a === 'clips-clear') invoke('clips_clear').catch(() => {});
    else if (a === 'clip-pin') { e.stopPropagation(); const id = +b.dataset.id; if (id) invoke('clip_pin', { id }).catch(() => {}); }
    else if (a === 'clip-pick') {
      if (e.target.closest('.clip-pin, .shelf-qr')) return;
      const item = st.clips[+b.dataset.idx];
      if (item) {
        const payload = typeof item === 'string' ? { text: item } : { id: item.id, text: item.kind === 'text' ? item.text : null };
        invoke('clip_copy', payload).then((ok) => {
          if (ok === false) return;
          const chk = b.querySelector('.adev-chk');
          if (chk) { chk.textContent = '✓'; setTimeout(() => { chk.textContent = ''; }, 900); }
        }).catch(() => {});
      }
    }
    else if (a === 'kova-folder') {
      if (st.kova?.path) invoke('open_file_folder', { path: st.kova.path }).catch(() => {});
      clearHud();
    }
    else if (a === 'cycle-media') invoke('media_cycle').catch(() => {});
    else media(a);
  });

  // Двойной клик по обложке — пауза; СКМ по острову — Mute.
  $('mTop').addEventListener('dblclick', (e) => { if (!e.target.closest('button')) media('toggle'); });
  island.addEventListener('auxclick', (e) => {
    if (e.button === 1) { e.preventDefault(); invoke('volume_mute_toggle').catch(() => {}); }
  });

  // Контекстное колёсико: списки → скролл, таймер → минуты, плеер → перемотка ±5с, остальное → громкость/яркость.
  let swipeAcc = 0;
  let swipeLock = 0;
  island.addEventListener('wheel', (e) => {
    const scrollBox = e.target.closest('.audio-list, .pocket-list');
    if (scrollBox && scrollBox.scrollHeight > scrollBox.clientHeight) return;

    if (e.target.closest('#focusLeftWell') && !timer.running()) {
      customMin = Math.min(180, Math.max(1, (customDirty ? customMin : pomoWorkMin()) + (e.deltaY < 0 ? 1 : -1)));
      customDirty = true;
      live();
      return;
    }
    if (e.target.closest('#hubMediaWell') && st.media.active && st.media.dur && !e.shiftKey) {
      let cur = st.media.pos || 0;
      if (st.media.playing && st.media.updated) cur += (Date.now() - st.media.updated) / 1000;
      const nextSec = Math.min(st.media.dur, Math.max(0, cur + (e.deltaY < 0 ? 5 : -5)));
      st.media.pos = nextSec;
      st.media.updated = Date.now();
      tickProgress();
      invoke('media_seek', { seconds: nextSec }).catch(() => {});
      return;
    }

    if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) {
      if (!st.media.active || st.mediaHidden || Date.now() < swipeLock) return;
      swipeAcc += e.deltaX;
      if (Math.abs(swipeAcc) > 70) { media(swipeAcc > 0 ? 'next' : 'prev'); swipeAcc = 0; swipeLock = Date.now() + 700; }
      return;
    }
    wheelUntil = Date.now() + 1200;
    if (e.shiftKey) invoke('step_brightness', { delta: e.deltaY < 0 ? 5 : -5 }).catch(() => {});
    else invoke('volume_step', { delta: e.deltaY < 0 ? 0.02 : -0.02 }).catch(() => {});
  }, { passive: true });

  // Перемотка по трекбару с живым таймкодом при наведении.
  const seekEl = $('seek');
  const seekTip = $('seekTip');
  let seeking = false;
  function seekFraction(e) {
    const r = seekEl.getBoundingClientRect();
    return Math.min(Math.max((e.clientX - r.left) / (r.width || 1), 0), 1);
  }
  function updateSeekTip(e, f) {
    if (!seekTip || !st.media.dur) return;
    seekTip.hidden = false;
    seekTip.style.left = `${(f * 100).toFixed(1)}%`;
    seekTip.textContent = fmt(Math.floor(f * st.media.dur));
  }
  seekEl.addEventListener('pointermove', (e) => {
    if (!st.media.active || !st.media.dur) return;
    const f = seekFraction(e);
    updateSeekTip(e, f);
    if (seeking) {
      $('fill').style.transform = `scaleX(${f.toFixed(4)})`;
      $('tCur').textContent = fmt(Math.floor(f * st.media.dur));
      $('tLeft').textContent = '-' + fmt(Math.floor(st.media.dur - f * st.media.dur));
    }
  });
  seekEl.addEventListener('pointerleave', () => { if (!seeking && seekTip) seekTip.hidden = true; });
  seekEl.addEventListener('pointerdown', (e) => {
    if (!st.media.active || !st.media.dur) return;
    seeking = true;
    seekEl.classList.add('drag');
    seekEl.setPointerCapture(e.pointerId);
    const f = seekFraction(e);
    updateSeekTip(e, f);
    $('fill').style.transform = `scaleX(${f.toFixed(4)})`;
  });
  seekEl.addEventListener('pointerup', (e) => {
    if (!seeking) return;
    seeking = false;
    seekEl.classList.remove('drag');
    if (seekTip) seekTip.hidden = true;
    const sec = seekFraction(e) * st.media.dur;
    st.media.pos = sec;
    st.media.updated = Date.now();
    invoke('media_seek', { seconds: sec }).catch(() => {});
  });

  // Клавиатура внутри раскрытого острова: 1–4 вкладки, Space пауза, Esc свернуть.
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (st.qrActive) { stopQrShare(); return; }
      if (st.pinned || st.hover) { st.pinned = false; st.hover = false; render(); }
      return;
    }
    if (island.dataset.mode === 'deck' && ['1', '2', '3', '4'].includes(e.key)) {
      setDeckTab(Number(e.key) - 1);
      return;
    }
    if (e.key === ' ' && island.dataset.mode === 'deck' && st.deckTab === 0 && !e.target.closest('button')) {
      e.preventDefault();
      media('toggle');
    }
  });

  // ---------- события Rust ----------
  function onHover(on) {
    clearTimeout(hoverTimer);
    if (st.settings.capsule_only) return;
    if (on) {
      if (st.hover || st.pinned) { st.hover = true; return; }
      if ((st.settings.expand_mode || 'hover') !== 'hover') return;
      st.pending = true;
      render();
      hoverTimer = setTimeout(() => { st.pending = false; st.hover = true; if (st.deckTab === 1) refreshAudioDeck(); render(); }, st.topbusy ? DWELL.busy : DWELL.normal);
    } else {
      if (st.pending) { st.pending = false; render(); }
      if (st.hover) {
        hoverTimer = setTimeout(() => {
          st.hover = false;
          if (!st.pinned && st.qrActive) stopQrShare();
          render();
        }, 220);
      }
    }
  }
  function onHotkey(kind) {
    if (kind === 'toggle') {
      if (st.settings.capsule_only) return;
      st.pinned = !st.pinned;
      if (!st.pinned) { st.hover = false; if (st.qrActive) stopQrShare(); }
      else if (st.deckTab === 1) refreshAudioDeck();
      render();
    } else if (kind === 'timer') {
      if (timer.running()) pauseTimer();
      else startTimer(pomoWorkMin(), 'work');
    }
  }

  listen('hover', (e) => onHover(!!e.payload));
  document.documentElement.addEventListener('mouseleave', () => { if (st.hover && !st.pinned) onHover(false); });
  listen('hotkey', (e) => onHotkey(e.payload));
  listen('capsule-mode', (e) => {
    capsuleFlash = e.payload ? T('capsule_on') : T('capsule_off');
    clearTimeout(capsuleFlashTimer);
    capsuleFlashTimer = setTimeout(() => { capsuleFlash = ''; render(); }, 1100);
    render();
  });
  listen('drag-hover', (e) => {
    st.dragHover = !!e.payload;
    if (st.dragHover) setDeckTab(2, false);
    render();
  });
  listen('shelf', (e) => applyShelf(e.payload));
  listen('clips', (e) => applyClips(e.payload));
  listen('update', (e) => applyUpdate(e.payload));
  listen('update-progress', (e) => {
    const badge = $('updBadge');
    if (badge && !badge.hidden) {
      const p = Math.min(100, Math.max(0, Number(e.payload) || 0));
      badge.textContent = p >= 100 ? '✓' : `${p}%`;
    }
  });
  listen('topbusy', (e) => { st.topbusy = !!e.payload; render(); });
  listen('fullscreen', (e) => { st.full = !!e.payload; render(); });
  listen('system-theme', (e) => { st.systemLight = !!(e.payload && e.payload.light); render(); });
  listen('media', (e) => applyMedia(e.payload, false));
  listen('art', (e) => setArt(e.payload || null));
  listen('power', (e) => applyPower(e.payload, false));
  listen('privacy', (e) => applyPrivacy(e.payload));
  listen('clipboard', (e) => applyClipboard(e.payload));
  listen('settings', (e) => applySettings(e.payload));
  listen('device', (e) => applyDevice(e.payload, false));
  listen('layout', (e) => applyLayout(e.payload));
  listen('caps', (e) => applyCaps(e.payload));
  listen('kova-event', (e) => applyKovaEvent(e.payload));
  listen('screen', () => { lastRect = ''; render(); });
  listen('sys', (e) => applySys(e.payload));
  listen('stats', (e) => {
    if (!e.payload) return;
    st.pomodoros = e.payload.pomodoros || 0;
    st.streak = e.payload.streak || 0;
    if (Array.isArray(e.payload.days)) st.days = e.payload.days;
    paintStats();
    live();
  });
  listen('volume', (e) => {
    applyVolume(e.payload);
    if (!e.payload.silent) setHud('volume', 1600, Date.now() < wheelUntil);
  });
  listen('mic-mute', (e) => applyMicMute(e.payload));
  listen('brightness', (e) => {
    if (!e.payload) return;
    if (!brightDragging) paintBrightness(e.payload.level);
    if (!e.payload.silent) setHud('bright', 1600, Date.now() < wheelUntil);
  });

  function finishPerf() {
    if (!perf) return;
    const p = perf; perf = null;
    if (p.n < 2) return;
    invoke('perf', { label: `${p.label} -> ${island.dataset.mode}`, frames: p.n, ms: Math.round(performance.now() - p.t0), avg: +(p.sum / p.n).toFixed(1), max: +p.max.toFixed(1) }).catch(() => {});
  }

  // ---------- старт ----------
  restoreTimer();
  window.addEventListener('resize', () => { lastRect = ''; render(); });
  paint();
  render();

  if (tauri) {
    invoke('snapshot').then((s) => {
      if (!s) return;
      if (s['system-theme']) st.systemLight = !!s['system-theme'].light;
      if (s.settings) applySettings(s.settings);
      if (s.power) applyPower(s.power, true);
      if (s.volume) applyVolume(s.volume);
      if (s['mic-mute']) applyMicMute(s['mic-mute']);
      if (s.privacy) applyPrivacy(s.privacy);
      if (s.device) applyDevice(s.device, true);
      if (s.shelf) applyShelf(s.shelf);
      if (s.clips) applyClips(s.clips);
      if (s.update) applyUpdate(s.update);
      if (s.sys) applySys(s.sys);
      if (s.stats) {
        st.pomodoros = s.stats.pomodoros || 0;
        st.streak = s.stats.streak || 0;
        if (Array.isArray(s.stats.days)) st.days = s.stats.days;
        paintStats();
      }
      if (s.art !== undefined) setArt(s.art || null);
      if (s.media) applyMedia(s.media, true);
      render();
    }).catch(() => {});
  } else {
    // Автономный режим предпросмотра в обычном браузере (для визуальной проверки UI).
    const q = new URLSearchParams(location.search);
    document.body.style.background = q.get('theme') === 'aluminum' ? '#dcdde2' : '#121318';
    st._demoDevices = [
      { id: '1', name: 'AirPods Pro 2', kind: 'headphones', active: true },
      { id: '2', name: 'Монитор HDMI', kind: 'display', active: false },
      { id: '3', name: 'Динамики Realtek', kind: 'speakers', active: false },
    ];
    st._demoMixer = [
      { pid: 1, name: 'Spotify', volume: 78, muted: false },
      { pid: 2, name: 'Discord', volume: 100, muted: false },
      { pid: 3, name: 'Chrome', volume: 45, muted: true },
    ];
    st.device = { name: 'AirPods Pro 2', kind: 'headphones', battery: 84, silent: true };
    st.days = [1, 3, 0, 2, 4, 2, 3];
    st.streak = 4;
    st.pomodoros = 3;
    applySettings({ backdrop: q.get('theme') || 'graphite', lang: q.get('lang') || 'ru', sysload: true, animations: true });
    applyVolume({ level: 68, muted: false, silent: true });
    paintBrightness(80);
    applySys({ cpu: 28, mem: 68, usedGb: 10.9, totalGb: 16, rxBps: 4_400_000, txBps: 620_000 });
    applyPrivacy({ mic: ['Discord'], cam: [] });
    applyShelf([
      { path: 'C:\\Users\\demo\\design-spec-v1.pdf', name: 'design-spec-v1.pdf', is_dir: false },
      { path: 'C:\\Users\\demo\\SnapShot_19-54.png', name: 'SnapShot_19-54.png', is_dir: false },
    ]);
    applyClips([
      { id: 1, kind: 'text', text: 'cargo clippy --all-targets -- -D warnings', pinned: true },
      { id: 2, kind: 'text', text: 'https://github.com/raiyaxkrash/dynamic-island', pinned: false },
    ]);
    if (q.get('nomedia') !== '1') {
      applyMedia({ active: true, playing: true, title: 'Midnight City', artist: 'M83 — Hurry Up, We\'re Dreaming', app: 'Spotify', sessions: 2, sessionIndex: 0, pos: 151, dur: 243, updated: Date.now() }, true);
    }
    if (q.get('timer') === '1') startTimer(19, 'work');
    const stateParam = q.get('state') || 'deck';
    if (stateParam === 'deck') {
      st.pinned = true;
      setDeckTab(Number(q.get('tab') || 0), true);
      if (q.get('audioTab') === 'mixer') { st.audioTab = 'mixer'; refreshAudioDeck(); }
    } else if (stateParam === 'kova') {
      applyKovaEvent({ source: 'snapshot', kind: 'screenshot', title: 'SnapShot · Скопировано', subtitle: '1240 × 720 · Тяните в чат', path: 'C:\\SnapShot.png' });
    } else if (stateParam === 'volume') {
      setHud('volume', 60000, true);
    } else if (stateParam === 'layout') {
      applyLayout({ short: 'RU', long: 'Русская' });
    } else if (stateParam === 'mini') {
      st.pinned = false;
      startTimer(19, 'work');
    }
    paintStats();
    render();
  }
})();
