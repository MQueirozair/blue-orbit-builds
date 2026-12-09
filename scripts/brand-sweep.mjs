import { execFileSync } from 'node:child_process'
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = process.cwd()
const SWEEP = resolve(ROOT, '../../../.agents/skills/replica-brand/sweep.py')
const CONFIG = resolve(ROOT, 'replica/mrq-cifras-local/brand.json')

/**
 * Roda o sweep invertido somente sobre os arquivos versionados. O ledger de
 * planejamento (.superpowers) e os arquivos locais ignorados não são publicáveis,
 * então não devem bloquear a checagem da marca que realmente vai para o bundle.
 */
export function runBrandSweep() {
  const staged = mkdtempSync(join(tmpdir(), 'mrq-sweep-'))
  try {
    const files = execFileSync('git', ['ls-files', '-z'], { cwd: ROOT, encoding: 'utf8' })
      .split('\0')
      .filter(Boolean)
    for (const file of files) {
      // Arquivos removidos ainda aparecem em `git ls-files` até o commit; não têm o que copiar.
      if (!existsSync(join(ROOT, file))) continue
      const target = join(staged, file)
      mkdirSync(dirname(target), { recursive: true })
      copyFileSync(join(ROOT, file), target)
    }
    const output = execFileSync('python', [SWEEP, staged, '--config', CONFIG], {
      cwd: ROOT,
      encoding: 'utf8',
      env: { ...process.env, PYTHONIOENCODING: 'utf-8' },
    })
    return { ok: true, output }
  } catch (error) {
    const output = `${error.stdout || ''}${error.stderr || ''}`
    return { ok: false, output }
  } finally {
    rmSync(staged, { recursive: true, force: true })
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const result = runBrandSweep()
  process.stdout.write(result.output)
  process.exitCode = result.ok ? 0 : 1
}
