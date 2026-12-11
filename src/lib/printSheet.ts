// Monta o documento de impressão da cifra respeitando as preferências salvas.
import { parseSheet } from './chords'
import { sheetHtml } from './sheetRender'

export type PrintSettings = {
  chords?: boolean
  sections?: boolean
  pageNumbers?: boolean
  paperSize?: string
  orientation?: 'portrait' | 'landscape'
}

export type PrintDocumentInput = {
  title: string
  artist?: string
  keyLabel?: string
  content: string
  dark?: boolean
}

export function filterSheetForPrint(content: string, settings: PrintSettings = {}): string {
  const { chords = true, sections = true } = settings
  if (chords && sections) return content
  return parseSheet(content)
    .filter((line) => (chords || line.kind !== 'chord') && (sections || line.kind !== 'section'))
    .map((line) => line.text)
    .join('\n')
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (char) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[char] ?? char))
}

export function printDocumentHtml(input: PrintDocumentInput, settings: PrintSettings = {}): string {
  const { title, artist = '', keyLabel = '', content, dark = false } = input
  const { pageNumbers = false, paperSize = 'A4', orientation = 'portrait' } = settings
  const background = dark ? '#0b0c10' : '#ffffff'
  const foreground = dark ? '#e8e8ea' : '#18181b'
  const border = dark ? '#3f3f46' : '#d4d4d8'
  const pageNumberRule = pageNumbers
    ? ` @bottom-center { content: counter(page) " / " counter(pages); font-size: 10pt; color: ${dark ? '#a1a1aa' : '#52525b'}; }`
    : ''
  const sheet = sheetHtml(filterSheetForPrint(content, settings))
  return `<!doctype html><html><head><meta charset="utf-8"><title>${escapeHtml(title)}</title><style>
    @page { size: ${paperSize} ${orientation}; margin: 14mm;${pageNumberRule} }
    body { background:${background}; color:${foreground}; font-family:ui-monospace,SFMono-Regular,Consolas,monospace; padding:24px; }
    .meta { margin-bottom:20px; border-bottom:1px solid ${border}; padding-bottom:12px; }
    h1 { font-size:24px; margin:0 0 4px; } .sub { font-size:13px; opacity:.75; }
    .line { white-space:pre-wrap; font-size:15px; line-height:1.7; }
  </style></head><body><div class="meta"><h1>${escapeHtml(title)}</h1><div class="sub">${escapeHtml(artist)}${artist && keyLabel ? ' · ' : ''}${escapeHtml(keyLabel)}</div></div>${sheet}</body></html>`
}

/** Abre a janela de impressão do navegador, que também permite salvar em PDF. */
export function openPrintWindow(input: PrintDocumentInput, settings: PrintSettings = {}): boolean {
  const popup = window.open('', '_blank')
  if (!popup) return false
  popup.document.open()
  popup.document.write(printDocumentHtml(input, settings))
  popup.document.close()
  popup.focus()
  popup.print()
  return true
}
