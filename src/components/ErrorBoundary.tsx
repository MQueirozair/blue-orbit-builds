import { Component, type ErrorInfo, type ReactNode } from 'react'

/** Evita perder a tela inteira em uma falha de renderização; os dados gravados permanecem no dispositivo. */
export default class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Falha na interface:', error, info.componentStack)
  }

  render() {
    if (this.state.failed) return <div className="mx-auto max-w-xl p-6">
      <h1 className="text-2xl font-bold">A tela não pôde ser exibida.</h1>
      <p className="mt-3 text-sm text-muted">Seus dados salvos neste dispositivo não foram apagados. Recarregue a página; se o erro voltar, use “Restaurar backup” em Repertório Offline com um backup anterior. O campo da cifra também pode ser recuperado assim.</p>
      <button className="btn-primary mt-5" onClick={() => window.location.reload()}>Recarregar</button>
    </div>
    return this.props.children
  }
}
