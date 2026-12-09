import { useEffect } from 'react'
import { Link, Navigate, Outlet, Route, Routes, useLocation } from 'react-router-dom'
import { Music2 } from 'lucide-react'
import { useSettings } from './lib/settings'
import { applyGlobalSettings } from './lib/applyGlobalSettings'
import Header from './components/Header'
import Home from './screens/Home'
import Admin from './screens/Admin'
import MySongs from './screens/MySongs'
import NewSong from './screens/NewSong'
import SongViewer from './screens/SongViewer'
import { LiveSetlist, MyLists, NewList, ViewRepertoire } from './screens/Repertoires'
import RepertoireVideoCarousel from './screens/RepertoireVideoCarousel'
import Offline from './screens/Offline'
import Design from './screens/Design'
import Landing from './screens/Landing'
import Shared from './screens/Shared'
import { Privacy, Terms } from './screens/Legal'
import { AISongFinder, Account, Chat, ChordDictionary, Gallery, GenericScreen, GroupAgenda, GroupScale, Groups, HarmonyGenerator, Importer, Polls, Transcriber, TransposeTool, VirtualRehearsal } from './screens/Misc'
import Help from './screens/Help'
import Devotional from './screens/Devotional'
import Bible from './screens/Bible'
import { Button } from './components/ui'
import ErrorBoundary from './components/ErrorBoundary'
import FloatingVideo from './components/FloatingVideo'
import MobileTabBar from './components/MobileTabBar'
import Settings from './screens/Settings'
import Mashup from './screens/Mashup'
import Download from './screens/Download'
import Login from './screens/Login'
import RequireSession from './components/RequireSession'
import ChurchEvents from './screens/ChurchEvents'

export default function App() {
  const settings = useSettings()
  useEffect(() => applyGlobalSettings(settings), [settings])
  const pathname = useLocation().pathname
  const isLanding = pathname === '/landing'
  const isSong = pathname === '/song'
  const isLive = pathname === '/live'
  const immersive = isLanding || isSong || isLive
  return <div className="flex min-h-screen flex-col bg-bg text-text">
    {!immersive && <Header />}
    <main className={immersive ? 'w-full flex-1' : 'mx-auto w-full max-w-[1440px] flex-1 px-4 pb-28 pt-6 lg:pb-6'}>
      <ErrorBoundary>
      <Routes>
        <Route path="/landing" element={<Landing />} />
        <Route path="/login" element={<Login />} />
        <Route path="/privacidade" element={<Privacy />} />
        <Route path="/termos" element={<Terms />} />
        <Route path="/download" element={<Download />} />
        <Route element={<RequireSession><Outlet /></RequireSession>}>
          <Route path="/" element={<Navigate to="/home" replace />} />
          <Route path="/home" element={<Home />} />
          <Route path="/mysongs" element={<MySongs />} />
          <Route path="/newsong" element={<NewSong />} />
          <Route path="/song" element={<SongViewer />} />
          <Route path="/repertoires" element={<MyLists />} />
          <Route path="/newlist" element={<NewList />} />
          <Route path="/repertoire" element={<ViewRepertoire />} />
          <Route path="/shared" element={<Shared />} />
          <Route path="/live" element={<LiveSetlist />} />
          <Route path="/videocarousel" element={<RepertoireVideoCarousel />} />
          <Route path="/offline" element={<Offline />} />
          <Route path="/groups" element={<Groups />} />
          <Route path="/events" element={<ChurchEvents />} />
          <Route path="/account" element={<Account />} />
          <Route path="/settings" element={<Settings />} />
          <Route path="/mashup" element={<Mashup />} />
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
          <Route path="/scale" element={<GroupScale />} />
          <Route path="/agenda" element={<GroupAgenda />} />
          <Route path="/rehearsal" element={<VirtualRehearsal />} />
          <Route path="/design" element={<Design />} />
          <Route path="*" element={<GenericScreen title="Página não encontrada" icon={Music2} />} />
        </Route>
      </Routes>
      </ErrorBoundary>
    </main>
    {!immersive && pathname !== '/login' && <MobileTabBar />}
    {!immersive && <footer className="hidden border-t border-border px-4 py-4 text-center text-xs text-muted lg:block">
      MRQ Cifras · a música continua · <Link className="link" to="/download">Baixar aplicativo</Link> · <Link className="link" to="/landing">Landing page</Link> · <Link className="link" to="/privacidade">Privacidade</Link> · <Link className="link" to="/termos">Termos</Link> · <Link className="link" to="/design">Design system</Link>
    </footer>}
    <FloatingVideo />
  </div>
}


