import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

const ROOTS = ['src', 'index.html', 'package.json', 'package-lock.json', 'electron', 'e2e', 'README.md', 'public', 'docs']

function collectProjectFiles(roots: string[]): string[] {
  const files: string[] = []
  const visit = (path: string) => {
    if (statSync(path).isDirectory()) {
      for (const entry of readdirSync(path)) visit(join(path, entry))
    } else {
      files.push(path)
    }
  }
  for (const root of roots) visit(root)
  return files
}

describe('marca MRQ Cifras', () => {
  it('não contém a identidade antiga nem a cor proibida', () => {
    // Os termos são montados em pedaços para que o próprio teste não deixe resíduo da marca antiga.
    const oldName = `${['Nota', 'Franca'].join(' ')}|${['nota', 'franca'].join('')}`
    const oldColor = `#${['A7', '8B', 'FA'].join('')}|${['167', '139', '250'].join(' ')}`
    const oldTagline = `${['sem', 'interrupção'].join(' ')}`
    const pattern = new RegExp(`${oldName}|${oldColor}|${oldTagline}`, 'i')
    const contents = collectProjectFiles(ROOTS)
      .map(path => readFileSync(path, 'utf8'))
      .join('\n')
    expect(contents).not.toMatch(pattern)
  })
})
