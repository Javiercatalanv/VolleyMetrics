// The bridge the app reads as `window.volleyMetricsDesktop` (typed in src/lib/desktop.ts).
// Only these calls cross into the main process; the page never sees Node or Electron.

const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('volleyMetricsDesktop', {
  platform: process.platform,
  showMessage: (options) => ipcRenderer.invoke('dialog:message', options),
  saveFile: (options) => ipcRenderer.invoke('file:save', options),
  openTextFile: () => ipcRenderer.invoke('file:open'),
  printToPdf: (html) => ipcRenderer.invoke('pdf:print', html),
  capture: (rect) => ipcRenderer.invoke('window:capture', rect),
  setLanguage: (language) => ipcRenderer.send('menu:language', language),
  onCommand: (listener) => {
    const handler = (_event, command) => listener(command);
    ipcRenderer.on('menu:command', handler);
    return () => ipcRenderer.removeListener('menu:command', handler);
  },
});
