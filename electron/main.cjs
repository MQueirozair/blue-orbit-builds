const { app, BrowserWindow, shell, dialog } = require('electron')
const path = require('node:path')

function createWindow() {
  const win = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 780,
    minHeight: 600,
    title: 'Nota Franca',
    backgroundColor: '#0A0E14',
    webPreferences: { preload: path.join(__dirname, 'preload.cjs'), contextIsolation: true, nodeIntegration: false },
  })
  win.loadFile(path.join(__dirname, '..', 'dist', 'index.html'))
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:/.test(url)) { shell.openExternal(url); return { action: 'deny' } }
    return { action: 'allow' }
  })
  win.webContents.session.on('will-download', (_event, item) => {
    const suggested = item.getFilename()
    const target = dialog.showSaveDialogSync(win, { defaultPath: suggested })
    if (target) item.setSavePath(target)
    else item.cancel()
  })
}

app.whenReady().then(() => {
  createWindow()
  app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow() })
})
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit() })
