const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('mrqCifrasDesktop', {
  isDesktop: true,
  platform: process.platform,
})

contextBridge.exposeInMainWorld('mrqDb', {
  load: () => ipcRenderer.invoke('mrq:load'),
  save: (db) => ipcRenderer.invoke('mrq:save', db),
})
