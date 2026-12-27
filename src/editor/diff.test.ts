import { describe, expect, it } from 'vitest'
import { minimalDiff } from './diff'

describe('minimalDiff', () => {
  it('returns null for identical strings', () => {
    expect(minimalDiff('hello', 'hello')).toBeNull()
  })

  it('computes minimal range for checkbox toggle', () => {
    const prev = '- [ ] 할 일\n- [ ] 두 번째'
    const next = '- [x] 할 일\n- [ ] 두 번째'
    const d = minimalDiff(prev, next)
    expect(d).toEqual({ from: 3, to: 4, insert: 'x' })
  })

  it('handles insertion and deletion cleanly', () => {
    expect(minimalDiff('abc', 'abXYZc')).toEqual({ from: 2, to: 2, insert: 'XYZ' })
    expect(minimalDiff('abXYZc', 'abc')).toEqual({ from: 2, to: 5, insert: '' })
  })
})
