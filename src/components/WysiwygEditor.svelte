<script lang="ts">
  import { onDestroy, onMount } from 'svelte'
  import { registerActiveEditor, unregisterActiveEditor } from '../editor/adapter.svelte'
  import { createWysiwyg, type WysiwygHandle } from '../editor/wysiwyg'
  import { t } from '../i18n/index.svelte'
  import type { Platform } from '../platform'
  import { settings } from '../stores/settings.svelte'
  import type { DocumentModel, TabModel } from '../stores/workspace.svelte'

  let {
    doc,
    tab,
    platform,
    focused = true,
    compact = false,
    autoRegister = true,
    jumpRequest = null,
  }: {
    doc: DocumentModel
    tab: TabModel
    platform: Platform
    focused?: boolean
    compact?: boolean
    autoRegister?: boolean
    jumpRequest?: { id: string; seq: number } | null
  } = $props()

  let scrollerEl = $state<HTMLDivElement>()
  let rootEl = $state<HTMLDivElement>()
  let handle = $state<WysiwygHandle | null>(null)
  let locked = $state(false)
  let syncTimer: ReturnType<typeof setTimeout> | undefined

  onMount(() => {
    let disposed = false
    if (!rootEl) return

    createWysiwyg({
      root: rootEl,
      markdown: doc.text,
      resolveImage: (src) => platform.resolveImageUrl(doc.path, src),
      onChange: (nextMd) => {
        if (doc.text !== nextMd) doc.text = nextMd
      },
    }).then((h) => {
      if (disposed) {
        h.destroy()
        return
      }
      handle = h
      locked = h.lockedByRefLinks
      if (focused && autoRegister) registerActiveEditor(h.adapter)
    })

    const onFocusIn = () => {
      if (handle) registerActiveEditor(handle.adapter)
    }
    rootEl.addEventListener('focusin', onFocusIn)

    return () => {
      disposed = true
      clearTimeout(syncTimer)
      rootEl?.removeEventListener('focusin', onFocusIn)
    }
  })

  $effect(() => {
    if (focused && autoRegister && handle) registerActiveEditor(handle.adapter)
  })

  // 원문(Raw) 편집 시 나란히 표시된 뷰어(WYSIWYG)에도 부드럽게 동기화 (입력 지터 방지용 짧은 디바운스)
  $effect(() => {
    const external = doc.text
    const h = handle
    if (!h) return
    clearTimeout(syncTimer)
    syncTimer = setTimeout(() => {
      h.setMarkdown(external)
    }, compact ? 100 : 0)
  })

  // 목차(TOC) 클릭 시 해당 헤딩으로 스크롤 이동
  let lastJumpSeq = 0
  $effect(() => {
    if (!jumpRequest || jumpRequest.seq === lastJumpSeq || !scrollerEl || !rootEl) return
    lastJumpSeq = jumpRequest.seq
    const headings = Array.from(rootEl.querySelectorAll<HTMLElement>('h1, h2, h3, h4, h5, h6'))
    const slugify = (s: string) =>
      s
        .trim()
        .toLowerCase()
        .replace(/[^\p{L}\p{N}\s-]/gu, '')
        .replace(/\s+/g, '-')
        .replace(/-+/g, '-')
        .replace(/^-|-$/g, '') || 'section'
    const counts = new Map<string, number>()
    for (const el of headings) {
      const base = slugify(el.textContent ?? '')
      const c = counts.get(base) ?? 0
      counts.set(base, c + 1)
      const id = c === 0 ? base : `${base}-${c}`
      if (id === jumpRequest.id) {
        scrollerEl.scrollTo({
          top: Math.max(0, el.offsetTop - 16),
          behavior: settings.smoothMotion ? 'smooth' : 'auto',
        })
        break
      }
    }
  })

  onDestroy(() => {
    clearTimeout(syncTimer)
    if (handle) {
      unregisterActiveEditor(handle.adapter)
      handle.destroy()
      handle = null
    }
  })
</script>

<div class="wysiwyg-wrap">
  <div
    class="wysiwyg-scroll"
    class:compact
    bind:this={scrollerEl}
    style:--doc-font-size="{settings.fontSize}px"
  >
    {#if locked}
      <div class="lock-banner">
        <span>{t('wysiwyg.refLinkLocked')}</span>
        {#if tab.view !== 'split'}
          <button onclick={() => (tab.view = 'raw')}>{t('view.raw')}</button>
        {/if}
      </div>
    {/if}
    <div
      class="wysiwyg-host md-body"
      class:single-enter-break={settings.singleEnterLineBreak}
      class:wrap-code={settings.wrapCodeBlocks}
      bind:this={rootEl}
      style:max-width={settings.maxWidth ? `${settings.maxWidth}px` : 'none'}
    ></div>
  </div>
</div>

<style>
  .wysiwyg-wrap {
    container-type: inline-size;
    position: relative;
    width: 100%;
    height: 100%;
    min-width: 0;
    min-height: 0;
  }

  .wysiwyg-scroll {
    width: 100%;
    height: 100%;
    overflow: auto;
    padding: 28px 36px 72px;
  }

  .wysiwyg-scroll.compact {
    padding: 22px 26px 64px;
  }

  @container (max-width: 440px) {
    .wysiwyg-scroll,
    .wysiwyg-scroll.compact {
      padding: 16px 14px 48px;
    }
  }

  .lock-banner {
    max-width: 820px;
    margin: 0 auto 16px;
    padding: 8px 12px;
    border-radius: 6px;
    background: var(--paper-subtle);
    border: 1px solid var(--legal-rule-blue-soft);
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    font-size: 12px;
  }

  .lock-banner button {
    border: none;
    border-radius: 4px;
    padding: 4px 10px;
    background: var(--header-bg);
    color: #ffffff;
    font-size: 11.5px;
    font-weight: 600;
    cursor: pointer;
    flex-shrink: 0;
  }

  .wysiwyg-host {
    margin: 0 auto;
    min-width: 0;
    max-width: 100%;
    min-height: 260px;
  }

  .wysiwyg-host :global(.ProseMirror) {
    outline: none;
    min-height: 260px;
  }

  .wysiwyg-host :global(.ProseMirror p.is-empty::before) {
    color: var(--paper-fg-muted);
    opacity: 0.5;
  }

  /* 엔터 1번으로 줄바꿈 옵션 ON 시 Milkdown 인라인 softbreak를 즉시 시각 줄바꿈으로 표시 */
  .wysiwyg-host.single-enter-break :global(span[data-type='hardbreak'][data-is-inline='true']) {
    font-size: 0;
  }

  .wysiwyg-host.single-enter-break :global(span[data-type='hardbreak'][data-is-inline='true']::after) {
    content: '\A';
    white-space: pre;
    font-size: var(--doc-font-size, 15px);
  }
</style>
