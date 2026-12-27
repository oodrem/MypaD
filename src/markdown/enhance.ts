import type { Platform } from '../platform'
import { highlightCodeBlocks } from './highlight'

export type DiagramTheme = 'default' | 'dark'

let diagramSeq = 0

/**
 * ```mermaid 코드 블록을 SVG 다이어그램으로 변환 (Mermaid는 최초 사용 시 지연 로드).
 * 용지 다크/라이트 테마가 바뀌면 해당 테마로 다시 렌더링한다.
 */
export async function renderDiagrams(root: HTMLElement, theme: DiagramTheme): Promise<void> {
  for (const code of root.querySelectorAll<HTMLElement>('pre > code.language-mermaid')) {
    const box = document.createElement('div')
    box.className = 'mermaid-box'
    box.dataset.code = code.textContent ?? ''
    code.parentElement?.replaceWith(box)
  }

  const boxes = Array.from(root.querySelectorAll<HTMLElement>('div.mermaid-box[data-code]'))
  if (!boxes.length) return

  const { default: mermaid } = await import('mermaid')
  mermaid.initialize({
    startOnLoad: false,
    securityLevel: 'strict',
    theme,
    fontFamily: 'inherit',
  })

  for (const box of boxes) {
    if (box.dataset.theme === theme && box.firstElementChild) continue
    try {
      const { svg } = await mermaid.render(`mypad-mmd-${++diagramSeq}`, box.dataset.code ?? '')
      box.innerHTML = svg
      box.dataset.theme = theme
    } catch (err) {
      const pre = document.createElement('pre')
      pre.className = 'mermaid-error'
      pre.textContent = `Mermaid: ${(err as Error).message ?? String(err)}`
      box.replaceChildren(pre)
    }
  }
}

/** 상대 경로 이미지를 현재 문서 폴더 기준 Tauri asset URL로 해석한다. */
export function resolvePreviewImages(
  root: HTMLElement,
  docPath: string | null,
  platform: Platform,
): void {
  for (const img of root.querySelectorAll<HTMLImageElement>('img[src]')) {
    const rawSrc = img.getAttribute('src') ?? ''
    if (!rawSrc || img.dataset.resolvedSrc === rawSrc) continue
    const resolved = platform.resolveImageUrl(docPath, rawSrc)
    img.dataset.resolvedSrc = rawSrc
    if (resolved !== rawSrc) {
      img.src = resolved
    }
  }
}

/** 코드 블록 외곽 컨테이너 우측 상단에 원클릭 복사 버튼을 고정 부착한다(가로 스크롤 시에도 고정). */
export function attachCodeCopyButtons(root: HTMLElement): void {
  for (const pre of Array.from(root.querySelectorAll<HTMLElement>('pre'))) {
    if (pre.parentElement?.classList.contains('code-block-wrap')) continue
    const code = pre.querySelector('code')
    if (!code) continue

    const wrap = document.createElement('div')
    wrap.className = 'code-block-wrap'
    const dataLine = pre.getAttribute('data-line')
    if (dataLine !== null) {
      wrap.setAttribute('data-line', dataLine)
      pre.removeAttribute('data-line')
    }

    const btn = document.createElement('button')
    btn.type = 'button'
    btn.className = 'code-copy-btn'
    btn.textContent = 'Copy'
    btn.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(code.textContent ?? '')
        btn.textContent = 'Copied'
        setTimeout(() => {
          btn.textContent = 'Copy'
        }, 1200)
      } catch {
        // ignore clipboard permission errors
      }
    })

    pre.parentNode?.insertBefore(wrap, pre)
    wrap.appendChild(pre)
    wrap.appendChild(btn)
  }
}

export async function enhancePreview(
  root: HTMLElement,
  opts: {
    docPath: string | null
    platform: Platform
    diagramTheme: DiagramTheme
  },
): Promise<void> {
  resolvePreviewImages(root, opts.docPath, opts.platform)
  await renderDiagrams(root, opts.diagramTheme)
  await highlightCodeBlocks(root)
  attachCodeCopyButtons(root)
}
