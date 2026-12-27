import { describe, expect, it } from 'vitest'
import { renderMarkdown } from './render'

describe('renderMarkdown & CJK friendly emphasis', () => {
  it('renders bold with Korean text and parentheses without leaking **', () => {
    const src = [
      '- **상단 남색(Navy) 제본 헤더**: 활성 탭 연결',
      '- **기능(Feature)**을 지원합니다.',
      '- **"따옴표"**가 붙어도 굵게 표시됩니다.',
      '- **100%**의 만족도',
      '- 한글**(괄호 시작)**도 정상 강조',
    ].join('\n')

    const { html } = renderMarkdown(src, true)
    expect(html).toContain('<strong>상단 남색(Navy) 제본 헤더</strong>:')
    expect(html).toContain('<strong>기능(Feature)</strong>을')
    expect(html).toContain('<strong>&quot;따옴표&quot;</strong>가')
    expect(html).toContain('<strong>100%</strong>의')
    expect(html).toContain('한글<strong>(괄호 시작)</strong>도')
    expect(html).not.toContain('**')
  })

  it('preserves literal ** inside inline code and escaped asterisks', () => {
    const src = '코드 `**그대로(유지)**` 와 이스케이프 \\*\\*텍스트\\*\\*'
    const { html } = renderMarkdown(src, true)
    expect(html).toContain('<code>**그대로(유지)**</code>')
    expect(html).toContain('**텍스트**')
    expect(html).not.toContain('<strong>')
  })

  it('respects strict mode when cjkFriendly is disabled', () => {
    const { html } = renderMarkdown('**기능(Feature)**을', false)
    expect(html).toContain('**기능(Feature)**을')
  })

  it('extracts headings with unique slugs and source line numbers', () => {
    const src = '# 제목\n\n본문\n\n## 소제목\n\n## 소제목\n'
    const { headings } = renderMarkdown(src, true)
    expect(headings).toEqual([
      { id: '제목', level: 1, text: '제목', line: 0 },
      { id: '소제목', level: 2, text: '소제목', line: 4 },
      { id: '소제목-1', level: 2, text: '소제목', line: 6 },
    ])
  })

  it('renders task list items with bold text cleanly without duplicating raw markdown', () => {
    const src = '- [x] **상단 남색(Navy) 제본 헤더**: 활성 탭이 용지 색상과 이어집니다.'
    const { html } = renderMarkdown(src, true)
    expect(html).toContain('<strong>상단 남색(Navy) 제본 헤더</strong>:')
    expect(html).not.toContain('**')
    expect(html).not.toContain('<label')
  })

  it('renders GFM tables, task lists, and callouts', () => {
    const src = [
      '| 항목 | 값 |',
      '|---|---|',
      '| A | 1 |',
      '',
      '- [x] 완료',
      '- [ ] 진행 중',
      '',
      '> [!TIP] 팁',
      '> 유용한 내용',
    ].join('\n')

    const { html } = renderMarkdown(src, true)
    expect(html).toContain('<table data-line="0">')
    expect(html).toContain('type="checkbox"')
    expect(html).toContain('callout-tip')
  })

  it('toggles single-Enter line breaks cleanly via breaks option', () => {
    const src = '첫 번째 줄\n두 번째 줄'
    const standard = renderMarkdown(src, true, false)
    expect(standard.html).not.toContain('<br')

    const withBreaks = renderMarkdown(src, true, true)
    expect(withBreaks.html).toContain('<br')
  })
})
