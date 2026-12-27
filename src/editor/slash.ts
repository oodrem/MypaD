import { snippet, type Completion, type CompletionContext, type CompletionResult } from '@codemirror/autocomplete'
import type { EditorView } from '@codemirror/view'
import { i18n } from '../i18n/index.svelte'

interface SlashItem {
  names: string[]
  ko: string
  en: string
  template: string
  block?: boolean
}

const SLASH_ITEMS: SlashItem[] = [
  { names: ['h1', '제목1'], ko: '제목 1', en: 'Heading 1', template: '# ${}' },
  { names: ['h2', '제목2'], ko: '제목 2', en: 'Heading 2', template: '## ${}' },
  { names: ['h3', '제목3'], ko: '제목 3', en: 'Heading 3', template: '### ${}' },
  {
    names: ['table', '표'],
    ko: '표 (3열)',
    en: 'Table (3 columns)',
    template: '| ${제목1} | ${제목2} | ${제목3} |\n| --- | --- | --- |\n| ${} |  |  |',
    block: true,
  },
  { names: ['code', '코드'], ko: '코드 블록', en: 'Code block', template: '```${lang}\n${}\n```', block: true },
  {
    names: ['callout', '알림'],
    ko: '콜아웃 (NOTE)',
    en: 'Callout (NOTE)',
    template: '> [!${NOTE}]\n> ${}',
    block: true,
  },
  { names: ['todo', '할일'], ko: '체크리스트', en: 'Checklist', template: '- [ ] ${}' },
  { names: ['ul', '목록'], ko: '글머리 목록', en: 'Bullet list', template: '- ${}' },
  { names: ['ol', '번호'], ko: '번호 목록', en: 'Numbered list', template: '1. ${}' },
  { names: ['quote', '인용'], ko: '인용구', en: 'Blockquote', template: '> ${}' },
  { names: ['link', '링크'], ko: '링크', en: 'Link', template: '[${텍스트}](${https://})' },
  { names: ['image', '이미지'], ko: '이미지', en: 'Image', template: '![${설명}](${image.png})' },
  { names: ['hr', '구분선'], ko: '구분선', en: 'Horizontal rule', template: '---\n${}', block: true },
  { names: ['math', '수식'], ko: '블록 수식', en: 'Math block', template: '$$\n${}\n$$', block: true },
  {
    names: ['mermaid', '다이어그램'],
    ko: '다이어그램 (Mermaid)',
    en: 'Diagram (Mermaid)',
    template: '```mermaid\ngraph TD\n  A[${시작}] --> B[${끝}]\n```',
    block: true,
  },
  {
    names: ['pagebreak', '쪽나눔'],
    ko: '쪽 나누기 (PDF)',
    en: 'Page break (PDF)',
    template: '<!-- pagebreak -->\n${}',
    block: true,
  },
  { names: ['footnote', '각주'], ko: '각주', en: 'Footnote', template: '[^${1}]\n\n[^${1}]: ${}' },
  {
    names: ['details', '접기'],
    ko: '접기 / 펼치기',
    en: 'Collapsible section',
    template: '<details>\n<summary>${요약}</summary>\n\n${}\n\n</details>',
    block: true,
  },
]

const PLACEHOLDER_EN: Record<string, string> = {
  제목1: 'Header1',
  제목2: 'Header2',
  제목3: 'Header3',
  텍스트: 'text',
  설명: 'description',
  시작: 'Start',
  끝: 'End',
  요약: 'Summary',
}

function localizeTemplate(template: string): string {
  if (i18n.lang === 'ko') return template
  return template.replace(/\$\{([^}]+)\}/g, (m, name: string) =>
    PLACEHOLDER_EN[name] ? `\${${PLACEHOLDER_EN[name]}}` : m,
  )
}

function applySlash(item: SlashItem) {
  return (view: EditorView, completion: Completion, from: number, to: number) => {
    const doc = view.state.doc
    const line = doc.lineAt(from)
    const textBefore = line.text.slice(0, from - line.from).trim()
    const prevFilled = line.number > 1 && doc.line(line.number - 1).text.trim() !== ''
    const lead = item.block && (prevFilled || textBefore) ? '\n' : ''
    snippet(lead + localizeTemplate(item.template))(view, completion, from, to)
  }
}

export function slashSource(ctx: CompletionContext): CompletionResult | null {
  if (ctx.state.readOnly) return null
  const line = ctx.state.doc.lineAt(ctx.pos)
  const before = line.text.slice(0, ctx.pos - line.from)
  const m = /(^|\s)(\/[\p{L}\d]*)$/u.exec(before)
  if (!m) return null
  const ko = i18n.lang === 'ko'
  return {
    from: ctx.pos - m[2].length,
    options: SLASH_ITEMS.flatMap((item) =>
      item.names.map(
        (name, idx): Completion => ({
          label: '/' + name,
          detail: ko ? item.ko : item.en,
          boost: idx === 0 ? 1 : 0,
          apply: applySlash(item),
        }),
      ),
    ),
    validFor: /^\/[\p{L}\d]*$/u,
  }
}
