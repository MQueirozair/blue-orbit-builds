import { Link, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { Music2 } from 'lucide-react'
import Header from './components/Header'
import Home from './screens/Home'
import MySongs from './screens/MySongs'
import NewSong from './screens/NewSong'
import SongViewer from './screens/SongViewer'
import { LiveSetlist, MyLists, NewList, ViewRepertoire } from './screens/Repertoires'
import Offline from './screens/Offline'
import Design from './screens/Design'
import Landing from './screens/Landing'
import Shared from './screens/Shared'
import { Privacy, Terms } from './screens/Legal'
import {
  AISongFinder, Account, Admin, Bible, Chat, ChordDictionary, Devotional, Gallery,
  GenericScreen, Groups, HarmonyGenerator, Help, Importer, Polls, Transcriber, TransposeTool,
} from './screens/Misc'
import { Button } from './components/ui'
import ErrorBoundary from './components/ErrorBoundary'

export default function App() {
  const isLanding = useLocation().pathname === '/landing'
  return <div className="flex min-h-screen flex-col bg-bg text-text">
    {!isLanding && <Header />}
    <main className={isLanding ? 'w-full flex-1' : 'mx-auto w-full max-w-[1440px] flex-1 px-4 py-6'}>
      <ErrorBoundary>
      <Routes>
        <Route path="/" element={<Navigate to="/home" replace />} />
        <Route path="/landing" element={<Landing />} />
        <Route path="/login" element={<Login />} />
        <Route path="/home" element={<Home />} />
        <Route path="/mysongs" element={<MySongs />} />
        <Route path="/newsong" element={<NewSong />} />
        <Route path="/song" element={<SongViewer />} />
        <Route path="/repertoires" element={<MyLists />} />
        <Route path="/newlist" element={<NewList />} />
        <Route path="/repertoire" element={<ViewRepertoire />} />
        <Route path="/shared" element={<Shared />} />
        <Route path="/live" element={<LiveSetlist />} />
        <Route path="/offline" element={<Offline />} />
        <Route path="/groups" element={<Groups />} />
        <Route path="/account" element={<Account />} />
        <Route path="/transpose" element={<TransposeTool />} />
        <Route path="/harmony" element={<HarmonyGenerator />} />
        <Route path="/ai-songs" element={<AISongFinder />} />
        <Route path="/chords" element={<ChordDictionary />} />
        <Route path="/importer" element={<Importer />} />
        <Route path="/transcriber" element={<Transcriber />} />
        <Route path="/bible" element={<Bible />} />
        <Route path="/devotional" element={<Devotional />} />
        <Route path="/polls" element={<Polls />} />
        <Route path="/chat" element={<Chat />} />
        <Route path="/admin" element={<Admin />} />
        <Route path="/help" element={<Help />} />
        <Route path="/gallery" element={<Gallery />} />
        <Route path="/scale" element={<GenericScreen title="Escala de voluntários" icon={Music2} />} />
        <Route path="/agenda" element={<GenericScreen title="Agenda do grupo" icon={Music2} />} />
        <Route path="/rehearsal" element={<GenericScreen title="Ensaio virtual" icon={Music2} />} />
        <Route path="/design" element={<Design />} />
        <Route path="/privacidade" element={<Privacy />} />
        <Route path="/termos" element={<Terms />} />
        <Route path="*" element={<GenericScreen title="Página não encontrada" icon={Music2} />} />
      </Routes>
      </ErrorBoundary>
    </main>
    {!isLanding && <footer className="border-t border-border px-4 py-4 text-center text-xs text-muted">
      Nota Franca · cifras sem interrupção · <Link className="link" to="/landing">Landing page</Link> · <Link className="link" to="/privacidade">Privacidade</Link> · <Link className="link" to="/termos">Termos</Link> · <Link className="link" to="/design">Design system</Link>
    </footer>}
  </div>
}

function Login() {
  return <div className="flex min-h-[70vh] items-center justify-center">
    <div className="w-full max-w-sm text-center">
      <Music2 size={48} className="mx-auto text-accent" />
      <h1 className="mt-4 text-display font-bold text-accent">Nota Franca</h1>
      <p className="mt-2 text-sm text-muted">Sua música, do seu jeito. Sem anúncio, sem pressa.</p>
      <Link to="/home" className="btn-primary mt-6 w-full">Entrar no acervo</Link>
      <p className="mt-4 text-xs text-muted">Nesta reconstrução os dados ficam no seu dispositivo. A autenticação com provedor próprio pode ser conectada depois.</p>
      <Link to="/landing" className="link mt-3 inline-block text-xs">Ver a página de apresentação</Link>
    </div>
  </div>
}
