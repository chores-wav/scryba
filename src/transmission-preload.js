const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('transmissionAPI', {
  onUpdate(callback) {
    const listener = (_event, data) => callback(data);
    ipcRenderer.on('gm-transmission:update', listener);
    return () => ipcRenderer.removeListener('gm-transmission:update', listener);
  }
});
