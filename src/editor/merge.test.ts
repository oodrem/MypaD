import { describe, expect, it } from 'vitest'
import { mergeBlocks, sourceBlocks } from './merge'

describe('WYSIWYG block merge', () => {
  it('preserves untouched blocks and blank lines verbatim', () => {
    const original = '# 제목\n\n\n* 항목 1\n* 항목 2\n\n끝 문단'
    const src = sourceBlocks(original)
    const baseline = ['# 제목', '- 항목 1\n- 항목 2', '끝 문단']
    const current = ['# 제목', '- 항목 1\n- 항목 2', '수정된 끝 문단']
    const merged = mergeBlocks(src, baseline, current)
    expect(merged).toBe('# 제목\n\n\n* 항목 1\n* 항목 2\n\n수정된 끝 문단')
  })

  it('re-aligns edited tables with Korean fullwidth padding', () => {
    const original = '# 표\n\n| 이름 | 값 |\n| --- | --- |\n| A | 1 |'
    const src = sourceBlocks(original)
    const baseline = ['# 표', '| 이름 | 값 |\n| --- | --- |\n| A | 1 |']
    const current = ['# 표', '| 이름 | 값 |\n| --- | --- |\n| 가나다 | 100 |']
    const merged = mergeBlocks(src, baseline, current)
    expect(merged).toContain('| 가나다 | 100 |')
    expect(merged).toContain('| 이름   | 값  |')
  })
})
