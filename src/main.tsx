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
import { attachTabAutocomplete, wordsFromText } from './lib/autocomplete'
import { CHORD_TOKEN_RE } from './lib/chords'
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
// As palavras vêm da própria biblioteca (títulos, artistas e gêneros já
// salvos), das palavras que o usuário digitou antes e, por último, de um
// dicionário genérico — nunca o contrário.
let autocompletePhrasesCache: { sig: string; phrases: string[] } | null = null

function libraryPhrases(): string[] {
  const songs = store.get().songs
  const sig = songs.reduce((acc, s) => acc + s.title.length + s.artist.length + s.genre.length + s.content.length, songs.length)
  if (autocompletePhrasesCache?.sig === String(sig)) return autocompletePhrasesCache.phrases
  const phrases: string[] = []
  const push = (text: string) => {
    if (phrases.length >= 6000) return
    const line = text.trim()
    if (line.split(/\s+/).filter(Boolean).length >= 3) phrases.push(line)
  }
  for (const s of songs) {
    push(s.title)
    push(s.artist)
    push(s.genre)
    for (const rawLine of s.content.split('\n')) {
      const line = rawLine.trim()
      if (!line) continue
      const tokens = line.split(/\s+/).filter(Boolean)
      const valid = tokens.filter((token) => CHORD_TOKEN_RE.test(token)).length
      if (tokens.length && valid / tokens.length >= 0.6) continue
      push(line)
    }
    if (phrases.length >= 6000) break
  }
  autocompletePhrasesCache = { sig: String(sig), phrases }
  return phrases
}

let autocompleteWordsCache: { sig: string; words: string[] } | null = null

function libraryWords(): string[] {
  const songs = store.get().songs
  const sig = songs.reduce((acc, s) => acc + s.title.length + s.artist.length + s.genre.length + s.content.length, songs.length)
  if (autocompleteWordsCache?.sig === String(sig)) return autocompleteWordsCache.words
  const words = wordsFromText(songs.map((s) => `${s.title} ${s.artist} ${s.genre} ${s.content}`).join('\n')).slice(0, 4000)
  autocompleteWordsCache = { sig: String(sig), words }
  return words
}

attachTabAutocomplete(document, {
  corpus: () => {
    const songs = store.get().songs
    return {
      titles: songs.map((s) => s.title),
      artists: songs.map((s) => s.artist),
      genres: songs.map((s) => s.genre),
      words: libraryWords(),
      phrases: libraryPhrases(),
    }
  },
})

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
