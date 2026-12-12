// Общий каталог для острова и редактора раскладки. SVG только из локальных констант.
(() => {
  const paths = {
    timer: '<circle cx="12" cy="14" r="8"/><path d="M10 2h4M12 14l3-4M18 7l1.5-1.5"/>',
    clips: '<rect x="8" y="8" width="13" height="13" rx="3"/><path d="M15 5V4a2 2 0 0 0-2-2H5a3 3 0 0 0-3 3v8a2 2 0 0 0 2 2h1"/>',
    shelf: '<path d="M3 9h18M3 18V6a2 2 0 0 1 2-2h5l2 2h7a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z"/>',
    audio: '<path d="M3 15v-3a9 9 0 1 1 18 0v3"/><rect x="3" y="13" width="4" height="7" rx="1.5"/><rect x="17" y="13" width="4" height="7" rx="1.5"/>',
    devices: '<rect x="2" y="6" width="18" height="12" rx="3"/><path d="M23 10v4M6 10v4M10 10v4M14 10v4"/>',
    stats: '<path d="M2 12h5l3-8 4 16 3-8h5"/>',
    mixer: '<path d="M3 7h3m4 0h11M3 17h11m4 0h3"/><circle cx="8" cy="7" r="2"/><circle cx="16" cy="17" r="2"/>',
    settings: '<circle cx="12" cy="12" r="3"/><path d="m9 4 1-2h4l1 2 2 1 2-.3 2 3.5-1.5 2v3.6l1.5 2-2 3.5-2-.3-2 1-1 2h-4l-1-2-2-1-2 .3-2-3.5 1.5-2v-3.6L3 8.2l2-3.5L7 5Z"/>',
  };
  const keys = Object.keys(paths);
  const defaults = keys.slice(0, 4);
  function layout(s) {
    const a = s.quick_actions;
    return Array.isArray(a) && a.length === 4 && new Set(a).size === 4 && a.every(k => keys.includes(k))
      ? a.slice() : defaults.slice();
  }
  function icon(key) {
    return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + paths[key] + '</svg>';
  }
  window.DI_QUICK = { keys, defaults, layout, icon };
})();
