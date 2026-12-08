const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('ldiDesktop', {
  spout: o => ipcRenderer.invoke('ldi:spout', o),
  status: () => ipcRenderer.invoke('ldi:status'),
});
