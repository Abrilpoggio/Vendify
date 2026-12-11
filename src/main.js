'use strict';
const { app, BrowserWindow, ipcMain, dialog, session, Menu, nativeImage } = require('electron');
const path = require('path');
const fs = require('fs');
const { Store } = require('./db');
const { createApi } = require('./api');
const L = require('./license');
const { createPhoneBridge } = require('./phone-bridge');

let secret = null;
try { secret = require('./license-secret'); } catch (e) { /* se informa en pantalla */ }

if (!app.requestSingleInstanceLock()) app.quit();
if (process.platform === 'win32') app.setAppUserModelId('com.vendify.kiosco');

let win, api, phoneBridge;

function createLicense() {
  const file = path.join(app.getPath('userData'), 'license.json');
  const machineId = L.getMachineId();
  const read = () => { try { return JSON.parse(fs.readFileSync(file, 'utf8')).key; } catch (e) { return null; } };
  return {
    machineId,
    // Se re-verifica en cada arranque contra el ID de ESTA PC: copiar el archivo a otra PC no sirve.
    isActivated: () => !!secret && !!read() && L.verifyKey(machineId, read(), secret),
    activate(key) {
      if (!secret) throw new Error('Build sin secreto de licencias (falta src/license-secret.js)');
      if (!L.verifyKey(machineId, key, secret)) return false;
      fs.writeFileSync(file, JSON.stringify({ key: L.normalizeKey(key), machineId, at: new Date().toISOString() }));
      return true;
    },
  };
}

function loadAppIcon() {
  const icoPath = path.join(__dirname, 'assets', 'icon.ico').replace('app.asar', 'app.asar.unpacked');
  const pngPath = path.join(__dirname, 'assets', 'icon.png');
  const img = nativeImage.createFromPath(fs.existsSync(icoPath) ? icoPath : pngPath);
  return img.isEmpty() ? pngPath : img;
}

function createWindow() {
  const { shell } = require('electron');
  const appIcon = loadAppIcon();
  win = new BrowserWindow({
    width: 1366, height: 820, minWidth: 1024, minHeight: 650, backgroundColor: '#0b1431',
    title: 'Vendify', icon: appIcon, autoHideMenuBar: true,
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: true },
  });
  if (typeof appIcon !== 'string') win.setIcon(appIcon);
  win.maximize();
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^(https?:\/\/|mailto:)/i.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });
  win.loadFile(path.join(__dirname, 'renderer', 'index.html'));
  win.on('closed', () => { win = null; });
}

app.whenReady().then(() => {
  Menu.setApplicationMenu(null);
  const store = new Store(path.join(app.getPath('userData'), 'vendify-data.json'));
  const license = createLicense();
  api = createApi(store, license);

  phoneBridge = createPhoneBridge({
    userDataDir: app.getPath('userData'),
    rendererDir: path.join(__dirname, 'renderer'),
    getStoreData: () => store.data,
    onScan: payload => {
      if (win && !win.isDestroyed()) win.webContents.send('phone:scan', payload);
    },
    onStatusChange: st => {
      if (win && !win.isDestroyed()) win.webContents.send('phone:status', st);
    },
  });

  session.defaultSession.setPermissionRequestHandler((wc, permission, cb) => cb(permission === 'media')); // cámara
  session.defaultSession.setPermissionCheckHandler((wc, permission) => permission === 'media');

  ipcMain.handle('rpc', (e, channel, arg) => {
    try {
      // Sin licencia solo se permite el canal de activación
      if (!channel.startsWith('license:') && !license.isActivated()) throw new Error('Programa no activado');
      return { ok: true, data: api.handle(channel, arg) };
    } catch (err) { return { ok: false, error: err.message }; }
  });

  ipcMain.handle('phone:start', async (_e, preferredIp) => {
    if (!license.isActivated()) throw new Error('Programa no activado');
    return phoneBridge.start(preferredIp);
  });
  ipcMain.handle('phone:stop', async () => phoneBridge.stop());
  ipcMain.handle('phone:setIp', (_e, ip) => {
    if (!license.isActivated()) throw new Error('Programa no activado');
    return phoneBridge.setIp(ip);
  });
  ipcMain.handle('phone:status', () => phoneBridge.getStatus());

  ipcMain.handle('saveCsv', async (e, name, content) => {
    if (!license.isActivated()) return { ok: false };
    const r = await dialog.showSaveDialog(win, {
      defaultPath: name, filters: [{ name: 'CSV (Excel)', extensions: ['csv'] }],
    });
    if (r.canceled || !r.filePath) return { ok: false };
    fs.writeFileSync(r.filePath, '\uFEFF' + content, 'utf8'); // BOM para que Excel respete tildes
    return { ok: true, path: r.filePath };
  });

  createWindow();
  app.on('activate', () => { if (!BrowserWindow.getAllWindows().length) createWindow(); });
});

app.on('before-quit', () => { if (phoneBridge) phoneBridge.stop(); });
app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
app.on('window-all-closed', () => app.quit());
