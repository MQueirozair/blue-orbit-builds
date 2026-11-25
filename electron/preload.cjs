const { contextBridge } = require('electron')

contextBridge.exposeInMainWorld('notaFrancaDesktop', {
  isDesktop: true,
  platform: process.platform,
})
