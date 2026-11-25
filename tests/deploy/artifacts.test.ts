import { existsSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

describe('artefatos de deploy', () => {
  it('não publica data/master.local.json', () => {
    expect(existsSync('dist/data/master.local.json')).toBe(false)
    expect(existsSync('dist/data/backup-raw.local.json')).toBe(false)
    expect(existsSync('dist/.env')).toBe(false)
  })

  it('configura Pages e bloqueia indexação de data/*', () => {
    expect(existsSync('wrangler.toml')).toBe(true)
    const config = readFileSync('wrangler.toml', 'utf8')
    expect(config).toMatch(/pages_build_output_dir\s*=\s*"dist"/)
    const headers = readFileSync('public/_headers', 'utf8')
    expect(headers).toMatch(/data\/\*/)
    expect(headers).toMatch(/X-Robots-Tag:\s*noindex/)
  })

  it('documenta que publicar exige go explícito', () => {
    const deploy = readFileSync('docs/deploy.md', 'utf8')
    expect(deploy).toMatch(/go explícito/i)
    expect(deploy).toMatch(/VITE_GOOGLE_CLIENT_ID/)
  })
})
