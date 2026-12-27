// GFM 표 모델: 해석 · 한글 전각 폭 자동 정렬 · 행/열 조작 · TSV/HTML 표 변환

export type Align = 'none' | 'left' | 'center' | 'right'

export interface TableModel {
  /** rows[0] = 머리글 행 */
  rows: string[][]
  aligns: Align[]
}

// 한글·한자·전각 문자 폭 = 2칸 (고정폭 에디터 열 정렬용)
const WIDE =
  /[\u1100-\u115F\u2E80-\u303E\u3041-\u33FF\u3400-\u4DBF\u4E00-\u9FFF\uA000-\uA4CF\uAC00-\uD7A3\uF900-\uFAFF\uFE30-\uFE4F\uFF00-\uFF60\uFFE0-\uFFE6]|[\u{1F300}-\u{1FAFF}\u{20000}-\u{3FFFD}]/u
const ZERO = /[\p{M}\u200B-\u200F\uFE0F]/u

export function strWidth(s: string): number {
  let w = 0
  for (const ch of s) {
    w += ZERO.test(ch) ? 0 : WIDE.test(ch) ? 2 : 1
  }
  return w
}

const SEPARATOR = /^\s*\|?\s*:?-+:?\s*(\|\s*:?-+:?\s*)*\|?\s*$/

export function isSeparator(line: string): boolean {
  return line.includes('-') && SEPARATOR.test(line)
}

export function splitRow(line: string): string[] {
  let s = line.trim()
  if (s.startsWith('|')) s = s.slice(1)
  if (s.endsWith('|') && !s.endsWith('\\|')) s = s.slice(0, -1)
  const cells: string[] = []
  let cur = ''
  for (let i = 0; i < s.length; i++) {
    if (s[i] === '\\' && s[i + 1] === '|') {
      cur += '\\|'
      i++
    } else if (s[i] === '|') {
      cells.push(cur.trim())
      cur = ''
    } else {
      cur += s[i]
    }
  }
  cells.push(cur.trim())
  return cells
}

function parseAlign(cell: string): Align {
  const l = cell.startsWith(':')
  const r = cell.endsWith(':')
  return l && r ? 'center' : l ? 'left' : r ? 'right' : 'none'
}

function normalize(t: TableModel, cols: number): TableModel {
  return {
    rows: t.rows.map((r) => Array.from({ length: cols }, (_, i) => r[i] ?? '')),
    aligns: Array.from({ length: cols }, (_, i) => t.aligns[i] ?? 'none'),
  }
}

export function parseTable(lines: string[]): TableModel {
  const aligns = splitRow(lines[1]).map(parseAlign)
  const rows = [lines[0], ...lines.slice(2)].map(splitRow)
  const cols = Math.max(aligns.length, ...rows.map((r) => r.length))
  return normalize({ rows, aligns }, cols)
}

export const colCount = (t: TableModel) => t.aligns.length

function pad(text: string, width: number, align: Align): string {
  const gap = width - strWidth(text)
  if (gap <= 0) return text
  if (align === 'right') return ' '.repeat(gap) + text
  if (align === 'center') return ' '.repeat(gap >> 1) + text + ' '.repeat(gap - (gap >> 1))
  return text + ' '.repeat(gap)
}

function separatorCell(width: number, align: Align): string {
  switch (align) {
    case 'left':
      return ':' + '-'.repeat(width - 1)
    case 'right':
      return '-'.repeat(width - 1) + ':'
    case 'center':
      return ':' + '-'.repeat(width - 2) + ':'
    default:
      return '-'.repeat(width)
  }
}

export function formatTable(t: TableModel): string[] {
  const widths = t.aligns.map((_, c) => Math.max(3, ...t.rows.map((r) => strWidth(r[c]))))
  const line = (cells: string[]) => `| ${cells.join(' | ')} |`
  const row = (r: string[]) => line(r.map((cell, c) => pad(cell, widths[c], t.aligns[c])))
  return [
    row(t.rows[0]),
    line(t.aligns.map((a, c) => separatorCell(widths[c], a))),
    ...t.rows.slice(1).map(row),
  ]
}

export function cellAt(line: string, ch: number): number {
  const lead = line.trimStart().startsWith('|') ? 1 : 0
  let pipes = 0
  for (let i = 0; i < ch && i < line.length; i++) {
    if (line[i] === '\\') i++
    else if (line[i] === '|') pipes++
  }
  return Math.max(0, pipes - lead)
}

export function cellRange(line: string, col: number): [number, number] {
  const bounds: number[] = []
  for (let i = 0; i < line.length; i++) {
    if (line[i] === '\\') i++
    else if (line[i] === '|') bounds.push(i)
  }
  const start = (bounds[col] ?? line.length) + 1
  const end = bounds[col + 1] ?? line.length
  const cell = line.slice(start, end)
  const lead = cell.length - cell.trimStart().length
  const text = cell.trim()
  const s = start + (text ? lead : Math.min(1, cell.length))
  return [s, s + text.length]
}

export function createTable(rows: number, cols: number, header: (i: number) => string): TableModel {
  return {
    rows: [
      Array.from({ length: cols }, (_, i) => header(i)),
      ...Array.from({ length: Math.max(0, rows - 1) }, () => Array<string>(cols).fill('')),
    ],
    aligns: Array<Align>(cols).fill('none'),
  }
}

const clone = (t: TableModel): TableModel => ({
  rows: t.rows.map((r) => [...r]),
  aligns: [...t.aligns],
})

export function insertRow(t: TableModel, at: number): TableModel {
  const n = clone(t)
  n.rows.splice(Math.max(1, Math.min(at, n.rows.length)), 0, Array<string>(colCount(t)).fill(''))
  return n
}

export function deleteRow(t: TableModel, at: number): TableModel {
  if (at < 1 || at >= t.rows.length) return t
  const n = clone(t)
  n.rows.splice(at, 1)
  return n
}

export function insertCol(t: TableModel, at: number): TableModel {
  const n = clone(t)
  const i = Math.max(0, Math.min(at, colCount(t)))
  n.rows.forEach((r) => r.splice(i, 0, ''))
  n.aligns.splice(i, 0, 'none')
  return n
}

export function deleteCol(t: TableModel, at: number): TableModel {
  if (colCount(t) <= 1) return t
  const n = clone(t)
  n.rows.forEach((r) => r.splice(at, 1))
  n.aligns.splice(at, 1)
  return n
}

export function setAlign(t: TableModel, col: number, align: Align): TableModel {
  const n = clone(t)
  n.aligns[col] = align
  return n
}

export function parseDelimited(text: string, delim: string): string[][] {
  const rows: string[][] = []
  let row: string[] = []
  let cell = ''
  let quoted = false
  const src = text.replace(/\r\n?/g, '\n').replace(/\n$/, '')
  for (let i = 0; i < src.length; i++) {
    const ch = src[i]
    if (quoted) {
      if (ch === '"' && src[i + 1] === '"') {
        cell += '"'
        i++
      } else if (ch === '"') {
        quoted = false
      } else {
        cell += ch
      }
    } else if (ch === '"' && cell === '') {
      quoted = true
    } else if (ch === delim) {
      row.push(cell)
      cell = ''
    } else if (ch === '\n') {
      row.push(cell)
      rows.push(row)
      row = []
      cell = ''
    } else {
      cell += ch
    }
  }
  row.push(cell)
  rows.push(row)
  return rows
}

const cellText = (s: string) => s.trim().replace(/\|/g, '\\|').replace(/\n/g, '<br>')

export function rowsToTable(rows: string[][]): TableModel | null {
  const cols = Math.max(0, ...rows.map((r) => r.length))
  if (!rows.length || cols < 1) return null
  return normalize({ rows: rows.map((r) => r.map(cellText)), aligns: [] }, cols)
}

/** Excel / Google Sheets 복사(TSV) → 마크다운 표 변환 */
export function tsvToTable(text: string): TableModel | null {
  if (!text.includes('\t')) return null
  const rows = parseDelimited(text, '\t')
  if (rows.length < 2 || rows[0].length < 2 || rows.some((r) => r.length !== rows[0].length)) {
    return null
  }
  return rowsToTable(rows)
}

/** 웹 페이지 HTML <table> 복사 → 마크다운 표 변환 */
export function htmlToTable(html: string): TableModel | null {
  if (typeof DOMParser === 'undefined' || !/<table[\s>]/i.test(html)) return null
  const doc = new DOMParser().parseFromString(html, 'text/html')
  const tableEl = doc.querySelector('table')
  if (!tableEl) return null
  const trs = Array.from(tableEl.querySelectorAll('tr'))
  const rows = trs
    .map((tr) => Array.from(tr.querySelectorAll('th, td')).map((td) => td.textContent ?? ''))
    .filter((r) => r.length > 0)
  if (rows.length < 2) return null
  return rowsToTable(rows)
}
