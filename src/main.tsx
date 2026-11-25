import React from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter, HashRouter } from 'react-router-dom'
import App from './App'
import { ToastProvider } from './components/ui'
import { createRepository } from './lib/db'
import { initializeRepository } from './lib/store'
import { startAutoSync } from './lib/sync/controller'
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

// A fila offline sobe sozinha quando a conexão volta e a cada minuto.
startAutoSync()

// No desktop o banco é o SQLite local; na web o estado continua no localStorage.
if (window.mrqDb) {
  void initializeRepository(createRepository()).catch(() => undefined).finally(render)
} else {
  render()
}
