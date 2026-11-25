const { app, BrowserWindow, shell, dialog, ipcMain } = require('electron')
const fs = require('node:fs')
const path = require('node:path')
const initSqlJs = require('sql.js')

let sqlite = null
let dbFile = ''

function persist() {
  fs.writeFileSync(dbFile, Buffer.from(sqlite.export()))
}

async function openDatabase() {
  const SQL = await initSqlJs()
  dbFile = path.join(app.getPath('userData'), 'mrq-cifras.sqlite')
  fs.mkdirSync(path.dirname(dbFile), { recursive: true })
  sqlite = fs.existsSync(dbFile) ? new SQL.Database(fs.readFileSync(dbFile)) : new SQL.Database()
  sqlite.run('CREATE TABLE IF NOT EXISTS kv (key text primary key, value text)')
  persist()
}

function readDb() {
  const statement = sqlite.prepare('SELECT value FROM kv WHERE key = ?')
  try {
    statement.bind(['db'])
    if (!statement.step()) return null
    return JSON.parse(statement.get()[0])
  } finally {
    statement.free()
  }
}

function writeDb(value) {
  const statement = sqlite.prepare('INSERT INTO kv (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value')
  try {
    statement.bind(['db', JSON.stringify(value)])
    statement.step()
    persist()
    return true
  } catch {
    return false
  } finally {
    statement.free()
  }
}

function createWindow() {
  const win = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 780,
    minHeight: 600,
    title: 'MRQ Cifras',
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

app.whenReady().then(async () => {
  await openDatabase()
  ipcMain.handle('mrq:load', () => {
    try { return readDb() } catch { return null }
  })
  ipcMain.handle('mrq:save', (_event, value) => writeDb(value))
  createWindow()
  app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow() })
})
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit() })
