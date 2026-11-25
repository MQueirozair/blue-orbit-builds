import { describe, expect, it } from 'vitest'
import { runBrandSweep } from '../../scripts/brand-sweep.mjs'

describe('sweep final de marca', () => {
  it('não encontra resíduos da identidade antiga nos arquivos publicáveis', () => {
    const result = runBrandSweep()
    expect(result.output).toContain('Clean')
    expect(result.ok).toBe(true)
  })
})
