import { FileDown, Printer } from 'lucide-react'
import { useState } from 'react'
import { sheetHtml } from '../lib/sheetRender'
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

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char] ?? char))
}

function printDocument(content: string, title: string, artist: string, keyLabel: string, dark: boolean) {
  const popup = window.open('', '_blank')
  if (!popup) return
  const background = dark ? '#0b0c10' : '#ffffff'
  const foreground = dark ? '#e8e8ea' : '#18181b'
  popup.document.open()
  popup.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>${escapeHtml(title)}</title><style>
    @page { size: A4; margin: 18mm; }
    body { background:${background}; color:${foreground}; font-family:ui-monospace,SFMono-Regular,Consolas,monospace; padding:24px; }
    .meta { margin-bottom:20px; border-bottom:1px solid ${dark ? '#3f3f46' : '#d4d4d8'}; padding-bottom:12px; }
    h1 { font-size:24px; margin:0 0 4px; } .sub { font-size:13px; opacity:.75; }
    .line { white-space:pre-wrap; font-size:15px; line-height:1.7; }
  </style></head><body><div class="meta"><h1>${escapeHtml(title)}</h1><div class="sub">${escapeHtml(artist)}${artist && keyLabel ? ' · ' : ''}${escapeHtml(keyLabel)}</div></div>${sheetHtml(content)}</body></html>`)
  popup.document.close()
  popup.focus()
  popup.print()
}

export default function SongPrintExport({ title, artist = '', keyLabel = '', content, open, trigger = true, onClose }: SongPrintExportProps) {
  const [internalOpen, setInternalOpen] = useState(false)
  const visible = open ?? internalOpen
  const close = () => { setInternalOpen(false); onClose?.() }

  return <>
    {trigger && <Button size="sm" variant="ghost" aria-label="Exportar cifra" onClick={() => setInternalOpen(true)}><Printer size={15} /> Exportar</Button>}
    <Modal open={visible} onClose={close} title="Exportar cifra">
      <div className="flex flex-wrap gap-2">
        <Button variant="primary" onClick={() => { printDocument(content, title, artist, keyLabel, false); close() }}><Printer size={16} /> Imprimir / Salvar como PDF</Button>
        <Button onClick={() => { printDocument(content, title, artist, keyLabel, true); close() }}><FileDown size={16} /> Baixar PDF (escuro)</Button>
      </div>
      <p className="mt-3 text-sm text-muted">A janela de impressão do navegador permite salvar como PDF.</p>
    </Modal>
  </>
}
