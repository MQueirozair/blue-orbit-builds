const { contextBridge } = require('electron')

contextBridge.exposeInMainWorld('mrqCifrasDesktop', {
  isDesktop: true,
  platform: process.platform,
})
