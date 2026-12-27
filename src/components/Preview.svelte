<script lang="ts">
  import { onMount } from 'svelte'
  import {
    collectLineAnchors,
    lineToScrollTop,
    scrollTopToLine,
  } from '../editor/scroll-sync'
  import { enhancePreview } from '../markdown/enhance'
  import { onMathLoaded, renderMarkdown, type TocHeading } from '../markdown/render'
  import type { Platform } from '../platform'
  import { openLightbox } from '../stores/lightbox.svelte'
  import { settings } from '../stores/settings.svelte'
  import type { DocumentModel, TabModel } from '../stores/workspace.svelte'
  import FindBar from './FindBar.svelte'

  let {
    doc,
    tab,
    platform,
    isDarkPaper = false,
    compact = false,
    findOpen = $bindable(false),
    onHeadings,
    onActiveHeading,
    onScrollLine,
    syncLine = null,
    jumpRequest = null,
  }: {
    doc: DocumentModel
    tab?: TabModel
    platform: Platform
    isDarkPaper?: boolean
    compact?: boolean
    findOpen?: boolean
    onHeadings?: (headings: TocHeading[]) => void
    onActiveHeading?: (id: string) => void
    onScrollLine?: (line: number) => void
    syncLine?: { line: number; seq: number } | null
    jumpRequest?: { id: string; seq: number } | null
  } = $props()

  let scrollerEl = $state<HTMLDivElement>()
  let articleEl = $state<HTMLElement>()
  let mathTick = $state(0)

  onMount(() => {
    return onMathLoaded(() => {
      mathTick++
    })
  })

  let rendered = $derived.by(() => {
    void mathTick
    return renderMarkdown(doc.text, settings.cjkFriendlyEmphasis, settings.singleEnterLineBreak)
  })
  let totalLines = $derived(doc.text.split('\n').length)

  let ignoreScrollUntil = 0
  let scrollRaf = 0

  $effect(() => {
    onHeadings?.(rendered.headings)
  })

  // HTML을 article DOM에 반영 + 이미지/Mermaid/코드 강조 후처리
  let lastHtml = ''
  $effect(() => {
    const diagramTheme = isDarkPaper ? 'dark' : 'default'
    const docPath = doc.path
    if (!articleEl) return
    if (rendered.html !== lastHtml) {
      lastHtml = rendered.html
      articleEl.innerHTML = rendered.html
    }
    void enhancePreview(articleEl, { docPath, platform, diagramTheme })
    updateActiveHeading()
  })

  let restoredForTab = -1
  $effect(() => {
    if (!tab || !scrollerEl || !articleEl || restoredForTab === tab.key) return
    restoredForTab = tab.key
    if (tab.topLine > 0) {
      requestAnimationFrame(() => {
        if (!scrollerEl || !articleEl || !tab) return
        const anchors = collectLineAnchors(scrollerEl, articleEl, totalLines)
        ignoreScrollUntil = performance.now() + 120
        scrollerEl.scrollTop = lineToScrollTop(anchors, tab.topLine)
        updateActiveHeading()
      })
    }
  })

  let lastSyncSeq = 0
  $effect(() => {
    if (!syncLine || syncLine.seq === lastSyncSeq || !scrollerEl || !articleEl) return
    lastSyncSeq = syncLine.seq
    const anchors = collectLineAnchors(scrollerEl, articleEl, totalLines)
    ignoreScrollUntil = performance.now() + 100
    scrollerEl.scrollTop = lineToScrollTop(anchors, syncLine.line)
    updateActiveHeading()
  })

  let lastSeq = 0
  $effect(() => {
    if (!jumpRequest || jumpRequest.seq === lastSeq || !scrollerEl || !articleEl) return
    lastSeq = jumpRequest.seq
    const target = articleEl.querySelector<HTMLElement>(`#${CSS.escape(jumpRequest.id)}`)
    if (!target) return
    const top = target.offsetTop - 16
    scrollerEl.scrollTo({
      top: Math.max(0, top),
      behavior: settings.smoothMotion ? 'smooth' : 'auto',
    })
  })

  function updateActiveHeading() {
    if (!scrollerEl || !articleEl || !onActiveHeading) return
    const headings = articleEl.querySelectorAll<HTMLElement>(
      'h1[id], h2[id], h3[id], h4[id], h5[id], h6[id]',
    )
    if (!headings.length) {
      onActiveHeading('')
      return
    }
    const scrollTop = scrollerEl.scrollTop + 42
    let activeId = headings[0].id
    for (const el of headings) {
      if (el.offsetTop <= scrollTop) {
        activeId = el.id
      } else {
        break
      }
    }
    onActiveHeading(activeId)
  }

  function handleScroll() {
    updateActiveHeading()
    if (performance.now() < ignoreScrollUntil) return
    cancelAnimationFrame(scrollRaf)
    scrollRaf = requestAnimationFrame(() => {
      if (!scrollerEl || !articleEl) return
      const anchors = collectLineAnchors(scrollerEl, articleEl, totalLines)
      const line = scrollTopToLine(anchors, scrollerEl.scrollTop)
      if (tab) tab.topLine = line
      onScrollLine?.(line)
    })
  }

  function handleArticleClick(e: MouseEvent) {
    const target = e.target as HTMLElement
    // 이미지 클릭 시 라이트박스 확대
    if (target.tagName === 'IMG') {
      const img = target as HTMLImageElement
      if (img.src) openLightbox(img.src, img.alt)
      return
    }

    // 체크박스 클릭 시 원문 `[ ]` ↔ `[x]` 즉시 토글
    if (target.tagName !== 'INPUT' || (target as HTMLInputElement).type !== 'checkbox') return
    if (!articleEl) return
    const boxes = Array.from(
      articleEl.querySelectorAll<HTMLInputElement>('input.task-list-item-checkbox'),
    )
    const idx = boxes.indexOf(target as HTMLInputElement)
    if (idx < 0) return

    let matchCount = 0
    const lines = doc.text.split('\n')
    const taskRe = /^(\s*(?:>\s*)*(?:[-+*]|\d+[.)])\s+)\[([ xX])\]/
    for (let i = 0; i < lines.length; i++) {
      const m = taskRe.exec(lines[i])
      if (!m) continue
      if (matchCount === idx) {
        const nextMark = m[2] === ' ' ? 'x' : ' '
        lines[i] = lines[i].replace(taskRe, `$1[${nextMark}]`)
        doc.text = lines.join('\n')
        return
      }
      matchCount++
    }
  }
</script>

<div class="preview-wrap">
  <FindBar bind:open={findOpen} rootEl={articleEl} />

  <div
    class="preview-scroll"
    class:compact
    bind:this={scrollerEl}
    onscroll={handleScroll}
    style:--doc-font-size="{settings.fontSize}px"
  >
    <!-- svelte-ignore a11y_click_events_have_key_events -->
    <!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
    <article
      class="md-body"
      class:wrap-code={settings.wrapCodeBlocks}
      bind:this={articleEl}
      style:max-width={settings.maxWidth ? `${settings.maxWidth}px` : 'none'}
      onclick={handleArticleClick}
    ></article>
  </div>
</div>

<style>
  .preview-wrap {
    container-type: inline-size;
    position: relative;
    width: 100%;
    height: 100%;
    min-width: 0;
    min-height: 0;
  }

  .preview-scroll {
    width: 100%;
    height: 100%;
    overflow: auto;
    padding: 28px 36px 72px;
  }

  .preview-scroll.compact {
    padding: 22px 26px 64px;
  }

  .md-body {
    margin: 0 auto;
    min-width: 0;
    max-width: 100%;
  }

  @container (max-width: 440px) {
    .preview-scroll,
    .preview-scroll.compact {
      padding: 16px 14px 48px;
    }
  }
</style>
