// Runs before the planner. Gives it window.claude, the few things it asks the desktop for (the same as shell/preload.js).
(() => {
  const send = (what, a = '', b = '') => webkit.messageHandlers.lily.postMessage([what, String(a), String(b)]), yes = async () => { };
  const desktop = {
    app: { dock: { setIcon: yes, setBadge: t => send('badge', String(t).slice(0, 24)) } }, os: { platform: async () => 'darwin' }, window: { setOptions: yes },
    permissions: { request: async () => ({ notifications: 'granted' }) }, notification: { show: async ({ body }) => { await send('notify', String(body).slice(0, 300)); } }
  }, downloads = { save: async ({ filename, data }) => { if (!await send('save', filename, data)) throw new Error('cancelled'); } };
  const T = n => send('T', n + ' ' + Math.round(performance.timeOrigin + performance.now()) + ' ' + document.visibilityState); T('bridge'); const LS = Storage.prototype.getItem; addEventListener('DOMContentLoaded', () => T('dcl')); addEventListener('load', () => T('load')); requestAnimationFrame(() => T('raf')); new MutationObserver((m) => m.forEach(x => x.addedNodes.forEach(n => n.tagName === 'SCRIPT' && T('parsed ' + n.src.slice(-10))))).observe(document, { childList: true, subtree: true }); document.addEventListener('load', e => T('ran ' + (e.target.src || '').slice(0, 40).slice(-12)), true);
  const lock = o => { Object.values(o).forEach(v => typeof v === 'object' && lock(v)); return Object.freeze(o); };
  lock(desktop); lock(downloads);
  Object.defineProperty(window, 'claude', { value: Object.freeze({ use: async name => name === 'downloads' ? downloads : name === 'desktop' ? desktop : null }), enumerable: true });

  // WebKit ignores app-region, so the title bar moves the window from here. The rule is the one in index.html: #top and its h1 drag, the rest does not.
  addEventListener('mousedown', e => { if (e.button === 0 && (e.target.id === 'top' || e.target.closest?.('#top h1'))) { e.preventDefault(); send('drag'); } }, true);
  // As in the Electron version: no Reload menu, and no bouncing past the edges.
  addEventListener('contextmenu', e => { if (!e.target.closest?.('input,textarea')) e.preventDefault(); });
  document.documentElement.style.overscrollBehavior = 'none';

  // If WebKit has cleared the saved plans, put the app's own second copy back before the planner looks for them.
  const key = 'lily-planner-2027', get = n => { const q = new XMLHttpRequest(); q.open('GET', '/backup/' + n + '.json', false); q.send(); return q.status === 200 ? q.responseText : null; };
  try {
    T('ls0'); const had = localStorage.getItem(key); T('ls1'); if (had) return;
    const plans = get('plans'), pics = plans && JSON.parse(get('pics')); if (!plans) return;
    localStorage.setItem(key, plans); T('restored');
    if (pics) { const r = indexedDB.open(key, 1); r.onupgradeneeded = () => { const o = r.result.createObjectStore('pics'); for (const k in pics) o.put(pics[k], k); }; r.onsuccess = () => r.result.close(); }
  } catch { }
})();
