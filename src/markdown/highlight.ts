/**
 * 코드 블록이 실제로 존재하는 문서에서만 highlight.js를 동적 로드하여
 * 초기 기동 번들과 메모리 점유를 최소화한다.
 */
let hljsPromise: Promise<typeof import('highlight.js')> | undefined

function loadHljs() {
  return (hljsPromise ??= import('highlight.js'))
}

export async function highlightCodeBlocks(root: HTMLElement): Promise<void> {
  const blocks = root.querySelectorAll<HTMLElement>('pre > code')
  if (!blocks.length) return

  const { default: hljs } = await loadHljs()
  for (const block of blocks) {
    if (block.dataset.highlighted === 'yes') continue
    hljs.highlightElement(block)
  }
}
