// A bare Electron window that follows the native shell contract, so old.js also runs unchanged at the real planner://lily address.
const { app, BrowserWindow, protocol } = require('electron'), { answer, readProfile } = require('./lib');
app.setPath('userData', process.env.LILY_DATA); protocol.registerSchemesAsPrivileged([{ scheme: 'planner', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true } }]);
app.on('window-all-closed', () => app.quit());
app.whenReady().then(() => {
  const state = { files: process.env.LILY_OLD ? readProfile(process.env.LILY_OLD) : null };
  protocol.handle('planner', q => { const a = answer(state, decodeURIComponent(new URL(q.url).pathname.slice(1))); return new Response(a ? a.body : 'Not found', { status: a ? 200 : 404, headers: { 'Content-Type': a?.type || 'text/plain' } }); });
  new BrowserWindow({ width: 1204, height: 720 }).loadURL('planner://lily/' + (process.env.PAGE || 'index.html'));
});
