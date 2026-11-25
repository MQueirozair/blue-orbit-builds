import { describe, expect, it } from 'vitest'
import { buildAuthorizeUrl, DRIVE_SCOPE } from '../../src/lib/sync/oauth'

describe('Drive OAuth', () => {
  it('constrói URL com drive.file e PKCE', () => {
    const url = buildAuthorizeUrl('client-123', 'challenge', 'http://localhost/cb')
    expect(url).toContain('scope=https%3A%2F%2Fwww.googleapis.com%2Fauth%2Fdrive.file')
    expect(url).toContain('code_challenge=challenge')
    expect(url).toContain('client_id=client-123')
    expect(DRIVE_SCOPE).toBe('https://www.googleapis.com/auth/drive.file')
  })

  it('usa code_challenge_method S256', () => {
    const url = buildAuthorizeUrl('client-123', 'challenge', 'http://localhost/cb')
    expect(url).toContain('code_challenge_method=S256')
    expect(url).toContain('redirect_uri=http%3A%2F%2Flocalhost%2Fcb')
  })
})
