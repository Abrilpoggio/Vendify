'use strict';
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('native', {
  call: async (channel, arg) => {
    const r = await ipcRenderer.invoke('rpc', channel, arg);
    if (!r.ok) throw new Error(r.error);
    return r.data;
  },
  saveCsv: (name, content) => ipcRenderer.invoke('saveCsv', name, content),
  phoneStart: ip => ipcRenderer.invoke('phone:start', ip),
  phoneStop: () => ipcRenderer.invoke('phone:stop'),
  phoneSetIp: ip => ipcRenderer.invoke('phone:setIp', ip),
  phoneStatus: () => ipcRenderer.invoke('phone:status'),
  onPhoneScan: fn => ipcRenderer.on('phone:scan', (_e, data) => fn(data)),
  onPhoneStatus: fn => ipcRenderer.on('phone:status', (_e, data) => fn(data)),
});
