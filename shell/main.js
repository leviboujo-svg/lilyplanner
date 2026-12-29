// Lily Planner desktop shell. The planner itself is the same set of files on Mac and Windows, served from inside the app.
const { app, BrowserWindow, ipcMain, dialog, Notification, protocol, net, shell, Menu, screen } = require('electron');
const path = require('path'), fs = require('fs'), { pathToFileURL } = require('url');
const mac = process.platform === 'darwin', ROOT = path.join(__dirname, 'planner'), HOME = 'planner://lily/index.html';
if (process.env.LILY_DATA) app.setPath('userData', process.env.LILY_DATA);
if (!app.requestSingleInstanceLock()) app.quit();
app.setAppUserModelId('com.lilyplanner.app');
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');          // the study chime
protocol.registerSchemesAsPrivileged([{ scheme: 'planner', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true } }]);
let win;
const spotFile = () => path.join(app.getPath('userData'), 'window.json');
function open() {
  let b = {}; try { b = JSON.parse(fs.readFileSync(spotFile(), 'utf8')); } catch { }
  const area = screen.getPrimaryDisplay().workAreaSize, seen = b.x != null && screen.getAllDisplays().some(({ workArea: a }) => b.x < a.x + a.width - 80 && b.x + b.width > a.x + 80 && b.y >= a.y - 10 && b.y < a.y + a.height - 80);
  win = new BrowserWindow({ width: b.width || Math.min(1280, area.width), height: b.height || Math.min(800, area.height), ...(seen ? { x: b.x, y: b.y } : {}), minWidth: 420, minHeight: 560, show: false, title: 'Lily Planner', backgroundColor: '#f9d3da', autoHideMenuBar: true, icon: path.join(__dirname, 'icon.png'),
    ...(mac ? { titleBarStyle: 'hiddenInset', trafficLightPosition: { x: 20, y: 19 } } : {}), webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, sandbox: true, nodeIntegration: false, backgroundThrottling: false, spellcheck: mac } });
  if (b.max) win.maximize(); win.once('ready-to-show', () => win.show());
  win.on('close', () => { try { fs.writeFileSync(spotFile(), JSON.stringify({ ...win.getNormalBounds(), max: win.isMaximized() })); } catch { } });
  win.webContents.setWindowOpenHandler(({ url }) => { if (/^https:/.test(url)) shell.openExternal(url); return { action: 'deny' }; });
  win.webContents.on('will-navigate', (e, url) => { if (!url.startsWith('planner://lily/')) e.preventDefault(); });
  win.webContents.session.setPermissionRequestHandler((_, what, ok) => ok(what === 'clipboard-sanitized-write'));
  win.loadURL(HOME);
}
const mine = e => e.senderFrame?.url.startsWith('planner://lily/');
ipcMain.handle('save', async (e, name, data) => { if (!mine(e)) return false; const r = await dialog.showSaveDialog(win, { defaultPath: path.join(app.getPath('documents'), path.basename(String(name))) }); if (r.canceled) return false; await fs.promises.writeFile(r.filePath, String(data)); return true; });
ipcMain.handle('notify', (e, body) => { if (!mine(e) || !Notification.isSupported()) return; const n = new Notification({ title: 'Lily Planner', body: String(body).slice(0, 300) }); n.on('click', () => { win?.show(); win?.focus(); }); n.show(); });
ipcMain.handle('badge', (e, text) => { if (mine(e) && mac) app.dock.setBadge(String(text).slice(0, 24)); return mac; });
app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
app.on('window-all-closed', () => app.quit());
app.whenReady().then(() => {
  protocol.handle('planner', q => { const f = path.normalize(path.join(ROOT, decodeURIComponent(new URL(q.url).pathname))); return f.startsWith(ROOT + path.sep) && fs.existsSync(f) ? net.fetch(pathToFileURL(f).toString()) : new Response('Not found', { status: 404 }); });
  Menu.setApplicationMenu(mac ? Menu.buildFromTemplate([{ role: 'appMenu' }, { role: 'editMenu' }, { label: 'View', submenu: [{ role: 'resetZoom' }, { role: 'zoomIn' }, { role: 'zoomOut' }, { type: 'separator' }, { role: 'togglefullscreen' }] }, { role: 'windowMenu' }]) : null);
  open();
});
