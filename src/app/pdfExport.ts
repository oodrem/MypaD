import { enhancePreview } from '../markdown/enhance'
import { ensureMathLoaded, renderMarkdown } from '../markdown/render'
import type { PdfExportOptions, Platform } from '../platform'
import { settings } from '../stores/settings.svelte'
import type { DocumentModel } from '../stores/workspace.svelte'
import { resolvePaperAttrs, type PaperTheme } from '../theme/paper.svelte'

const PAGEBREAK_RE = /<!--\s*pagebreak\s*-->/gi

function waitImages(root: HTMLElement): Promise<void> {
  const imgs = Array.from(root.querySelectorAll<HTMLImageElement>('img'))
  if (!imgs.length) return Promise.resolve()
  return Promise.all(
    imgs.map(
      (img) =>
        new Promise<void>((resolve) => {
          if (img.complete) return resolve()
          const timer = setTimeout(resolve, 2500)
          const done = () => {
            clearTimeout(timer)
            resolve()
          }
          img.addEventListener('load', done, { once: true })
          img.addEventListener('error', done, { once: true })
        }),
    ),
  ).then(() => {})
}

/**
 * 현재 문서를 #print-root에 렌더링(수식·다이어그램·코드 강조·이미지·쪽 나눔 포함)한 뒤
 * 선택한 용지 옵션(흰색 종이 vs 현재 리갈패드 용지색 유지)으로 PDF를 저장한다.
 */
export async function exportDocumentToPdf(opts: {
  doc: DocumentModel
  paperTheme: PaperTheme
  pdfOptions: PdfExportOptions
  platform: Platform
}): Promise<string | null> {
  const { doc, paperTheme, pdfOptions, platform } = opts
  const targetPath = await platform.pickPdfSavePath(doc.name)
  if (!targetPath) return null

  // 수식이 있는 경우 KaTeX가 로드될 시간을 잠깐 확보
  ensureMathLoaded(doc.text)
  await new Promise((r) => setTimeout(r, 80))

  const root = document.getElementById('print-root')
  if (!root) throw new Error('인쇄 영역(#print-root)을 찾을 수 없습니다')

  const printTheme: PaperTheme = pdfOptions.keepPaperColor ? paperTheme : { preset: 'white' }
  const attrs = resolvePaperAttrs(printTheme)
  const isDark = printTheme.preset === 'slate' || attrs.inlineStyle.includes('#E8EEF5')

  root.setAttribute('data-paper', attrs.dataPaper)
  root.setAttribute(
    'style',
    `${attrs.inlineStyle}; --doc-font-size: ${settings.fontSize}px;`,
  )

  // `<!-- pagebreak -->` 주석을 인쇄용 페이지 나눔 div로 변환
  const preparedMd = doc.text.replace(PAGEBREAK_RE, '\n<div class="page-break"></div>\n')
  const { html } = renderMarkdown(
    preparedMd,
    settings.cjkFriendlyEmphasis,
    settings.singleEnterLineBreak,
  )

  const article = document.createElement('article')
  article.className = settings.wrapCodeBlocks ? 'md-body wrap-code' : 'md-body'
  article.innerHTML = html
  root.replaceChildren(article)

  await enhancePreview(article, {
    docPath: doc.path,
    platform,
    diagramTheme: isDark ? 'dark' : 'default',
  })
  await waitImages(article)
  await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))

  const prevBg = document.body.style.backgroundColor
  document.body.style.backgroundColor = getComputedStyle(root).getPropertyValue('--paper-bg')

  try {
    await platform.exportPdfToPath(targetPath, pdfOptions)
    return targetPath
  } finally {
    document.body.style.backgroundColor = prevBg
    root.replaceChildren()
  }
}
