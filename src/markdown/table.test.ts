import { describe, expect, it } from 'vitest'
import { createTable, formatTable, parseTable, setAlign, strWidth, tsvToTable } from './table'

describe('markdown table utilities', () => {
  it('computes Korean wide character display width accurately', () => {
    expect(strWidth('abc')).toBe(3)
    expect(strWidth('한글')).toBe(4)
    expect(strWidth('MypaD 표')).toBe(8)
  })

  it('formats Korean and ASCII columns to equal display width', () => {
    const tbl = setAlign(
      {
        rows: [
          ['이름', '설명'],
          ['A', '가나다'],
        ],
        aligns: ['none', 'none'],
      },
      1,
      'center',
    )
    const lines = formatTable(tbl)
    expect(lines).toEqual([
      '| 이름 |  설명  |',
      '| ---- | :----: |',
      '| A    | 가나다 |',
    ])
    expect(parseTable(lines).aligns).toEqual(['none', 'center'])
  })

  it('converts Excel TSV clipboard text to a Markdown table', () => {
    const tsv = '항목\t가격\n사과\t1000\n배\t2000'
    const tbl = tsvToTable(tsv)
    expect(tbl).not.toBeNull()
    expect(tbl!.rows).toEqual([
      ['항목', '가격'],
      ['사과', '1000'],
      ['배', '2000'],
    ])
  })

  it('creates an empty table with custom headers', () => {
    const tbl = createTable(2, 3, (i) => `열${i + 1}`)
    expect(tbl.rows.length).toBe(2)
    expect(tbl.rows[0]).toEqual(['열1', '열2', '열3'])
  })
})
