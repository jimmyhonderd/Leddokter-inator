// Leddokter-inator Desktop — het spel + wall-bediening als Windows-app, met Spout-uitgang naar Resolume.
const { app, BrowserWindow, protocol, net, ipcMain, session, shell } = require('electron');
const path = require('path');
const { pathToFileURL } = require('url');

const SCHEME = 'ldi';
const ORIGIN = `${SCHEME}://app`;
protocol.registerSchemesAsPrivileged([{ scheme: SCHEME, privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true, stream: true } }]);
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');

const WEB = path.join(__dirname, 'web');
const PRELOAD = path.join(__dirname, 'preload.js');
const ICON = path.join(WEB, 'icons', 'icon-512.png');

// ---------------------------------------------------------------- Spout (native)
let sp = null, spErr = '';
function loadSpout() {
  if (sp || spErr) return sp;
  try {
    const koffi = require('koffi');
    const dll = app.isPackaged ? path.join(process.resourcesPath, 'ldispout.dll') : path.join(__dirname, 'native', 'ldispout.dll');
    const lib = koffi.load(dll);
    sp = {
      open: lib.func('int ldi_spout_open(const char *name)'),
      send: lib.func('int ldi_spout_send(const uint8_t *px, uint32_t w, uint32_t h, uint32_t pitch)'),
      close: lib.func('void ldi_spout_close()'),
    };
  } catch (e) { spErr = String(e && e.message || e); }
  return sp;
}

const state = { on: false, name: 'Leddokter-inator', w: 1920, h: 1080, fps: 0, frames: 0, ok: false, err: '', lastSize: '' };
let out = null, fpsTimer = null;

function startOut() {
  if (out && !out.isDestroyed()) {
    const [w, h] = out.getContentSize();
    if (w !== state.w || h !== state.h) out.setContentSize(state.w, state.h);
    return;
  }
  out = new BrowserWindow({
    show: false, width: state.w, height: state.h, useContentSize: true, frame: false,
    enableLargerThanScreen: true, backgroundColor: '#050505',
    webPreferences: { offscreen: true, preload: PRELOAD, backgroundThrottling: false, zoomFactor: 1 },
  });
  out.webContents.setFrameRate(60);
  out.webContents.on('paint', (_e, _dirty, img) => {
    if (!state.on || !sp) return;
    const s = img.getSize();
    if (!s.width || !s.height) return;
    const ok = sp.send(img.toBitmap(), s.width, s.height, s.width * 4) === 1;
    state.ok = ok; state.frames++; state.lastSize = `${s.width}×${s.height}`;
  });
  out.on('closed', () => { out = null; });
  out.loadURL(`${ORIGIN}/index.html?wall=1&spout=1`);
}
function stopOut() { if (out && !out.isDestroyed()) out.destroy(); out = null; }

function applySpout(o) {
  if (o.w) state.w = Math.max(16, Math.min(8192, o.w | 0));
  if (o.h) state.h = Math.max(16, Math.min(8192, o.h | 0));
  if (typeof o.name === 'string' && o.name.trim()) state.name = o.name.trim().slice(0, 250);
  if (typeof o.on === 'boolean') state.on = o.on;
  if (state.on) {
    if (!loadSpout()) { state.on = false; state.err = 'Spout kon niet laden: ' + spErr; return status(); }
    if (!sp.open(state.name)) { state.on = false; state.err = 'DirectX 11 kon niet starten'; return status(); }
    state.err = '';
    startOut();
    if (!fpsTimer) fpsTimer = setInterval(() => { state.fps = state.frames; state.frames = 0; }, 1000);
  } else {
    stopOut();
    if (sp) sp.close();
    clearInterval(fpsTimer); fpsTimer = null; state.fps = 0; state.ok = false;
  }
  return status();
}
function status() { return { on: state.on, name: state.name, w: state.w, h: state.h, fps: state.fps, ok: state.ok, err: state.err, size: state.lastSize }; }

ipcMain.handle('ldi:spout', (_e, o) => applySpout(o || {}));
ipcMain.handle('ldi:status', () => status());

// ---------------------------------------------------------------- vensters
function makeMain() {
  const win = new BrowserWindow({
    width: 1440, height: 920, minWidth: 900, minHeight: 600, backgroundColor: '#050505', icon: ICON,
    title: 'Leddokter-inator', autoHideMenuBar: true,
    webPreferences: { preload: PRELOAD, backgroundThrottling: false },
  });
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith(ORIGIN)) {
      return { action: 'allow', overrideBrowserWindowOptions: { autoHideMenuBar: true, backgroundColor: '#050505', icon: ICON, webPreferences: { preload: PRELOAD, backgroundThrottling: false } } };
    }
    shell.openExternal(url);
    return { action: 'deny' };
  });
  win.loadURL(`${ORIGIN}/index.html`);
  win.on('closed', () => app.quit());
}

app.whenReady().then(() => {
  protocol.handle(SCHEME, req => {
    const u = new URL(req.url);
    let p = decodeURIComponent(u.pathname);
    if (!p || p === '/') p = '/index.html';
    const file = path.normalize(path.join(WEB, p));
    if (!file.startsWith(WEB)) return new Response('nee', { status: 403 });
    return net.fetch(pathToFileURL(file).toString());
  });
  session.defaultSession.setPermissionRequestHandler((_wc, _perm, cb) => cb(true));
  session.defaultSession.setPermissionCheckHandler(() => true);
  makeMain();
});
app.on('before-quit', () => { try { stopOut(); if (sp) sp.close(); } catch (e) {} });
app.on('window-all-closed', () => app.quit());
