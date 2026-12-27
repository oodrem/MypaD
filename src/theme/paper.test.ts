import { describe, expect, it } from 'vitest'
import { computeCustomPaperStyle } from './paper.svelte'

describe('computeCustomPaperStyle', () => {
  it('uses dark foreground on light paper colors', () => {
    const css = computeCustomPaperStyle('#FDF6D8')
    expect(css).toContain('--paper-bg: #FDF6D8')
    expect(css).toContain('--paper-fg: #1E2329')
  })

  it('uses light foreground on dark paper colors', () => {
    const css = computeCustomPaperStyle('#141A26')
    expect(css).toContain('--paper-bg: #141A26')
    expect(css).toContain('--paper-fg: #E8EEF5')
  })

  it('falls back to white on invalid hex', () => {
    const css = computeCustomPaperStyle('invalid')
    expect(css).toContain('--paper-bg: #FFFFFF')
  })
})
