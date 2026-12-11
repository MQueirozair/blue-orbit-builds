import { FileDown, Printer } from 'lucide-react'
import { useState } from 'react'
import { openPrintWindow, type PrintSettings } from '../lib/printSheet'
import { loadSettings } from '../lib/settings'
import { Button, Modal } from './ui'

export type SongPrintExportProps = {
  title: string
  artist?: string
  keyLabel?: string
  content: string
  open?: boolean
  trigger?: boolean
  onClose?: () => void
}

export function printSettingsFromPreferences(): PrintSettings {
  const settings = loadSettings()
  return {
    chords: settings.printChords,
    sections: settings.printSections,
    pageNumbers: settings.printPageNumbers,
    paperSize: settings.paperSize || 'A4',
    orientation: settings.printOrientation === 'landscape' ? 'landscape' : 'portrait',
  }
}

export default function SongPrintExport({ title, artist = '', keyLabel = '', content, open, trigger = true, onClose }: SongPrintExportProps) {
  const [internalOpen, setInternalOpen] = useState(false)
  const visible = open ?? internalOpen
  const close = () => { setInternalOpen(false); onClose?.() }

  const print = (dark: boolean) => {
    openPrintWindow({ title, artist, keyLabel, content, dark }, printSettingsFromPreferences())
    close()
  }

  return <>
    {trigger && <Button size="sm" variant="ghost" aria-label="Exportar cifra" onClick={() => setInternalOpen(true)}><Printer size={15} /> Exportar</Button>}
    <Modal open={visible} onClose={close} title="Exportar cifra">
      <div className="flex flex-wrap gap-2">
        <Button variant="primary" onClick={() => print(false)}><Printer size={16} /> Imprimir / Salvar como PDF</Button>
        <Button onClick={() => print(true)}><FileDown size={16} /> Baixar PDF (escuro)</Button>
      </div>
      <p className="mt-3 text-sm text-muted">A janela de impressão do navegador permite salvar como PDF. As opções de papel, orientação, acordes e numeração seguem as Configurações.</p>
    </Modal>
  </>
}
