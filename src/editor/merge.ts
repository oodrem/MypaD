// 미리보기 직접 편집(WYSIWYG) 결과를 최상위 블록 단위로 원문에 병합한다.
// 바뀐 블록만 직렬화 결과로 교체하고, 건드리지 않은 블록과 빈 줄은 원문 그대로 보존한다.
import MarkdownIt from 'markdown-it'
import { formatTable, isSeparator, parseTable } from '../markdown/table'

export interface SourceBlocks {
  lines: string[]
  ranges: [number, number][]
}

const parser = new MarkdownIt({ html: true })
const DEFINITION = /^ {0,3}\[[^\]]+\]:/

export function sourceBlocks(md: string): SourceBlocks {
  const lines = md.split('\n')
  const ranges: [number, number][] = []
  const covered = new Uint8Array(lines.length)
  for (const token of parser.parse(md, {})) {
    if (token.level !== 0 || !token.map || token.nesting === -1) continue
    let [s, e] = token.map
    while (e > s && !lines[e - 1].trim()) e--
    ranges.push([s, e])
    covered.fill(1, s, e)
  }
  for (let i = 0; i < lines.length; i++) {
    if (covered[i] || !lines[i].trim()) continue
    let e = i + 1
    while (e < lines.length && !covered[e] && lines[e].trim() && !DEFINITION.test(lines[e])) e++
    ranges.push([i, e])
    i = e - 1
  }
  ranges.sort((a, b) => a[0] - b[0])
  return { lines, ranges }
}

function lcsPairs(a: string[], b: string[]): [number, number][] {
  const n = a.length
  const m = b.length
  const dp = Array.from({ length: n + 1 }, () => new Uint32Array(m + 1))
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      dp[i][j] = a[i] === b[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1])
    }
  }
  const pairs: [number, number][] = []
  let i = 0
  let j = 0
  while (i < n && j < m) {
    if (a[i] === b[j]) {
      pairs.push([i++, j++])
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      i++
    } else {
      j++
    }
  }
  return pairs
}

export function tidyBlock(block: string): string {
  const lines = block.split('\n')
  if (lines.length >= 2 && lines[0].includes('|') && isSeparator(lines[1])) {
    return formatTable(parseTable(lines)).join('\n')
  }
  return block
}

export function mergeBlocks(src: SourceBlocks, baseline: string[], current: string[]): string | null {
  if (src.ranges.length !== baseline.length) return null
  const { lines, ranges } = src
  const matchOf = new Map<number, number>()
  for (const [i, j] of lcsPairs(baseline, current)) matchOf.set(j, i)

  const out: string[] = ranges.length ? lines.slice(0, ranges[0][0]) : []
  let prev = -1
  current.forEach((block, j) => {
    const i = matchOf.get(j)
    if (j > 0) {
      if (i !== undefined && prev >= 0 && i === prev + 1) {
        out.push(...lines.slice(ranges[prev][1], ranges[i][0]))
      } else {
        out.push('')
      }
    }
    if (i !== undefined) out.push(...lines.slice(ranges[i][0], ranges[i][1]))
    else out.push(...tidyBlock(block.replace(/\n+$/, '')).split('\n'))
    prev = i ?? -1
  })
  const last = ranges.at(-1)
  out.push(...(last ? lines.slice(last[1]) : lines))
  return out.join('\n')
}
