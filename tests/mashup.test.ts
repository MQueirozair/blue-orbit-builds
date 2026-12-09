import { describe, expect, test } from 'vitest'
import {
  buildOutput, duplicatePiece, intervalBetween, makePiece, makeSlot, outputRangeForPiece,
  pieceTranspose, previewLines, splitPieces, stepPiece, syncTitle, transposeText,
} from '../src/lib/mashup'
import type { Song } from '../src/lib/types'

function song(id: string, title: string, key: string, content: string): Song {
  return {
    id, title, artist: 'Artista', key, genre: '', type: 'normal', status: 'ready',
    timeSignature: '4/4', bpm: 120, content, playCount: 0, createdAt: '', updatedAt: '',
  }
}

describe('Mesa de Retalhos', () => {
  const content = '[Intro]\n  G     D\n\n[Verso]\n  Em    C\n  Letra um\n  Letra dois\n\n[Refrão]\n  C     G\n  Segue a luz'

  test('separa trechos pelas seções da cifra', () => {
    const parts = splitPieces(content)
    expect(parts.map((p) => p.name)).toEqual(['Intro', 'Verso', 'Refrão'])
    expect(parts[1].text).toContain('Letra um')
    expect(parts[1].text).not.toContain('[Refrão]')
  })

  test('cifra sem seções é dividida em blocos', () => {
    const parts = splitPieces(Array.from({ length: 12 }, (_, i) => `linha ${i}`).join('\n'))
    expect(parts.map((p) => p.name)).toEqual(['Bloco 1', 'Bloco 2'])
  })

  test('transpõe só os acordes, preservando a letra', () => {
    expect(transposeText('  G     D\n  Letra um', 2, 'A')).toBe('  A     E\n  Letra um')
    expect(intervalBetween('B', 'G')).toBe(-4)
    expect(intervalBetween('G', 'B')).toBe(4)
  })

  test('cada peça entra automaticamente no tom final', () => {
    const slot = makeSlot(song('s1', 'Eu Me Rendo', 'B', content))
    const piece = makePiece(slot, splitPieces(content)[0])
    expect(pieceTranspose(piece, 'G')).toEqual({ semitones: -4, text: '  D#    A#' })
  })

  test('a costura junta os trechos já transpostos', () => {
    const slot = makeSlot(song('s1', 'Eu Me Rendo', 'B', content))
    const pieces = splitPieces(content).slice(0, 2).map((p) => makePiece(slot, p))
    const out = buildOutput(pieces, 'G')
    expect(out.count).toBe(2)
    expect(out.key).toBe('G')
    expect(out.content).toContain('[Intro]')
    expect(out.content).toContain('[Verso]')
    expect(out.content).not.toContain('Eu Me Rendo')
    expect(buildOutput(pieces, 'G', true).content).toContain('[Intro · Eu Me Rendo]')
  })

  test('foco em uma peça mostra só o trecho selecionado, já transposto', () => {
    const slot = makeSlot(song('s1', 'Eu Me Rendo', 'B', content))
    const pieces = splitPieces(content).map((p) => makePiece(slot, p))
    const focused = buildOutput([pieces[1]], 'G')
    expect(focused.count).toBe(1)
    expect(focused.content).toContain('[Verso]')
    expect(focused.content).toContain('Letra um')
    expect(focused.content).not.toContain('[Intro]')
    expect(focused.content).not.toContain('[Refrão]')
    expect(focused.content).toContain('Cm') // Em → Cm (B → G = -4)
    expect(focused.content).toContain('G#') // C → G# (notação com sustenidos no tom G)
  })

  test('título automático usa os nomes únicos dos slots', () => {
    const slots = [
      makeSlot(song('1', 'Eu Me Rendo', 'B', content)),
      makeSlot(song('2', '500 Graus', 'G', content)),
      makeSlot(song('3', 'Eu Me Rendo', 'C', content)),
    ]
    expect(syncTitle(slots, '+', false, 'Costura')).toBe('Eu Me Rendo + 500 Graus')
    expect(syncTitle(slots, '/', false, 'Costura')).toBe('Eu Me Rendo / 500 Graus')
    expect(syncTitle(slots, '+', true, 'Medley')).toBe('Medley + Eu Me Rendo + 500 Graus')
  })

  test('duplicar cria cópia independente e recortar preserva a letra', () => {
    const slot = makeSlot(song('s1', 'Eu Me Rendo', 'G', content))
    const piece = makePiece(slot, splitPieces(content)[1])
    const copy = duplicatePiece(piece)
    expect(copy.id).not.toBe(piece.id)
    expect(copy.text).toBe(piece.text)
    const shorter = { ...piece, to: piece.from + 1, text: '  Em    C\n  Letra um' }
    const grown = stepPiece(shorter, [slot], 'to', 1)
    expect(grown.to).toBe(shorter.to + 1)
    expect(grown.text).toContain('Letra dois')
    const shrunk = stepPiece(grown, [slot], 'to', -1)
    expect(shrunk.text).toBe(shorter.text)
  })

  test('prévia mostra linhas de letra quando existem', () => {
    expect(previewLines('  C     G\n  Letra um\n  Letra dois')).toEqual(['Letra um', 'Letra dois'])
  })

  test('o trecho selecionado é destacado dentro do resultado completo', () => {
    const slot = makeSlot(song('s1', 'Eu Me Rendo', 'B', content))
    const pieces = splitPieces(content).map((p) => makePiece(slot, p))
    const range = outputRangeForPiece(pieces, 'G', pieces[1].id)
    expect(range).not.toBeNull()
    const lines = buildOutput(pieces, 'G').content.split('\n')
    const highlighted = lines.slice(range![0], range![1] + 1).join('\n')
    expect(highlighted).toContain('[Verso]')
    expect(highlighted).toContain('Letra um')
    expect(highlighted).not.toContain('[Intro]')
    expect(highlighted).not.toContain('[Refrão]')
    expect(outputRangeForPiece(pieces, 'G', 'inexistente')).toBeNull()
    const hidden = pieces.map((p, i) => i === 1 ? { ...p, includeInOutput: false } : p)
    expect(outputRangeForPiece(hidden, 'G', hidden[1].id)).toBeNull()
  })
})
