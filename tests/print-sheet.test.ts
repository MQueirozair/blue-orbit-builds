import { describe, expect, test } from 'vitest'
import { filterSheetForPrint, printDocumentHtml } from '../src/lib/printSheet'

const sheet = '[Verso]\n  C   G\n  Canta comigo\n; observação'

describe('impressão da cifra respeita as configurações', () => {
  test('usa o papel e a orientação escolhidos', () => {
    const html = printDocumentHtml({ title: 'Teste', content: sheet }, { paperSize: 'A5', orientation: 'landscape' })
    expect(html).toContain('size: A5 landscape;')
  })

  test('numera as páginas quando pedido', () => {
    const withNumbers = printDocumentHtml({ title: 'Teste', content: sheet }, { pageNumbers: true })
    expect(withNumbers).toContain('counter(page)')
    const without = printDocumentHtml({ title: 'Teste', content: sheet }, { pageNumbers: false })
    expect(without).not.toContain('counter(page)')
  })

  test('esconde acordes e mantém a letra quando desligados', () => {
    const noChords = printDocumentHtml({ title: 'Teste', content: sheet }, { chords: false })
    expect(noChords).toContain('Canta comigo')
    expect(noChords).not.toContain('  C   G')
  })

  test('remove linhas de acorde e cabeçalhos na filtragem', () => {
    expect(filterSheetForPrint(sheet, { chords: false })).toBe('[Verso]\n  Canta comigo\n; observação')
    expect(filterSheetForPrint(sheet, { sections: false })).toBe('  C   G\n  Canta comigo\n; observação')
    expect(filterSheetForPrint(sheet, { chords: true, sections: true })).toBe(sheet)
  })
})
