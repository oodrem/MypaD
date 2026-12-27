// 수식(KaTeX): 문서에 수식 문법이 있을 때만 동적 import로 지연 로드된다.
import mdKatex from '@vscode/markdown-it-katex'
import katex from 'katex'
import 'katex/dist/katex.min.css'
import type MarkdownIt from 'markdown-it'

export function installKatex(md: MarkdownIt) {
  const plugin = (
    (mdKatex as unknown as { default?: typeof mdKatex }).default ?? mdKatex
  ) as typeof mdKatex
  md.use(plugin, { katex, throwOnError: false, enableFencedBlocks: true })
}
