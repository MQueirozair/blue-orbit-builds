import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

const ROOTS = ['src', 'index.html', 'package.json', 'package-lock.json', 'electron', 'e2e', 'README.md']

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
  it('não contém Nota Franca nem a cor antiga', () => {
    const contents = collectProjectFiles(ROOTS)
      .map(path => readFileSync(path, 'utf8'))
      .join('\n')
    expect(contents).not.toMatch(/nota ?franca|notafranca|#A78BFA|167 139 250/i)
  })
})
