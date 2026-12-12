// Логика острова: выбирает, что показать, плавно меняет размер и сообщает Rust-части,
// где остров на экране и можно ли сейчас ловить мышь.
(() => {
  const { invoke } = window.__TAURI__.core;
  const { listen } = window.__TAURI__.event;
  const I18N = window.DI_I18N;
  const $ = (id) => document.getElementById(id);
  const island = $('island');
  const pdots = $('pdots');
  const views = [...document.querySelectorAll('.view')];
  const $$home = document.querySelector('.v-home');
  const quick = window.DI_QUICK;
  $('eqButton').insertAdjacentHTML('beforeend', quick.icon('audio'));
  const minimal = () => st.settings.compact_hub !== false;
  const panelCovers = [];
  for (const header of document.querySelectorAll('.p-head')) {
    const cover = document.createElement('button');
    cover.type = 'button';
    cover.className = 'art hub-cover empty';
    cover.dataset.a = 'show-media';
    header.append(cover);
    panelCovers.push(cover);
  }
  const mediaRestore = $('mediaRestore');
  const L = () => I18N.resolveLang(st.settings.lang);
  const T = (k, v) => I18N.t(L(), k, v);
  // Анимации выключаются только своей настройкой в трее. Системный флаг «уменьшить движение»
  // не слушаем: его часто выключают твикеры (Atlas OS и подобные), и остров начинает прыгать.
  let reduceMotion = false;

  // ширина, высота, скругление
  const SIZE = {
    hidden: [90, 26, 13],
    sliver: [150, 5, 5],
    sliverHot: [170, 7, 6],
    idle: [124, 30, 15],
    mini: [206, 32, 16],
    tmini: [150, 32, 16],
    home: [500, 116, 30],
    music: [392, 166, 38],
    audio: [384, 120, 26],
    devices: [404, 150, 28],
    shelf: [412, 132, 28],
    clips: [412, 132, 28],
    peek: [330, 54, 27],
    volume: [290, 36, 18],
    bright: [290, 36, 18],
    charge: [290, 36, 18],
    low: [290, 36, 18],
    clip: [330, 40, 20],
    device: [330, 52, 26],
    layout: [176, 36, 18],
    caps: [196, 36, 18],
    mic: [206, 36, 18],
    done: [420, 62, 31],
  };
  const VIEW = { sliverHot: 'sliver' };
  const topMargin = () => (typeof st?.settings?.top_margin === 'number' ? st.settings.top_margin : 6);
  // Сколько держать курсор над островом, прежде чем он раскроется.
  // Над вкладками и заголовками дольше, чтобы остров не выскакивал, когда тянешься к вкладке.
  const DWELL = { normal: 90, busy: 450 }; // busy меняется в настройках

  // эквалайзеры: внешний столбик «приседает» на паузе, внутренний дышит
  document.querySelectorAll('.eq').forEach((e) => { e.innerHTML = '<i><b></b></i>'.repeat(5); });
  // каждый экран сразу своего размера: остров при росте «открывает» его, текст не прыгает
  for (const v of views) {
    v.inert = true;
    const [w, h] = SIZE[v.dataset.view];
    v.style.width = w + 'px';
    v.style.height = h + 'px';
  }

  const st = {
    media: { active: false },
    mediaHidden: false,
    preferHome: false,
    power: null,
    volume: null,
    hover: false,
    pinned: false,
    dragHover: false,
    subview: null,
    pending: false,
    hud: null,
    device: null,
    peripherals: [],
    shelf: [],
    clips: [],
    update: null,
    dnd: false,
    full: false,
    topbusy: false,
    privacy: { mic: [], cam: [] },
    settings: { sounds: true, top_margin: 6, lang: 'auto' },
    demo: false,
    sys: null,
    pomodoros: 0,
    pausedSince: 0,
  };
  let hudTimer = null;
  let hoverTimer = null;
  let wheelUntil = 0;
  let volumeTimer;
  let inlineVolume = false;
  let audioParent = false;
  let undoTimer;
  let lastRect = '';
  let customOpen = false;
  let customMin = 10;

  // ---------- пружины ----------
  // Размер и форму ведёт затухающая пружина (утилиты в ui/spring.js).
  const SPRING = window.DI_SPRING;
  const uiScale = () => Math.min(1.15, Math.max(0.85, (st.settings.ui_scale || 100) / 100));
  const pomoWorkMin = () => st.settings.pomo_work_min || 25;
  const pomoBreakMin = () => st.settings.pomo_break_min || 5;
  const S = {
    w: SPRING.create(124),
    h: SPRING.create(30),
    r: SPRING.create(15),
    rt: SPRING.create(15),
    top: SPRING.create(6),
    x: SPRING.create(0, 220, 20), // лёгкий сдвиг вбок при переключении трека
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
    const dotY = Math.max(2, S.top.v + (h * sc) / 2 - 7.5);
    pdots.style.transform = `translate(${((w * sc) / 2 + 7 + S.x.v).toFixed(2)}px, ${dotY.toFixed(2)}px)`;
  }
  function setTargets(w, h, r, rt, top) {
    for (const [s, t] of [[S.w, w], [S.h, h], [S.r, r], [S.rt, rt], [S.top, top]]) {
      if (s.t !== t) { s.from = s.v; s.t = t; }
    }
    if (reduceMotion) {
      for (const s of Object.values(S)) { s.v = s.t; s.vel = 0; }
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
  // Старый экран гаснет сразу, новый включается, когда остров прошёл больше половины пути
  // (или через 200 мс, если путь короткий). Так содержимое не мелькает обрезанным.
  let curView = '';
  let nextView = '';
  let nextAt = 0;
  function requestView(v) {
    if (v === curView && !nextView) return;
    if (v === nextView) return;
    for (const el of views) if (el.dataset.view === curView) {
      el.classList.remove('on');
      el.inert = true;
    }
    curView = '';
    nextView = v;
    nextAt = performance.now() + 200;
    if (!raf || reduceMotion) { showView(); return; }
    // страховка: если кадры почему-то не идут, экран всё равно появится
    clearTimeout(viewTimer);
    viewTimer = setTimeout(showView, 240);
  }
  let viewTimer = null;
  function progress() {
    let p = 1;
    for (const s of [S.w, S.h]) {
      const span = Math.abs(s.t - s.from);
      if (span > 1) p = Math.min(p, 1 - Math.abs(s.t - s.v) / span);
    }
    return p;
  }
  function maybeShowView() {
    if (nextView && (progress() > 0.55 || performance.now() > nextAt)) showView();
  }
  function showView() {
    if (!nextView) return;
    for (const el of views) {
      el.inert = el.dataset.view !== nextView;
      el.classList.toggle('on', !el.inert);
    }
    curView = nextView;
    nextView = '';
  }

  // Домашний экран и панели измеряют свою естественную высоту по содержимому.
  function measureHeight(el, maxH) {
    el.style.height = 'auto';
    const h = Math.ceil(el.offsetHeight);
    return maxH ? Math.min(h, maxH) : h;
  }
  const MINI_SIZES = {
    compact: [152, 26, 13],
    normal:  [206, 32, 16],
    large:   [244, 36, 18],
  };
  function sizeOf(m) {
    if (m === 'idle') {
      const showClk = st.settings.capsule_only
        ? st.settings.capsule_clock !== false
        : st.settings.idle_style === 'clock';
      return [showClk && st.settings.clock_seconds ? 140 : 124, 30, 15];
    }
    if (m === 'mini') return MINI_SIZES[st.settings.capsule_size] || MINI_SIZES.normal;
    if (m === 'home' && minimal()) return [392, 166, 38];
    if (m === 'home') return [500, measureHeight($$home), 30];
    if (minimal() && ['audio', 'devices', 'shelf', 'clips'].includes(m)) {
      const el = document.querySelector(`[data-view="${m}"]`);
      const max = Math.min(208, Math.floor((innerHeight - topMargin() - 3) / uiScale()));
      return [392, Math.max(166, measureHeight(el, max)), 32];
    }
    if (m === 'audio') return [384, measureHeight(document.querySelector('[data-view="audio"]'), 172), 26];
    if (m === 'devices') return [404, measureHeight(document.querySelector('[data-view="devices"]'), 224), 28];
    if (m === 'shelf') return [412, measureHeight(document.querySelector('[data-view="shelf"]'), 172), 28];
    if (m === 'clips') return [412, measureHeight(document.querySelector('[data-view="clips"]'), 172), 28];
    return SIZE[m];
  }

  // ---------- выбор состояния ----------
  let capsuleFlash = '';
  let capsuleFlashTimer = null;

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
  // Музыка на паузе дольше трёх минут — сворачиваемся, чтобы обложка не висела часами.
  // При наведении плеер по-прежнему открывается.
  function longPaused() {
    return st.settings.hide_paused !== false && !st.media.playing && st.pausedSince && Date.now() - st.pausedSince > 180000;
  }
  setInterval(() => { if (!st.hover && !st.pinned && !st.hud && mode() !== island.dataset.mode) render(); }, 5000);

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
    if (st.dragHover) return 'shelf';
    const expanded = st.hover || st.pinned;
    if (st.hud && (st.hud.force || !expanded)) return st.hud.type;
    if (expanded) {
      if (st.subview === 'timer' || st.subview === 'stats') return 'home';
      if (st.subview) return st.subview;
      return st.media.active && !st.mediaHidden && !st.preferHome ? 'music' : 'home';
    }
    const c = compact();
    if (c === 'sliver' && st.pending) return 'sliverHot';
    return c;
  }

  function render() {
    const m = mode();
    if (inlineVolume && (m !== 'music' || st.settings.inline_volume === false)) hideVolume();
    island.classList.toggle('minimal', minimal());
    island.dataset.panel = st.subview || '';
    if (m === 'home' && minimal()) {
      $('quickTitle').textContent = T(st.subview === 'stats' ? 'q_stats' : 'q_timer');
    }
    for (const cover of panelCovers) cover.hidden = !minimal() || !st.media.active;
    const v = VIEW[m] || m;
    const capOnly = !!st.settings.capsule_only;
    island.dataset.mode = m;
    island.dataset.capSize = st.settings.capsule_size || 'normal';
    island.classList.toggle('playing', !!st.media.playing && !st.mediaHidden);
    island.classList.toggle('drag-over', !capOnly && !!st.dragHover);
    mediaRestore.hidden = !(st.media.active && (st.mediaHidden || st.preferHome));
    if (['home','audio','devices','shelf','clips'].includes(m)) {
      document.querySelector(`[data-view="${m}"]`).style.width = (minimal() ? 392 : SIZE[m][0]) + 'px';
    }
    const [w, h, r] = sizeOf(m);
    if (m === 'idle' || m === 'mini' || m === 'tmini' || m === 'home' || m === 'audio' || m === 'devices' || m === 'shelf' || m === 'clips') {
      const viewEl = document.querySelector(`[data-view="${m}"]`);
      if (viewEl) {
        viewEl.style.width = w + 'px';
        viewEl.style.height = h + 'px';
      }
    }
    const sliver = v === 'sliver';
    const top = topMargin();
    const showIdleClk = capsuleFlash || (capOnly ? st.settings.capsule_clock !== false : st.settings.idle_style === 'clock');
    island.dataset.idle = showIdleClk ? 'clock' : 'pill';
    island.classList.toggle('stealth', !capOnly && m === 'idle' && st.settings.idle_style === 'hidden' && !st.pending);
    setTargets(w, h, r, sliver ? 0 : r, sliver ? 0 : top);
    requestView(v);

    // Зона попадания курсора: в режиме «Просто капсула» остров на 100% прозрачен для мыши.
    const sc = uiScale();
    const sw = w * sc;
    const sh = h * sc;
    const expMode = st.settings.expand_mode || 'hover';
    const interactive = (!capOnly && (st.hover || st.pinned || st.dragHover)) || m === 'done';
    const allowOverMax = !st.topbusy || st.settings.over_maximized === 'pill';
    const clickTrigger = !capOnly && !interactive && expMode === 'click' && allowOverMax && (m === 'idle' || m === 'mini' || m === 'tmini') && st.settings.idle_style !== 'hidden';
    const wheelOnly = !capOnly && !interactive && !!st.settings.wheel_collapsed && allowOverMax && (m === 'idle' || m === 'mini' || m === 'tmini');
    if ((capOnly && m !== 'done') || m === 'hidden' || (!interactive && expMode === 'hotkey')) {
      sendRect(0, 0, 0, 0, false);
    } else if (sliver) {
      sendRect((innerWidth - 96 * sc) / 2, 0, 96 * sc, 7, false);
    } else if (!interactive) {
      sendRect((innerWidth - sw) / 2, 0, sw, top + sh, wheelOnly || clickTrigger);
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

  const HUD_PRIO = { done: 100, low: 80, device: 60, charge: 60, peek: 40, volume: 30, bright: 30, clip: 20, layout: 10, caps: 10, mic: 30 };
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
  function clearHud() {
    clearTimeout(hudTimer);
    st.hud = null;
    render();
  }

  // ---------- текст, который меняется со временем ----------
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
    const timeEl = document.querySelector('.v-home .time');
    if (timeEl) timeEl.style.fontSize = st.settings.clock_seconds ? '20px' : '';
    const clockText = `${hStr}:${pad(d.getMinutes())}${secStr}`;
    setLive('time', clockText);
    const idleClk = document.querySelector('.idle-clk');
    if (idleClk) idleClk.textContent = capsuleFlash || clockText;
    const date = d.toLocaleDateString(lang === 'en' ? 'en-US' : 'ru-RU', { weekday: 'short', day: 'numeric', month: 'short' });
    setLive('date', !minimal() && st.pomodoros ? `${date} · 🍅 ${st.pomodoros}` : date);

    const running = timer.running();
    island.classList.toggle('has-timer', running);
    island.classList.toggle('tpaused', running && timer.paused);
    $('presets').classList.toggle('away', running || (!minimal() && customOpen));
    $('tCustom').classList.toggle('away', running || (!minimal() && !customOpen));
    $('tRun').classList.toggle('away', !running);
    if (running) {
      const left = timer.left();
      if (left <= 0 && !timer.paused) { finishTimer(); return; }
      setLive('tleft', fmt(left));
      setLive('tlabel', timer.paused ? T('paused') : timer.label());
      const off = (50.27 * (1 - left / timer.total)).toFixed(2);
      document.querySelectorAll('.ring .rfg').forEach((c) => { c.style.strokeDashoffset = off; });
    }
    if (curView === 'music' || nextView === 'music') tickProgress();
  }
  setInterval(live, 250);

  // ---------- таймер и помодоро ----------
  const timer = {
    total: 0,
    end: 0,
    rest: 0,
    paused: false,
    min: 0,
    kind: '',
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
      if (!t || !t.total) return;
      if (!t.paused && t.end <= Date.now()) { localStorage.removeItem(TIMER_KEY); return; }
      Object.assign(timer, t);
    } catch { /* ignore */ }
  }
  function startTimer(min, kind) {
    customOpen = false;
    if (st.subview === 'timer') {
      st.subview = null;
      st.preferHome = false;
    }
    timer.total = min * 60;
    timer.min = min;
    timer.end = Date.now() + timer.total * 1000;
    timer.paused = false;
    timer.kind = kind || 'plain';
    saveTimer();
    render();
  }
  function setCustomMin(next) {
    customMin = Math.min(180, Math.max(1, next));
    $('tCustomVal').textContent = T('min_short', { n: customMin });
    const pomoBtn = $('pomoPresetBtn');
    if (pomoBtn) {
      const wm = pomoWorkMin();
      pomoBtn.dataset.t = String(wm);
      pomoBtn.textContent = T('pomodoro_n', { n: wm });
    }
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
  function stopTimer() {
    timer.total = 0;
    if (st.subview === 'timer') st.subview = null;
    saveTimer();
    render();
  }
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
    chime();
    setHud('done', 12000, true);
  }

  let audio;
  function chime() {
    const vol = st.settings.sound_volume ?? 70;
    if (!st.settings.sounds || vol <= 0) return;
    const peak = 0.2 * (vol / 100);
    try {
      audio = audio || new AudioContext();
      if (audio.state === 'suspended') audio.resume().catch(() => {});
      const t0 = audio.currentTime;
      [0, 0.75].forEach((rep) => [880, 1174.7, 1568].forEach((f, i) => {
        const t = t0 + rep + i * 0.16;
        const o = audio.createOscillator();
        const g = audio.createGain();
        o.type = 'sine';
        o.frequency.value = f;
        g.gain.setValueAtTime(0, t);
        g.gain.linearRampToValueAtTime(peak, t + 0.02);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.9);
        o.connect(g).connect(audio.destination);
        o.start(t);
        o.stop(t + 1);
      }));
    } catch { /* без звука */ }
  }

  // ---------- музыка ----------
  let trackKey = '';
  let artSrc = null;
  let artTimer = null;
  let autoAccent = '#8fd6ff';

  function syncAccent() {
    const custom = st.settings.accent_color;
    island.style.setProperty('--accent', custom && custom !== 'auto' ? custom : autoAccent);
  }

  function tickProgress() {
    if (seeking || inlineVolume) return;
    const m = st.media;
    const bar = $('bar');
    if (!m.active || !m.dur) { bar.classList.add('off'); return; }
    bar.classList.remove('off');
    let cur = m.pos;
    if (m.playing && m.updated) cur += (Date.now() - m.updated) / 1000;
    cur = Math.min(Math.max(cur, 0), m.dur);
    $('fill').style.transform = `scaleX(${(cur / m.dur).toFixed(4)})`;
    $('tCur').textContent = fmt(Math.floor(cur));
    $('tLeft').textContent = '-' + fmt(Math.floor(m.dur - cur));
  }

  // Обложка меняется переливом: старая гаснет, новая проявляется.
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
    if (reduceMotion || !curView) { apply(); }
    else {
      arts.forEach((el) => el.classList.add('fading'));
      artTimer = setTimeout(apply, 200);
    }
    if (src) accentFrom(src);
    else { autoAccent = '#8fd6ff'; syncAccent(); }
  }

  // Цвет эквалайзера берём из обложки: самый насыщенный оттенок, приведённый к яркому.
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
        const s = mx - Math.min(d[i], d[i + 1], d[i + 2]);
        if (s > 30 && mx > 50) { r += d[i] * s; g += d[i + 1] * s; b += d[i + 2] * s; n += s; }
      }
      if (!n) { autoAccent = '#f5f5f7'; syncAccent(); return; }
      const [h, sat] = rgbToHs(r / n, g / n, b / n);
      autoAccent = `hsl(${h} ${Math.max(sat, 50)}% 66%)`;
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

    if (!initial && wasActive && trackKey !== prevKey && m.playing && !st.hover) setHud('peek', 2800);
    else render();
  }

  function media(action) {
    if (action === 'toggle') {
      // Фиксируем текущую позицию до смены флага, чтобы полоса прогресса не прыгала назад на паузе.
      if (st.media.playing) {
        let cur = st.media.pos || 0;
        if (st.media.updated) cur += (Date.now() - st.media.updated) / 1000;
        if (st.media.dur) cur = Math.min(Math.max(cur, 0), st.media.dur);
        st.media.pos = cur;
      }
      st.media.playing = !st.media.playing;
      st.media.updated = Date.now();
      island.classList.toggle('playing', st.media.playing && !st.mediaHidden);
      if (curView === 'music' || nextView === 'music') tickProgress();
    }
    if (action === 'next') kick(1);
    if (action === 'prev') kick(-1);
    invoke('media_action', { action }).catch(() => {});
  }

  // ---------- клики и жесты ----------
  function panelBack() {
    if (st.subview === 'devices' && audioParent) {
      audioParent = false;
      openAudioPanel(audioTab);
      return;
    }
    if (st.subview === 'audio' && minimal() && audioTab === 'mixer' && !directMixer) {
      switchAudioTab('devices');
      return;
    }
    customOpen = false;
    st.subview = null;
    render();
  }

  function collapse() {
    clearTimeout(hoverTimer);
    st.pinned = st.hover = st.pending = st.preferHome = false;
    st.subview = null;
    clearHud();
  }

  function changeShelf(command, args) {
    invoke(command, args).then(() => {
      clearTimeout(undoTimer);
      $('shelfUndo').hidden = false;
      render();
      undoTimer = setTimeout(() => { $('shelfUndo').hidden = true; render(); }, 6000);
    }).catch(() => {});
  }

  island.addEventListener('click', (e) => {
    if (!st.hover && !st.pinned && island.dataset.mode !== 'done' && (st.settings.expand_mode === 'click')) {
      st.hover = true;
      render();
      return;
    }
    const t = e.target.closest('[data-t]');
    if (t) { startTimer(+t.dataset.t, t.dataset.kind); return; }
    const b = e.target.closest('[data-a]');
    if (!b) return;
    const a = b.dataset.a;
    if (a === 'collapse') { if (minimal()) collapse(); }
    else if (a === 'open-timer') {
      if (minimal()) { st.subview = 'timer'; customOpen = false; }
      else st.preferHome = true;
      render();
    }
    else if (a === 'open-stats') {
      if (minimal() && st.settings.sysload !== false) { st.subview = 'stats'; render(); }
    }
    else if (a === 'tpause') pauseTimer();
    else if (a === 'tstop') stopTimer();
    else if (a === 'tplus') addMinute();
    else if (a === 'tcustom-open') { customOpen = true; live(); }
    else if (a === 'tcustom-close') { customOpen = false; live(); }
    else if (a === 'tcustom-dec') setCustomMin(customMin - (e.shiftKey ? 5 : 1));
    else if (a === 'tcustom-inc') setCustomMin(customMin + (e.shiftKey ? 5 : 1));
    else if (a === 'tcustom-start') startTimer(customMin, 'plain');
    else if (a === 'break') {
      clearHud();
      const next = b.dataset.nextKind === 'work' ? [pomoWorkMin(), 'work'] : [pomoBreakMin(), 'break'];
      startTimer(next[0], next[1]);
    }
    else if (a === 'dismiss') clearHud();
    else if (a === 'dismiss-tips') {
      st.settings.seen_tips = true;
      const tb = $('tipsBar');
      if (tb) tb.hidden = true;
      invoke('set_setting', { key: 'seen_tips', value: true }).catch(() => {});
      render();
    }
    else if (a === 'settings') invoke('open_settings').catch(() => {});
    else if (a === 'privacy-settings') invoke('open_privacy_settings').catch(() => {});
    else if (a === 'sound-settings') invoke('open_sound_settings').catch(() => {});
    else if (a === 'open-audio' || a === 'open-mixer') {
      directMixer = a === 'open-mixer';
      openAudioPanel(directMixer ? 'mixer' : 'devices');
    }
    else if (a === 'audio-toggle') {
      directMixer = false;
      switchAudioTab(audioTab === 'devices' ? 'mixer' : 'devices');
    }
    else if (a === 'open-devices') {
      audioParent = st.subview === 'audio';
      openDevicesPanel();
    }
    else if (a === 'devices-refresh') refreshDevicesPanel();
    else if (a === 'audio-tab') switchAudioTab(b.dataset.tab);
    else if (a === 'app-mute') {
      const pid = +b.dataset.pid;
      invoke('toggle_app_mute', { pid }).then((muted) => {
        b.classList.toggle('muted', !!muted);
        const row = b.closest('.amix-row');
        if (row) {
          const pct = row.querySelector('.amix-pct');
          const fill = row.querySelector('.fill');
          const vol = +(row.dataset.vol || 100);
          if (fill) fill.style.transform = `scaleX(${muted ? 0 : vol / 100})`;
          if (pct) pct.textContent = (muted ? 0 : vol) + '%';
        }
      }).catch(() => {});
    }
    else if (a === 'open-shelf') { st.subview = 'shelf'; render(); }
    else if (a === 'open-clips') { st.subview = 'clips'; render(); }
    else if (a === 'panel-back') panelBack();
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
        const badge = $('updBadge');
        if (badge) badge.textContent = '0%';
        invoke('install_update').catch(() => {
          if (badge) badge.textContent = '↑';
          if (st.update && st.update.url) invoke('open_release_url', { url: st.update.url }).catch(() => {});
        });
      } else if (st.update && st.update.url) {
        invoke('open_release_url', { url: st.update.url }).catch(() => {});
      }
    }
    else if (a === 'set-audio-dev') {
      const failed = () => {
        if (st.subview !== 'audio' || audioTab !== 'devices') return;
        $('audioError').textContent = T('q_failed');
        $('audioError').hidden = false;
        render();
      };
      invoke('set_audio_device', { id: b.dataset.id }).then((ok) => {
        if (!ok) { failed(); return; }
        if (st.subview === 'audio' && audioTab === 'devices') panelBack();
      }).catch(failed);
    }
    else if (a === 'shelf-paste') invoke('shelf_from_clipboard').catch(() => {});
    else if (a === 'shelf-clear') changeShelf('shelf_clear', {});
    else if (a === 'shelf-remove') changeShelf('shelf_remove', { path: b.dataset.path });
    else if (a === 'shelf-undo') {
      clearTimeout(undoTimer);
      $('shelfUndo').hidden = true;
      invoke('shelf_undo').catch(() => {});
      render();
    }
    else if (a === 'clips-clear') invoke('clips_clear').catch(() => {});
    else if (a === 'clip-pin') {
      e.stopPropagation();
      const id = +b.dataset.id;
      if (id) invoke('clip_pin', { id }).catch(() => {});
    }
    else if (a === 'clip-pick') {
      if (e.target.closest('.clip-pin')) return;
      const idx = +b.dataset.idx;
      const item = st.clips[idx];
      if (item) {
        const payload = typeof item === 'string' ? { text: item } : { id: item.id, text: item.kind === 'text' ? item.text : null };
        invoke('clip_copy', payload).then((ok) => {
          if (ok === false) return;
          const chk = b.querySelector('.adev-chk');
          if (chk) { chk.textContent = '✓'; setTimeout(() => { chk.textContent = ''; }, 900); }
        }).catch(() => {});
      }
    }
    else if (a === 'cycle-media') invoke('media_cycle').catch(() => {});
    else if (a === 'go-home') {
      st.preferHome = true;
      st.subview = null;
      render();
    }
    else if (a === 'hide-media') {
      st.mediaHidden = true;
      render();
    }
    else if (a === 'show-media' || a === 'go-music') {
      st.preferHome = false;
      st.mediaHidden = false;
      st.subview = null;
      render();
    }
    else media(a);
  });
  $('tCustom').addEventListener('wheel', (e) => {
    e.stopPropagation();
    setCustomMin(customMin + (e.deltaY < 0 ? 1 : -1));
  }, { passive: true });
  // двойной клик по обложке или названию: пауза; средняя кнопка по острову: Mute
  $('mTop').addEventListener('dblclick', (e) => {
    if (!e.target.closest('button') || (!minimal() && e.target.closest('#musicCover'))) media('toggle');
  });
  island.addEventListener('auxclick', (e) => {
    if (e.button === 1) {
      e.preventDefault();
      invoke('volume_mute_toggle').catch(() => {});
    }
  });

  // Колёсико — громкость (кроме прокручиваемых списков). Горизонтальный свайп — переключение трека.
  let swipeAcc = 0;
  let swipeLock = 0;
  island.addEventListener('wheel', (e) => {
    const scrollBox = e.target.closest('.audio-list, .shelf-grid');
    if (scrollBox && scrollBox.scrollHeight > scrollBox.clientHeight) {
      return;
    }
    if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) {
      if (!st.media.active || st.mediaHidden || Date.now() < swipeLock) return;
      swipeAcc += e.deltaX;
      if (Math.abs(swipeAcc) > 70) {
        media(swipeAcc > 0 ? 'next' : 'prev');
        swipeAcc = 0;
        swipeLock = Date.now() + 700;
      }
      return;
    }
    wheelUntil = Date.now() + 1200;
    if (e.shiftKey) {
      invoke('step_brightness', { delta: e.deltaY < 0 ? 5 : -5 }).catch(() => {});
      return;
    }
    if (canInlineVolume()) showVolume();
    invoke('volume_step', { delta: e.deltaY < 0 ? 0.02 : -0.02 }).catch(() => {});
  }, { passive: true });

  // ---------- громкость ----------
  let volDragging = false;
  let volSendAt = 0;
  const aVolHit = $('aVolHit');
  $('inlineMute').innerHTML = $('muteBtn').innerHTML;
  $('inlineMute').classList.add('mute-btn');
  function canInlineVolume() {
    return st.settings.inline_volume !== false && island.dataset.mode === 'music' && !seeking;
  }
  function hideVolume() {
    clearTimeout(volumeTimer);
    inlineVolume = false;
    $('bar').classList.remove('inline-volume');
    tickProgress();
  }
  function showVolume() {
    if (!st.volume) return;
    inlineVolume = true;
    $('bar').classList.remove('off');
    $('bar').classList.add('inline-volume');
    const level = st.volume.muted ? 0 : st.volume.level;
    $('inlineMute').classList.toggle('muted', !level);
    $('tLeft').textContent = level + '%';
    $('fill').style.transform = `scaleX(${level / 100})`;
    clearTimeout(volumeTimer);
    volumeTimer = setTimeout(hideVolume, 1300);
  }
  function paintAudioVol(level, muted) {
    const muteBtn = $('muteBtn');
    if (muteBtn) muteBtn.classList.toggle('muted', !!muted || level === 0);
    const fill = $('aVolFill');
    if (fill) fill.style.transform = `scaleX(${muted ? 0 : Math.min(Math.max(level / 100, 0), 1)})`;
    const pct = $('aVolPct');
    if (pct) pct.textContent = (muted ? 0 : level) + '%';
  }
  function applyVolume(v) {
    st.volume = v;
    const view = island.querySelector('.v-volume');
    view.classList.toggle('muted', !!v.muted || v.level === 0);
    view.classList.toggle('lowvol', v.level < 40);
    $('vFill').style.transform = `scaleX(${v.muted ? 0 : v.level / 100})`;
    $('vPct').textContent = v.muted ? '0' : v.level;
    if (!volDragging) paintAudioVol(v.level, v.muted);
  }
  if (aVolHit) {
    const fracOf = (e) => {
      const r = aVolHit.getBoundingClientRect();
      return Math.min(Math.max((e.clientX - r.left) / (r.width || 1), 0), 1);
    };
    const pushVol = (f, force) => {
      const lvl = Math.round(f * 100);
      paintAudioVol(lvl, lvl === 0);
      const now = performance.now();
      if (force || now - volSendAt > 35) {
        volSendAt = now;
        invoke('volume_set', { level: f }).catch(() => {});
      }
    };
    aVolHit.addEventListener('pointerdown', (e) => {
      volDragging = true;
      aVolHit.classList.add('drag');
      aVolHit.setPointerCapture(e.pointerId);
      pushVol(fracOf(e), true);
    });
    aVolHit.addEventListener('pointermove', (e) => {
      if (volDragging) pushVol(fracOf(e), false);
    });
    aVolHit.addEventListener('pointerup', (e) => {
      if (!volDragging) return;
      volDragging = false;
      aVolHit.classList.remove('drag');
      pushVol(fracOf(e), true);
    });
  }

  // ---------- яркость экрана ----------
  let brightDragging = false;
  let brightSendAt = 0;
  const aBrightHit = $('aBrightHit');
  function paintBrightness(level) {
    const lvl = Math.min(100, Math.max(0, Math.round(level || 0)));
    const f = (lvl / 100).toFixed(3);
    const hudFill = $('bHudFill');
    if (hudFill) hudFill.style.transform = `scaleX(${f})`;
    const hudPct = $('bHudPct');
    if (hudPct) hudPct.textContent = String(lvl);
    const fill = $('aBrightFill');
    if (fill) fill.style.transform = `scaleX(${f})`;
    const pct = $('aBrightPct');
    if (pct) pct.textContent = lvl + '%';
  }
  if (aBrightHit) {
    const fracOf = (e) => {
      const r = aBrightHit.getBoundingClientRect();
      return Math.min(Math.max((e.clientX - r.left) / (r.width || 1), 0), 1);
    };
    const pushBright = (f, force) => {
      const lvl = Math.round(f * 100);
      paintBrightness(lvl);
      const now = performance.now();
      if (force || now - brightSendAt > 45) {
        brightSendAt = now;
        invoke('set_brightness', { level: lvl }).catch(() => {});
      }
    };
    aBrightHit.addEventListener('pointerdown', (e) => {
      brightDragging = true;
      aBrightHit.classList.add('drag');
      aBrightHit.setPointerCapture(e.pointerId);
      pushBright(fracOf(e), true);
    });
    aBrightHit.addEventListener('pointermove', (e) => {
      if (brightDragging) pushBright(fracOf(e), false);
    });
    aBrightHit.addEventListener('pointerup', (e) => {
      if (!brightDragging) return;
      brightDragging = false;
      aBrightHit.classList.remove('drag');
      pushBright(fracOf(e), true);
    });
  }

  // ---------- батарея ----------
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
    let tip = p.ac ? T('batt_charging', { p: p.percent }) : (p.percent + '%');
    if (!p.ac && typeof p.secsLeft === 'number' && p.secsLeft > 60) {
      const hm = p.secsLeft >= 3600
        ? `${Math.floor(p.secsLeft / 3600)}h ${Math.round((p.secsLeft % 3600) / 60)}m`
        : `${Math.round(p.secsLeft / 60)}m`;
      tip = T('batt_left', { p: p.percent, t: hm });
    }
    if (p.saver) tip += ` · ${T('batt_saver')}`;
    batt.title = tip;
    if (st.subview === 'devices') renderDevicesList();

    if (initial || !prev || !p.battery) { render(); return; }
    if (!prev.ac && p.ac) { $('chLbl').textContent = T('charging'); setHud('charge', 2800); }
    else if (p.ac && p.percent >= 100 && prev.percent < 100) { $('chLbl').textContent = T('charged'); setHud('charge', 3200); }
    else if (!p.ac && ((prev.percent > 20 && p.percent <= 20) || (prev.percent > 10 && p.percent <= 10))) setHud('low', 4500);
    else render();
  }

  // ---------- микрофон и камера ----------
  function applyPrivacy(p) {
    st.privacy = p || { mic: [], cam: [] };
    const { mic, cam } = st.privacy;
    document.body.classList.toggle('mic-on', mic.length > 0);
    document.body.classList.toggle('cam-on', cam.length > 0);
    const parts = [];
    if (mic.length) parts.push(`${T('mic')}: ${mic.join(', ')}`);
    if (cam.length) parts.push(`${T('cam')}: ${cam.join(', ')}`);
    const line = $('privLine');
    line.hidden = !parts.length;
    line.textContent = parts.join(' · ');
    render();
  }

  // ---------- буфер обмена ----------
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

  function buildQuickGrid() {
    const buttons = quick.layout(st.settings).map(key => {
      const b = document.createElement('button');
      const disabled = (key === 'clips' && st.settings.clipboard === false) ||
        (key === 'stats' && st.settings.sysload === false);
      b.type = 'button';
      b.dataset.a = disabled || key === 'settings' ? 'settings' : 'open-' + key;
      b.dataset.key = key;
      b.classList.toggle('inactive', disabled);
      b.title = disabled ? T('q_disabled') : T('q_' + key);
      b.innerHTML = '<span class="quick-icon">' + quick.icon(key) + '</span>';
      const label = document.createElement('span');
      label.className = 'quick-label';
      label.textContent = T('q_' + key);
      b.append(label);
      if (key === 'timer') {
        const time = document.createElement('span');
        time.dataset.live = 'tleft';
        b.append(time);
      }
      return b;
    });
    $('quickGrid').replaceChildren(...buttons);
  }

  function applyLocale() {
    document.documentElement.lang = L();
    buildQuickGrid();
    syncAudioTabs();
    for (const cover of panelCovers) cover.title = cover.ariaLabel = T('restore_player');
    for (const btn of document.querySelectorAll('[data-a="panel-back"]')) btn.ariaLabel = T('back');
    $('clockBtn').disabled = !minimal() || st.settings.sysload === false;
    $('clockBtn').title = $('clockBtn').disabled ? '' : T('q_stats');
    $('inlineMute').title = $('inlineMute').ariaLabel = T('mute_toggle');
    $('eqButton').title = $('eqButton').ariaLabel = T('audio_title');
    $('musicCover').title = $('musicCover').ariaLabel = minimal() ? T('q_collapse') : T('toggle_play');
    document.querySelector('.mchip').ariaLabel = T('q_timer');
    document.querySelectorAll('[data-i18n]').forEach((el) => { el.textContent = T(el.dataset.i18n); });
    if (minimal()) document.querySelector('[data-i18n="shelf_title"]').textContent = T('q_shelf');
    document.querySelectorAll('[data-i18n-min]').forEach((el) => { el.textContent = T('min_short', { n: el.dataset.i18nMin }); });
    $('tCustomVal').textContent = T('min_short', { n: customMin });
    const pomoBtn = $('pomoPresetBtn');
    if (pomoBtn) {
      const wm = pomoWorkMin();
      pomoBtn.dataset.t = String(wm);
      pomoBtn.textContent = T('pomodoro_n', { n: wm });
    }
    $('tCustomBtn').title = $('tCustomBtn').ariaLabel = T('custom_timer');
    $('tCustomVal').title = T('custom_hint');
    $('privLine').title = T('privacy_tip');
    $('mediaRestore').title = $('mediaRestore').ariaLabel = T('restore_player');
    const hubBtn = $('musicHubBtn');
    if (hubBtn) hubBtn.title = hubBtn.ariaLabel = T(minimal() ? 'q_title' : 'hide_player');
    $('soundSettingsBtn').title = $('soundSettingsBtn').ariaLabel = T('sound_settings');
    $('muteBtn').title = $('muteBtn').ariaLabel = T('mute_toggle');
    $('shelfBtn').title = $('shelfBtn').ariaLabel = T('shelf_open');
    const dragAll = $('shelfDragAllBtn');
    if (dragAll) dragAll.title = T('shelf_drag_all_tip');
    $('clipsBtn').title = $('clipsBtn').ariaLabel = T('clips_open');
    $('dndBtn').title = $('dndBtn').ariaLabel = T('dnd_tip');
    const micBtn = $('micMuteBtn');
    if (micBtn) micBtn.title = micBtn.ariaLabel = T('mic_mute_tip');
    $('gearBtn').title = $('gearBtn').ariaLabel = T('settings');
    if (st.update && st.update.available) $('updBadge').title = T('upd_badge', { v: st.update.version });
    const netMeter = $('netMeter');
    if (netMeter) netMeter.title = T('net_tip');
    const clipLbl = island.querySelector('.v-clip .lbl');
    if (clipLbl) clipLbl.textContent = T('copied');
    const lowLbl = island.querySelector('.v-low .lbl');
    if (lowLbl) lowLbl.textContent = T('low_battery');
    if (st.privacy) {
      const { mic, cam } = st.privacy;
      const parts = [];
      if (mic.length) parts.push(`${T('mic')}: ${mic.join(', ')}`);
      if (cam.length) parts.push(`${T('cam')}: ${cam.join(', ')}`);
      $('privLine').textContent = parts.join(' · ');
    }
    if (st.device) applyDevice(st.device, true);
    if (st.peripherals) applyPeripherals(st.peripherals, true);
    const audioBattBtn = $('audioBattBtn');
    if (audioBattBtn) audioBattBtn.title = audioBattBtn.ariaLabel = T('devices_title');
    if (st.media && st.media.active) applyMedia(st.media, true);
  }

  function applySettings(v) {
    st.settings = v || st.settings;
    if ((!minimal() && ['timer','stats'].includes(st.subview)) ||
        (st.subview === 'stats' && st.settings.sysload === false) ||
        (st.subview === 'clips' && st.settings.clipboard === false)) st.subview = null;
    reduceMotion = st.settings.animations === false;
    if (st.settings.dwell_ms) DWELL.busy = st.settings.dwell_ms;
    if (typeof st.settings.dnd === 'boolean') {
      st.dnd = st.settings.dnd;
      $('dndBtn').classList.toggle('on', st.dnd);
    }
    if (st.settings.capsule_only) {
      st.hover = false;
      st.pinned = false;
      st.subview = null;
      st.hud = null;
    }
    SPRING.applyPreset(S, ['w', 'h', 'r', 'rt', 'top'], st.settings.spring_preset);
    island.dataset.border = st.settings.border_style || 'subtle';
    island.dataset.backdrop = st.settings.backdrop || 'oled';
    syncAccent();
    $('sysRow').hidden = st.settings.sysload === false;
    const tb = $('tipsBar');
    if (tb) tb.hidden = !!st.settings.seen_tips;
    if (st.device) $('devChip').hidden = st.settings.devices === false;
    $('periphChip').hidden = st.settings.devices === false || !st.peripherals.length;
    $('clipsBtn').hidden = st.settings.clipboard === false || st.clips.length === 0;
    lastRect = '';
    applyLocale();
    paint();
    render();
    document.body.classList.toggle('no-motion', reduceMotion);
  }

  // ---------- наушники, колонки, мыши и заряд ----------
  const DEV_ICON = {
    headphones: '<svg viewBox="0 0 24 24"><path d="M4 15v-3a8 8 0 0 1 16 0v3" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><rect x="3" y="14" width="4.5" height="7" rx="2" fill="currentColor"/><rect x="16.5" y="14" width="4.5" height="7" rx="2" fill="currentColor"/></svg>',
    headset: '<svg viewBox="0 0 24 24"><path d="M4 14v-2a8 8 0 0 1 16 0v2" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><rect x="3" y="13" width="4.5" height="6.5" rx="2" fill="currentColor"/><rect x="16.5" y="13" width="4.5" height="6.5" rx="2" fill="currentColor"/><path d="M19 19.5c0 1.5-2 2.5-5 2.5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>',
    display: '<svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="12" rx="2" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M8 20h8M12 16v4" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>',
    speakers: '<svg viewBox="0 0 24 24"><rect x="6" y="3" width="12" height="18" rx="2.5" fill="none" stroke="currentColor" stroke-width="1.8"/><circle cx="12" cy="14" r="3.2" fill="none" stroke="currentColor" stroke-width="1.8"/><circle cx="12" cy="7.5" r="1.2" fill="currentColor"/></svg>',
    mouse: '<svg viewBox="0 0 24 24"><rect x="6.5" y="3" width="11" height="18" rx="5.5" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M12 6.5v3.5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>',
    keyboard: '<svg viewBox="0 0 24 24"><rect x="3" y="7" width="18" height="10" rx="2.5" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M7 10.5h.01M10.5 10.5h.01M14 10.5h.01M17 10.5h.01M8 13.5h8" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>',
    gamepad: '<svg viewBox="0 0 24 24"><path d="M6.5 8.5h11a3.5 3.5 0 0 1 3.4 4.2l-.9 4.1a2 2 0 0 1-3.3 1l-2.1-1.9h-5.2l-2.1 1.9a2 2 0 0 1-3.3-1l-.9-4.1a3.5 3.5 0 0 1 3.4-4.2Z" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M8.5 11.5v2.5M7.25 12.75h2.5M15.5 12h.01M17 13.5h.01" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>',
    laptop: '<svg viewBox="0 0 24 24"><rect x="4" y="5" width="16" height="11" rx="2" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M2 18.5h20" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>',
    device: '<svg viewBox="0 0 24 24"><rect x="5" y="7" width="14" height="10" rx="2.2" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M21 10.5v3M8.5 10v4" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>',
  };

  function showDeviceHud(opts) {
    $('devIco').innerHTML = DEV_ICON[opts.kind] || DEV_ICON.device;
    $('devName').textContent = opts.title;
    $('devSub').textContent = opts.sub || '';
    const box = $('devBatt');
    const has = typeof opts.percent === 'number';
    box.hidden = !has;
    if (has) {
      $('devPct').textContent = opts.percent;
      box.classList.toggle('low', opts.percent <= 20 && !opts.charging);
      const ring = box.querySelector('.dfg');
      ring.style.strokeDashoffset = '50.27';
      requestAnimationFrame(() => requestAnimationFrame(() => { ring.style.strokeDashoffset = (50.27 * (1 - opts.percent / 100)).toFixed(2); }));
    }
    if (!st.hover && !st.pinned) setHud('device', opts.ms || 3400, !!opts.force);
  }

  let knownPeriphIds = null;
  const seenLowPeriph = new Set();

  function pickChipPeripheral(list) {
    if (!list || !list.length) return null;
    const critical = list.find((d) => !d.charging && d.percent <= 20);
    if (critical) return critical;
    const audioName = (st.device && st.device.name || '').toLowerCase();
    const other = list.find((d) => {
      const n = (d.name || '').toLowerCase();
      return !audioName || (!n.includes(audioName) && !audioName.includes(n));
    });
    return other || list[0];
  }

  function formatAge(secs) {
    if (!secs || secs < 60) return T('dev_cached_s');
    return T('dev_cached_m', { m: Math.max(1, Math.round(secs / 60)) });
  }

  function renderDevicesList() {
    const box = $('devicesList');
    const empty = $('devicesEmpty');
    if (!box || !empty) return;
    box.innerHTML = '';

    const rows = [];
    for (const d of (st.peripherals || [])) {
      rows.push(d);
    }
    if (st.power && st.power.battery) {
      rows.push({
        id: 'acpi:laptop',
        name: T('dev_laptop'),
        kind: 'laptop',
        bus: 'ACPI',
        percent: st.power.percent,
        charging: !!st.power.ac,
        cached: false,
        ageSecs: 0,
      });
    }

    empty.hidden = rows.length > 0;
    for (const d of rows) {
      const row = document.createElement('div');
      const isLow = !d.charging && d.percent <= 20;
      const isWarn = !d.charging && !isLow && d.percent <= 35;
      const cls = d.charging ? 'is-chg' : isLow ? 'is-low' : isWarn ? 'is-warn' : 'is-ok';
      row.className = 'dev-row ' + cls;

      const ico = document.createElement('div');
      ico.className = 'dev-row-ico';
      ico.innerHTML = DEV_ICON[d.kind] || DEV_ICON.device;

      const meta = document.createElement('div');
      meta.className = 'dev-row-meta';
      const name = document.createElement('div');
      name.className = 'dev-row-name';
      name.textContent = d.name;

      const sub = document.createElement('div');
      sub.className = 'dev-row-sub';
      const tag = document.createElement('span');
      tag.className = 'tag-bus';
      tag.textContent = d.bus || 'BT';
      const stat = document.createElement('span');
      stat.className = 'dev-row-stat';
      if (d.charging) stat.textContent = T('dev_charging_now');
      else if (d.cached) stat.textContent = formatAge(d.ageSecs);
      else if (isLow) stat.textContent = T('dev_low_warn');
      else if (d.kind === 'laptop') stat.textContent = T('dev_on_battery');
      else stat.textContent = T('dev_active');
      sub.append(tag, stat);
      meta.append(name, sub);

      const meter = document.createElement('div');
      meter.className = 'dev-row-meter';
      const fill = document.createElement('div');
      fill.className = 'dev-row-fill';
      fill.style.width = Math.max(2, Math.min(100, d.percent)) + '%';
      meter.appendChild(fill);

      const pct = document.createElement('div');
      pct.className = 'dev-row-pct';
      pct.textContent = d.percent + '%';

      row.append(ico, meta, meter, pct);
      box.appendChild(row);
    }
  }

  function applyPeripherals(list, initial) {
    list = Array.isArray(list) ? list : [];
    st.peripherals = list;

    const chip = $('periphChip');
    const featured = pickChipPeripheral(list);
    if (chip) {
      const enabled = st.settings.devices !== false;
      chip.hidden = !enabled || !featured;
      if (featured) {
        $('periphChipIco').innerHTML = DEV_ICON[featured.kind] || DEV_ICON.device;
        $('periphChipPct').textContent = featured.percent + '%';
        const more = $('periphChipMore');
        more.hidden = list.length <= 1;
        if (list.length > 1) more.textContent = '+' + (list.length - 1);
        chip.classList.toggle('low', !featured.charging && featured.percent <= 20);
        chip.classList.toggle('warn', !featured.charging && featured.percent > 20 && featured.percent <= 35);
        chip.title = list.map((d) => `${d.name}: ${d.percent}%${d.charging ? ' ⚡' : ''}`).join('\n') || T('dev_periph_tip');
      }
    }

    if (st.subview === 'devices') {
      renderDevicesList();
      render();
    }

    if (initial || knownPeriphIds === null) {
      knownPeriphIds = new Set(list.map((d) => d.id));
      for (const d of list) {
        if (!d.charging && d.percent <= 20) seenLowPeriph.add(d.id);
      }
      render();
      return;
    }

    const enabled = st.settings.devices !== false;
    let hudShown = false;
    for (const d of list) {
      if (d.charging || d.percent > 25) seenLowPeriph.delete(d.id);
      if (!enabled || hudShown) continue;
      if (!d.charging && d.percent <= 20 && !seenLowPeriph.has(d.id)) {
        seenLowPeriph.add(d.id);
        showDeviceHud({
          kind: d.kind,
          title: T('dev_charge_soon', { name: d.name }),
          sub: T('dev_left_pct', { p: d.percent }),
          percent: d.percent,
          charging: false,
          ms: 4200,
        });
        hudShown = true;
      } else if (!knownPeriphIds.has(d.id) && (d.kind === 'mouse' || d.kind === 'keyboard' || d.kind === 'gamepad')) {
        const plural = false;
        showDeviceHud({
          kind: d.kind,
          title: d.name,
          sub: plural ? T('connected_pl') : T('connected_sg'),
          percent: d.percent,
          charging: d.charging,
          ms: 3400,
        });
        hudShown = true;
      }
    }
    knownPeriphIds = new Set(list.map((d) => d.id));
    render();
  }

  async function openDevicesPanel() {
    st.subview = 'devices';
    renderDevicesList();
    render();
    const list = await invoke('get_devices_battery', { force: false }).catch(() => null);
    if (Array.isArray(list)) applyPeripherals(list, true);
  }

  async function refreshDevicesPanel() {
    const btn = $('devRefreshBtn');
    if (btn) btn.classList.add('busy');
    try {
      const list = await invoke('get_devices_battery', { force: true }).catch(() => null);
      if (Array.isArray(list)) applyPeripherals(list, true);
    } finally {
      if (btn) btn.classList.remove('busy');
    }
  }
  function applyDevice(d, initial) {
    if (!d || !d.name) return;
    st.device = d;
    const ico = DEV_ICON[d.kind] || DEV_ICON.speakers;
    const has = typeof d.battery === 'number';
    const chip = $('devChip');
    chip.hidden = st.settings.devices === false;
    $('devChipIco').innerHTML = ico;
    const chipPct = $('devChipPct');
    chipPct.hidden = !has;
    if (has) chipPct.textContent = d.battery + '%';
    chip.classList.toggle('low', has && d.battery <= 20);
    chip.title = has ? T('dev_tip_bat', { name: d.name, bat: d.battery }) : T('dev_tip', { name: d.name });

    if (initial || d.silent) { render(); return; }
    $('devIco').innerHTML = ico;
    $('devName').textContent = d.name;
    const plural = d.kind === 'headphones' || d.kind === 'speakers';
    $('devSub').textContent = plural ? T('connected_pl') : T('connected_sg');
    const box = $('devBatt');
    box.hidden = !has;
    if (has) {
      $('devPct').textContent = d.battery;
      box.classList.toggle('low', d.battery <= 20);
      const ring = box.querySelector('.dfg');
      ring.style.strokeDashoffset = '50.27';
      // кольцо заряда «наливается» уже на показанном экране
      requestAnimationFrame(() => requestAnimationFrame(() => { ring.style.strokeDashoffset = (50.27 * (1 - d.battery / 100)).toFixed(2); }));
    }
    if (!st.hover && !st.pinned) setHud('device', 3400);
  }

  let audioTab = 'devices';
  let directMixer = false;
  function syncAudioTabs() {
    $('audioError').hidden = true;
    $('audioTitle').textContent = T(audioTab === 'devices' ? 'q_audio' : 'q_mixer');
    const toggle = $('audioSwitch');
    const key = audioTab === 'devices' ? 'mixer' : 'audio';
    toggle.innerHTML = quick.icon(key);
    toggle.title = toggle.ariaLabel = T('q_' + key);
    document.querySelectorAll('#audioTabs .atab').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.tab === audioTab);
    });
    $('audioList').hidden = audioTab !== 'devices';
    $('mixerList').hidden = audioTab !== 'mixer';
  }
  async function loadAudioDevices() {
    const list = await invoke('get_audio_devices').catch(() => []);
    const box = $('audioList');
    box.innerHTML = '';
    for (const dev of list) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'adev' + (dev.active ? ' active' : '');
      btn.dataset.a = 'set-audio-dev';
      btn.dataset.id = dev.id;
      btn.innerHTML = `${DEV_ICON[dev.kind] || DEV_ICON.speakers}<span class="adev-name"></span>${dev.active ? '<span class="adev-chk">✓</span>' : ''}`;
      btn.querySelector('.adev-name').textContent = dev.name;
      if (dev.active && st.settings.devices !== false && typeof st.device?.battery === 'number') {
        const pct = document.createElement('span');
        pct.className = 'active-battery';
        pct.textContent = st.device.battery + '%';
        btn.querySelector('.adev-name').after(pct);
      }
      box.appendChild(btn);
    }
  }
  async function loadAudioMixer() {
    const sessions = await invoke('get_audio_sessions').catch(() => []);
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
      mute.className = 'round sm mute-btn amix-mute' + (s.muted || s.volume === 0 ? ' muted' : '');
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
      const frac = (e) => {
        const r = hit.getBoundingClientRect();
        return Math.min(Math.max((e.clientX - r.left) / (r.width || 1), 0), 1);
      };
      const push = (f, force) => {
        const lvl = Math.round(f * 100);
        row.dataset.vol = String(lvl);
        fill.style.transform = `scaleX(${f.toFixed(3)})`;
        pct.textContent = lvl + '%';
        mute.classList.toggle('muted', lvl === 0);
        const now = performance.now();
        if (force || now - sentAt > 35) {
          sentAt = now;
          invoke('set_app_volume', { pid: s.pid, level: f }).catch(() => {});
        }
      };
      hit.addEventListener('pointerdown', (e) => {
        drag = true;
        hit.classList.add('drag');
        hit.setPointerCapture(e.pointerId);
        push(frac(e), true);
      });
      hit.addEventListener('pointermove', (e) => { if (drag) push(frac(e), false); });
      hit.addEventListener('pointerup', (e) => {
        if (!drag) return;
        drag = false;
        hit.classList.remove('drag');
        push(frac(e), true);
      });

      row.append(mute, name, hit, pct);
      box.appendChild(row);
    }
  }
  async function switchAudioTab(tab) {
    audioTab = tab === 'mixer' ? 'mixer' : 'devices';
    syncAudioTabs();
    if (audioTab === 'mixer') await loadAudioMixer();
    else await loadAudioDevices();
    render();
  }
  async function openAudioPanel(tab = 'devices') {
    audioTab = tab;
    st.subview = 'audio';
    syncAudioTabs();
    render();
    const bRow = $('aBrightRow');
    invoke('get_brightness').then((lvl) => {
      if (bRow) bRow.hidden = typeof lvl !== 'number';
      if (typeof lvl === 'number') paintBrightness(lvl);
      if (st.subview === 'audio') render();
    }).catch(() => { if (bRow) bRow.hidden = true; });
    if (audioTab === 'mixer') await loadAudioMixer();
    else await loadAudioDevices();
    render();
  }

  // ---------- полка файлов (drag & drop) ----------
  const dragAllBtn = $('shelfDragAllBtn');
  if (dragAllBtn) {
    dragAllBtn.addEventListener('pointerdown', (e) => {
      if (e.button !== 0 || st.shelf.length === 0) return;
      const x0 = e.clientX, y0 = e.clientY;
      const onMove = (ev) => {
        if (Math.hypot(ev.clientX - x0, ev.clientY - y0) > 6) {
          cleanup();
          invoke('shelf_drag_all').catch(() => {});
        }
      };
      const cleanup = () => {
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', cleanup);
      };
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
    if (/^(JS|TS|RS|PY|GO|C|CPP|H|HTML|CSS|JSON|TOML|YAML|YML|SH|PS1|SQL)$/.test(ext)) return [ext, 'b-code'];
    if (/^(MP3|WAV|FLAC|OGG|MP4|MKV|MOV|AVI|WEBM)$/.test(ext)) return [ext, 'b-media'];
    return [ext.slice(0, 4), ''];
  }
  function applyShelf(items) {
    st.shelf = Array.isArray(items) ? items : [];
    const btn = $('shelfBtn');
    btn.hidden = st.shelf.length === 0;
    $('shelfCount').textContent = String(st.shelf.length);
    $('shelfClearBtn').hidden = st.shelf.length === 0;
    if (dragAllBtn) dragAllBtn.hidden = st.shelf.length < 2;
    const grid = $('shelfGrid');
    grid.innerHTML = '';
    for (const item of st.shelf) {
      const chip = document.createElement('div');
      chip.className = 'shelf-item';
      chip.title = T('shelf_item_tip', { path: item.path });
      const [badgeTxt, badgeCls] = shelfBadge(item);
      const ico = document.createElement('span');
      ico.className = 'shelf-badge' + (badgeCls ? ' ' + badgeCls : '');
      ico.textContent = badgeTxt;
      const name = document.createElement('span');
      name.className = 'shelf-name';
      name.textContent = item.name;
      const rm = document.createElement('button');
      rm.type = 'button';
      rm.className = 'shelf-x';
      rm.dataset.a = 'shelf-remove';
      rm.dataset.path = item.path;
      rm.textContent = '×';
      chip.append(ico, name, rm);
      let clickTimer = null;
      chip.addEventListener('pointerdown', (e) => {
        if (e.button !== 0 || e.target.closest('.shelf-x')) return;
        const x0 = e.clientX, y0 = e.clientY;
        let dragged = false;
        const onMove = (ev) => {
          if (Math.hypot(ev.clientX - x0, ev.clientY - y0) > 6) {
            dragged = true;
            clearTimeout(clickTimer);
            clickTimer = null;
            cleanup();
            invoke('shelf_drag', { path: item.path }).catch(() => {});
          }
        };
        const onUp = (ev) => {
          cleanup();
          if (dragged) return;
          if (ev.detail >= 2) {
            clearTimeout(clickTimer);
            clickTimer = null;
            invoke('shelf_open', { path: item.path }).catch(() => {});
          } else {
            clearTimeout(clickTimer);
            clickTimer = setTimeout(() => {
              clickTimer = null;
              invoke('shelf_reveal', { path: item.path }).catch(() => {});
            }, 210);
          }
        };
        const cleanup = () => {
          window.removeEventListener('pointermove', onMove);
          window.removeEventListener('pointerup', onUp);
        };
        window.addEventListener('pointermove', onMove);
        window.addEventListener('pointerup', onUp);
      });
      grid.appendChild(chip);
    }
    render();
  }

  // ---------- оперативная история буфера обмена ----------
  function applyClips(items) {
    st.clips = Array.isArray(items) ? items : [];
    $('clipsBtn').hidden = st.settings.clipboard === false || st.clips.length === 0;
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
      btn.className = 'adev' + (item.pinned ? ' pinned' : '');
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
          const onMove = (ev) => {
            if (Math.hypot(ev.clientX - x0, ev.clientY - y0) > 6) {
              cleanup();
              invoke('clip_drag', { id: item.id }).catch(() => {});
            }
          };
          const cleanup = () => {
            window.removeEventListener('pointermove', onMove);
            window.removeEventListener('pointerup', cleanup);
          };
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
        btn.append(name, chk, pinBtn);
      }
      list.appendChild(btn);
    });
    render();
  }

  function applyUpdate(info) {
    st.update = info || null;
    const badge = $('updBadge');
    const show = !!(info && info.available);
    badge.hidden = !show;
    if (show) badge.title = T('upd_badge', { v: info.version });
    render();
  }

  // ---------- загрузка системы, сеть и помодоро ----------
  function fmtRate(bps) {
    const n = bps || 0;
    if (n >= 1024 * 1024) return (n / (1024 * 1024)).toFixed(1) + 'M';
    if (n >= 1024) return Math.round(n / 1024) + 'K';
    return '0';
  }
  function applySys(v) {
    st.sys = v;
    for (const [k, el, val] of [['cpu', 'cpuFill', 'cpuVal'], ['mem', 'memFill', 'memVal']]) {
      const n = v[k] || 0;
      const fill = $(el);
      fill.style.transform = `scaleX(${(n / 100).toFixed(3)})`;
      fill.classList.toggle('hot', n >= 85);
      $(val).textContent = n + '%';
    }
    if (v && v.totalGb) {
      const memMeter = $('memFill').closest('.meter');
      if (memMeter) memMeter.title = T('mem_detail', { u: v.usedGb, t: v.totalGb });
    }
    const rxEl = $('netRx');
    const txEl = $('netTx');
    if (rxEl && txEl && v) {
      rxEl.textContent = '↓' + fmtRate(v.rxBps);
      txEl.textContent = '↑' + fmtRate(v.txBps);
    }
  }

  function applyMicMute(m) {
    if (!m) return;
    const muted = !!m.muted;
    const btn = $('micMuteBtn');
    if (btn) btn.classList.toggle('muted', muted);
    const v = island.querySelector('.v-mic');
    if (v) v.classList.toggle('muted', muted);
    const lbl = $('micHudState');
    if (lbl) lbl.textContent = muted ? T('mic_muted') : T('mic_live');
    if (!m.silent && !st.hover && !st.pinned) setHud('mic', 1500);
  }

  // ---------- клавиатурная навигация внутри раскрытого острова ----------
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (st.subview) {
        panelBack();
      } else if (st.pinned || st.hover) {
        st.pinned = false;
        st.hover = false;
        st.preferHome = false;
        render();
      }
      return;
    }
    if (e.key === ' ' && island.dataset.mode === 'music' && !e.target.closest('button')) {
      e.preventDefault();
      media('toggle');
      return;
    }
    if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && (st.subview === 'audio' || st.subview === 'clips')) {
      const list = st.subview === 'audio' ? $('audioList') : $('clipsList');
      const items = [...list.querySelectorAll('.adev')];
      if (!items.length) return;
      e.preventDefault();
      const idx = items.indexOf(document.activeElement);
      const next = e.key === 'ArrowDown'
        ? (idx + 1) % items.length
        : (idx - 1 + items.length) % items.length;
      items[next].focus();
    } else if (e.key === 'Enter' && document.activeElement?.classList.contains('adev')) {
      e.preventDefault();
      document.activeElement.click();
    }
  });

  // ---------- перемотка по полоске прогресса ----------
  const seekEl = $('seek');
  let seeking = false;
  let adjustingVolume = false;
  function adjustVolume(e, commit) {
    const level = seekFraction(e);
    $('fill').style.transform = `scaleX(${level})`;
    $('tLeft').textContent = Math.round(level * 100) + '%';
    const now = performance.now();
    if (commit || now - volSendAt > 35) {
      volSendAt = now;
      invoke('volume_set', { level }).catch(() => {});
    }
  }
  function seekFraction(e) {
    const r = seekEl.getBoundingClientRect();
    return Math.min(Math.max((e.clientX - r.left) / r.width, 0), 1);
  }
  function previewSeek(f) {
    const m = st.media;
    $('fill').style.transform = `scaleX(${f.toFixed(4)})`;
    $('tCur').textContent = fmt(Math.floor(f * m.dur));
    $('tLeft').textContent = '-' + fmt(Math.floor(m.dur - f * m.dur));
  }
  seekEl.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    if (inlineVolume) {
      adjustingVolume = true;
      clearTimeout(volumeTimer);
      seekEl.classList.add('drag');
      seekEl.setPointerCapture(e.pointerId);
      adjustVolume(e, true);
      return;
    }
    if (!st.media.active || !st.media.dur) return;
    seeking = true;
    seekEl.classList.add('drag');
    seekEl.setPointerCapture(e.pointerId);
    previewSeek(seekFraction(e));
  });
  seekEl.addEventListener('pointermove', (e) => {
    if (adjustingVolume) adjustVolume(e, false);
    else if (seeking) previewSeek(seekFraction(e));
  });
  seekEl.addEventListener('lostpointercapture', () => {
    if (adjustingVolume) hideVolume();
    seeking = adjustingVolume = false;
    seekEl.classList.remove('drag');
  });
  seekEl.addEventListener('pointerup', (e) => {
    if (adjustingVolume) {
      adjustingVolume = false;
      adjustVolume(e, true);
      volumeTimer = setTimeout(hideVolume, 1300);
      return;
    }
    if (!seeking) return;
    seeking = false;
    seekEl.classList.remove('drag');
    const sec = seekFraction(e) * st.media.dur;
    // сразу показываем новое место, не дожидаясь плеера
    st.media.pos = sec;
    st.media.updated = Date.now();
    invoke('media_seek', { seconds: sec }).catch(() => {});
  });

  // ---------- раскладка и Caps Lock ----------
  function applyLayout(l) {
    $('langShort').textContent = l.short;
    $('langLong').textContent = l.long;
    if (!st.hover) setHud('layout', 1300);
  }
  function applyCaps(on) {
    const v = island.querySelector('.v-caps');
    v.classList.toggle('lit', !!on);
    $('capsState').textContent = on ? T('caps_on') : T('caps_off');
    if (!st.hover && !st.pinned) setHud('caps', 1400);
  }

  // ---------- события от Rust ----------
  function onHover(on) {
    clearTimeout(hoverTimer);
    if (st.settings.capsule_only) return;
    if (on) {
      if (st.hover || st.pinned) { st.hover = true; return; }
      if ((st.settings.expand_mode || 'hover') !== 'hover') return;
      st.pending = true;
      render();
      hoverTimer = setTimeout(() => { st.pending = false; st.hover = true; render(); }, st.topbusy ? DWELL.busy : DWELL.normal);
    } else {
      if (st.pending) { st.pending = false; render(); }
      if (st.hover) {
        hoverTimer = setTimeout(() => {
          st.hover = false;
          if (!st.pinned) {
            st.subview = null;
            st.preferHome = false;
          }
          render();
        }, 220);
      }
    }
  }
  function onHotkey(kind) {
    if (kind === 'toggle') {
      if (st.settings.capsule_only) return;
      if (st.pinned) {
        st.pinned = false;
        st.hover = false;
        st.subview = null;
        st.preferHome = false;
      } else {
        st.pinned = true;
      }
      render();
    } else if (kind === 'timer') {
      if (timer.running()) pauseTimer();
      else startTimer(pomoWorkMin(), 'work');
    }
  }
  listen('hover', (e) => onHover(!!e.payload));
  document.documentElement.addEventListener('mouseleave', () => {
    if (st.hover && !st.pinned) onHover(false);
  });
  listen('hotkey', (e) => onHotkey(e.payload));
  listen('capsule-mode', (e) => {
    const on = !!e.payload;
    capsuleFlash = on ? T('capsule_on') : T('capsule_off');
    clearTimeout(capsuleFlashTimer);
    capsuleFlashTimer = setTimeout(() => { capsuleFlash = ''; render(); }, 1100);
    render();
  });
  listen('drag-hover', (e) => { st.dragHover = !!e.payload; if (st.dragHover) st.subview = 'shelf'; render(); });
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
  listen('media', (e) => applyMedia(e.payload, false));
  listen('art', (e) => setArt(e.payload || null));
  listen('power', (e) => applyPower(e.payload, false));
  listen('privacy', (e) => applyPrivacy(e.payload));
  listen('clipboard', (e) => applyClipboard(e.payload));
  listen('settings', (e) => applySettings(e.payload));
  listen('device', (e) => applyDevice(e.payload, false));
  listen('devices', (e) => applyPeripherals(e.payload, false));
  listen('layout', (e) => applyLayout(e.payload));
  listen('caps', (e) => applyCaps(e.payload));
  listen('screen', () => { lastRect = ''; render(); });
  listen('sys', (e) => applySys(e.payload));
  listen('stats', (e) => { st.pomodoros = (e.payload && e.payload.pomodoros) || 0; live(); });
  listen('volume', (e) => {
    applyVolume(e.payload);
    if (adjustingVolume) return;
    if (canInlineVolume() && (inlineVolume || Date.now() < wheelUntil)) showVolume();
    else if (!e.payload.silent && st.subview !== 'audio') setHud('volume', 1600, Date.now() < wheelUntil);
  });
  listen('mic-mute', (e) => applyMicMute(e.payload));
  listen('brightness', (e) => {
    if (!e.payload) return;
    if (!brightDragging) paintBrightness(e.payload.level);
    if (!e.payload.silent) setHud('bright', 1600, Date.now() < wheelUntil);
  });

  // ---------- демо-режим (отладка): проигрывает переходы и меряет кадры ----------
  function finishPerf() {
    if (!perf) return;
    const p = perf;
    perf = null;
    if (p.n < 2) return;
    invoke('perf', {
      label: `${p.label} -> ${island.dataset.mode}`,
      frames: p.n,
      ms: Math.round(performance.now() - p.t0),
      avg: +(p.sum / p.n).toFixed(1),
      max: +p.max.toFixed(1),
    }).catch(() => {});
  }
  async function demo() {
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    // сколько кадров в секунду окно получает вообще
    let n = 0;
    const t0 = performance.now();
    await new Promise((res) => { (function f() { n++; if (performance.now() - t0 < 1000) requestAnimationFrame(f); else res(); })(); });
    invoke('perf', { label: `raf-rate (animations=${!reduceMotion})`, frames: n, ms: 1000, avg: +(1000 / n).toFixed(1), max: 0 }).catch(() => {});
    const steps = [
      () => onHover(true), () => onHover(false),
      () => applyMedia({ active: true, playing: true, title: 'Демо', artist: 'Проверка плавности', app: 'Demo', pos: 30, dur: 200, updated: Date.now() }, false),
      () => onHover(true), () => onHover(false),
      () => setHud('volume', 1400), () => setHud('clip', 1400),
      () => { st.topbusy = true; render(); }, () => { st.topbusy = false; render(); },
      () => applyMedia({ active: false }, false),
    ];
    for (const s of steps) { s(); await wait(1700); }
    invoke('perf', { label: 'demo-done', frames: 0, ms: 0, avg: 0, max: 0 }).catch(() => {});
  }

  // ---------- старт ----------
  restoreTimer();
  window.addEventListener('resize', () => { lastRect = ''; render(); });
  paint();
  render();
  invoke('snapshot').then((s) => {
    if (s.settings) applySettings(s.settings);
    if (s.power) applyPower(s.power, true);
    if (s.volume) applyVolume(s.volume);
    if (s['mic-mute']) applyMicMute(s['mic-mute']);
    if (s.privacy) applyPrivacy(s.privacy);
    if (s.device) applyDevice(s.device, true);
    if (s.devices) applyPeripherals(s.devices, true);
    if (s.shelf) applyShelf(s.shelf);
    if (s.clips) applyClips(s.clips);
    if (s.update) applyUpdate(s.update);
    if (s.sys) applySys(s.sys);
    if (s.stats) st.pomodoros = s.stats.pomodoros || 0;
    if (s.art !== undefined) setArt(s.art || null);
    if (s.media) applyMedia(s.media, true);
    render();
    if (s.demo) { st.demo = true; demo(); }
  }).catch(() => {});
})();
