import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { PLATFORMS, RecommendedPlatformActions } from '../src/screens/Download'

describe('RecommendedPlatformActions', () => {
  it('shows installation instructions when the recommended platform has no published file', () => {
    const platform = PLATFORMS.find((item) => item.id === 'iphone')
    if (!platform) throw new Error('iPhone platform is missing')

    const markup = renderToStaticMarkup(
      createElement(RecommendedPlatformActions, { platform }),
    )

    expect(markup).toContain('Ver como instalar')
    expect(markup).toContain(platform.steps[0])
    expect(markup).toContain(platform.requirement)
  })
})
