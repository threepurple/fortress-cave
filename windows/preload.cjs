const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('launcher', {
  onStatus(callback) {
    if (typeof callback !== 'function') return;
    ipcRenderer.on('launcher:status', (_event, message, percent) => callback(String(message), Number(percent)));
  },
  launchFortress() { return ipcRenderer.invoke('launcher:launch-fortress'); },
  checkGame() { return ipcRenderer.invoke('launcher:check-game'); },
  checkLauncher() { return ipcRenderer.invoke('launcher:check-launcher'); }
});
