import { describe, expect, it } from 'vitest'
import { lineToScrollTop, scrollTopToLine, type LineAnchor } from './scroll-sync'

describe('scroll-sync interpolation', () => {
  const anchors: LineAnchor[] = [
    { line: 0, y: 0 },
    { line: 10, y: 200 },
    { line: 30, y: 800 },
  ]

  it('interpolates line to scrollTop smoothly', () => {
    expect(lineToScrollTop(anchors, 0)).toBe(0)
    expect(lineToScrollTop(anchors, 5)).toBe(100)
    expect(lineToScrollTop(anchors, 20)).toBe(500)
    expect(lineToScrollTop(anchors, 40)).toBe(800)
  })

  it('interpolates scrollTop back to line smoothly', () => {
    expect(scrollTopToLine(anchors, 0)).toBe(0)
    expect(scrollTopToLine(anchors, 100)).toBe(5)
    expect(scrollTopToLine(anchors, 500)).toBe(20)
    expect(scrollTopToLine(anchors, 999)).toBe(30)
  })
})
