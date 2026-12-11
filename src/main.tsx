import React from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter, HashRouter } from 'react-router-dom'
import App from './App'
import { ToastProvider } from './components/ui'
import { createRepository } from './lib/db'
import { connectImportedDatabase } from './lib/db/imported'
import { initializeRepository, store } from './lib/store'
import { getSession, handleAuthCallback } from './lib/auth'
import { restoreIdentity } from './lib/bootstrap'
import { handleCloudAuthCallback, scheduleCloudSync, startCloudAutoSync } from './lib/cloud'
import { loadSettings } from './lib/settings'
import { attachTabAutocomplete } from './lib/autocomplete'
import './styles.css'

// Browser routes on web (matches the original URLs); hash routes inside Electron file://.
const Router = window.location.protocol === 'file:' ? HashRouter : BrowserRouter

function render() {
  ReactDOM.createRoot(document.getElementById('root')!).render(
    <React.StrictMode>
      <Router>
        <ToastProvider><App /></ToastProvider>
      </Router>
    </React.StrictMode>,
  )
}

// Autocompletar com Tab em todo o app: sugestão da palavra enquanto digita.
attachTabAutocomplete(document)

// A fila offline sobe sozinha quando a conexão volta, no intervalo escolhido em Configurações.
const syncSettings = loadSettings()
if (syncSettings.autoSync) startCloudAutoSync(Math.max(1, syncSettings.syncInterval) * 60_000)

// Cada alteração salva é enviada ao Supabase alguns segundos depois (se houver sessão).
// É isso que faz um repertório criado no PC aparecer no celular sem esperar o intervalo.
store.subscribe(() => scheduleCloudSync())

// Registra o service worker apenas na web (file:// do Electron não suporta).
if ('serviceWorker' in navigator && window.location.protocol.startsWith('http')) {
  window.addEventListener('load', () => { navigator.serviceWorker.register('/sw.js').catch(() => undefined) })
}

// No desktop o banco é o SQLite local; na web o estado continua no localStorage.
async function boot() {
  if (window.mrqDb) await initializeRepository(createRepository()).catch(() => undefined)
  // Primeira abertura: liga o acervo real (233 cifras) ao que já existe no dispositivo.
  await connectImportedDatabase().catch(() => undefined)

  // Retorno do login. Primeiro o Supabase (se a entrada veio de “Conectar Supabase”),
  // porque ele também usa `code` na URL e precisa consumi-lo antes do login Google local.
  try {
    await handleCloudAuthCallback().catch(() => false)
    await handleAuthCallback()
  } catch (e) {
    const message = e instanceof Error ? e.message : 'Não foi possível entrar.'
    const url = new URL(window.location.href)
    url.pathname = '/login'
    url.search = `?authError=${encodeURIComponent(message)}`
    url.hash = ''
    window.history.replaceState({}, '', `${url.pathname}${url.search}`)
  }

  // Só identidades autenticadas entram: primeiro a nuvem, depois a foto/dados do Google.
  await restoreIdentity(getSession())
  render()
}

void boot()
