import DOMPurify from 'dompurify'
import MarkdownIt, { type PluginSimple } from 'markdown-it'
import footnotePlugin from 'markdown-it-footnote'
import taskListsPlugin from 'markdown-it-task-lists'
import { cjkFriendlyEmphasisPlugin } from './cjkEmphasis'

export interface TocHeading {
  id: string
  level: number
  text: string
  line: number
}

export interface RenderedMarkdown {
  html: string
  headings: TocHeading[]
}

const CALLOUT_RE = /^\[!(NOTE|TIP|IMPORTANT|WARNING|CAUTION)\]\s*(.*)$/i

function slugify(text: string): string {
  return (
    text
      .trim()
      .toLowerCase()
      .replace(/[^\p{L}\p{N}\s-]/gu, '')
      .replace(/\s+/g, '-')
      .replace(/-+/g, '-')
      .replace(/^-|-$/g, '') || 'section'
  )
}

function createMarkdownInstance(cjkFriendly: boolean, breaks: boolean): MarkdownIt {
  const md = new MarkdownIt({
    html: true,
    linkify: true,
    typographer: false,
    breaks,
  })

  if (cjkFriendly) {
    md.use(cjkFriendlyEmphasisPlugin)
  }
  md.use(taskListsPlugin, { enabled: true, label: false })
  md.use(footnotePlugin as unknown as PluginSimple)

  // 블록 요소에 원문 시작 줄 번호(data-line) 주입 (스크롤 동기화 & 목차 연동)
  const injectSourceLine = (ruleName: string) => {
    const orig = md.renderer.rules[ruleName]
    md.renderer.rules[ruleName] = (tokens, idx, options, env, self) => {
      const token = tokens[idx]
      if (token.map && token.level === 0) {
        token.attrSet('data-line', String(token.map[0]))
      }
      return orig ? orig(tokens, idx, options, env, self) : self.renderToken(tokens, idx, options)
    }
  }

  for (const rule of [
    'paragraph_open',
    'heading_open',
    'blockquote_open',
    'bullet_list_open',
    'ordered_list_open',
    'table_open',
    'hr',
    'fence',
    'code_block',
  ]) {
    injectSourceLine(rule)
  }

  // 헤딩 ID 생성 및 목차 목록 수집
  const origHeadingOpen = md.renderer.rules.heading_open
  md.renderer.rules.heading_open = (tokens, idx, options, env, self) => {
    const token = tokens[idx]
    const inline = tokens[idx + 1]
    const text = inline?.children
      ? inline.children.map((c) => (c.type === 'text' || c.type === 'code_inline' ? c.content : '')).join('')
      : (inline?.content ?? '')
    const level = Number(token.tag.slice(1)) || 1
    const line = token.map ? token.map[0] : 0

    const state = env as { headings?: TocHeading[]; slugCounts?: Map<string, number> }
    state.headings ??= []
    state.slugCounts ??= new Map()

    const base = slugify(text)
    const count = state.slugCounts.get(base) ?? 0
    state.slugCounts.set(base, count + 1)
    const id = count === 0 ? base : `${base}-${count}`

    token.attrSet('id', id)
    state.headings.push({ id, level, text: text.trim(), line })

    return origHeadingOpen
      ? origHeadingOpen(tokens, idx, options, env, self)
      : self.renderToken(tokens, idx, options)
  }

  // GitHub 스타일 Callout (`> [!NOTE]` 등) 변환
  md.core.ruler.after('block', 'mypad_callout', (state) => {
    const tokens = state.tokens
    for (let i = 0; i < tokens.length - 3; i++) {
      if (
        tokens[i].type === 'blockquote_open' &&
        tokens[i + 1].type === 'paragraph_open' &&
        tokens[i + 2].type === 'inline'
      ) {
        const inline = tokens[i + 2]
        const firstLine = inline.content.split('\n')[0]?.trim() ?? ''
        const match = CALLOUT_RE.exec(firstLine)
        if (!match) continue

        const kind = match[1].toLowerCase()
        const customTitle = match[2].trim()
        tokens[i].attrJoin('class', `callout callout-${kind}`)
        tokens[i].attrSet('data-callout', kind)

        // 첫 줄 `[!KIND]` 마커를 제목 배지로 대체
        const restLines = inline.content.split('\n').slice(1).join('\n')
        const titleLabel = customTitle || kind.toUpperCase()
        inline.content = restLines

        const titleToken = new state.Token('html_block', '', 0)
        titleToken.content = `<div class="callout-title">${md.utils.escapeHtml(titleLabel)}</div>\n`
        tokens.splice(i + 1, 0, titleToken)
      }
    }
  })

  return md
}

const mdFriendly = createMarkdownInstance(true, false)
const mdStrict = createMarkdownInstance(false, false)
const mdFriendlyBreaks = createMarkdownInstance(true, true)
const mdStrictBreaks = createMarkdownInstance(false, true)
const ALL_MD_INSTANCES = [mdFriendly, mdStrict, mdFriendlyBreaks, mdStrictBreaks]

const MATH_HINT_RE = /\$\$[\s\S]+?\$\$|(^|[^\\$])\$[^\s$][^$\n]*?\$|```math\b/m

let mathLoaded = false
let mathLoading: Promise<void> | null = null
const mathListeners = new Set<() => void>()

export function onMathLoaded(cb: () => void): () => void {
  mathListeners.add(cb)
  return () => mathListeners.delete(cb)
}

export function ensureMathLoaded(source: string): void {
  if (mathLoaded || mathLoading || !MATH_HINT_RE.test(source)) return
  mathLoading = import('./math')
    .then(({ installKatex }) => {
      for (const instance of ALL_MD_INSTANCES) installKatex(instance)
      mathLoaded = true
      for (const cb of mathListeners) cb()
    })
    .catch((err) => {
      console.warn('KaTeX 지연 로드 실패:', err)
    })
    .finally(() => {
      mathLoading = null
    })
}

/**
 * 마크다운 문자열을 살균된 HTML과 목차 헤딩 목록으로 변환한다.
 */
export function renderMarkdown(
  source: string,
  cjkFriendly = true,
  breaks = false,
): RenderedMarkdown {
  ensureMathLoaded(source)
  const md = cjkFriendly
    ? breaks
      ? mdFriendlyBreaks
      : mdFriendly
    : breaks
      ? mdStrictBreaks
      : mdStrict
  const env: { headings: TocHeading[]; slugCounts: Map<string, number> } = {
    headings: [],
    slugCounts: new Map(),
  }

  const rawHtml = md.render(source, env)
  const cleanHtml =
    typeof window !== 'undefined'
      ? DOMPurify.sanitize(rawHtml, {
          ADD_ATTR: ['data-line', 'data-callout', 'target', 'checked', 'disabled', 'aria-hidden'],
        })
      : rawHtml

  return {
    html: cleanHtml,
    headings: env.headings,
  }
}
