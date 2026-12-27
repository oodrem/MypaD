<script lang="ts">
  import { onDestroy } from 'svelte'
  import { t } from '../i18n/index.svelte'

  let {
    open = $bindable(false),
    rootEl,
  }: {
    open: boolean
    rootEl: HTMLElement | undefined
  } = $props()

  let query = $state('')
  let matchCase = $state(false)
  let total = $state(0)
  let currentIndex = $state(-1)
  let inputEl = $state<HTMLInputElement>()
  let marks: HTMLElement[] = []

  function clearHighlights() {
    for (const mark of marks) {
      const parent = mark.parentNode
      if (!parent) continue
      parent.replaceChild(document.createTextNode(mark.textContent ?? ''), mark)
      parent.normalize()
    }
    marks = []
    total = 0
    currentIndex = -1
  }

  function runSearch() {
    clearHighlights()
    if (!open || !rootEl || !query.trim()) return

    const needle = matchCase ? query : query.toLowerCase()
    const walker = document.createTreeWalker(rootEl, NodeFilter.SHOW_TEXT)
    const textNodes: Text[] = []
    let node: Node | null
    while ((node = walker.nextNode())) {
      const parentTag = node.parentElement?.tagName
      if (parentTag === 'SCRIPT' || parentTag === 'STYLE') continue
      if (node.textContent) textNodes.push(node as Text)
    }

    for (const textNode of textNodes) {
      const value = textNode.textContent ?? ''
      const hay = matchCase ? value : value.toLowerCase()
      let idx = hay.indexOf(needle)
      if (idx < 0) continue

      const frag = document.createDocumentFragment()
      let last = 0
      while (idx >= 0) {
        if (idx > last) frag.appendChild(document.createTextNode(value.slice(last, idx)))
        const mark = document.createElement('mark')
        mark.className = 'find-hit'
        mark.textContent = value.slice(idx, idx + query.length)
        frag.appendChild(mark)
        marks.push(mark)
        last = idx + query.length
        idx = hay.indexOf(needle, last)
      }
      if (last < value.length) frag.appendChild(document.createTextNode(value.slice(last)))
      textNode.parentNode?.replaceChild(frag, textNode)
    }

    total = marks.length
    if (total > 0) {
      selectHit(0)
    }
  }

  function selectHit(nextIdx: number) {
    if (!marks.length) return
    if (currentIndex >= 0 && marks[currentIndex]) {
      marks[currentIndex].classList.remove('current')
    }
    currentIndex = (nextIdx + marks.length) % marks.length
    const active = marks[currentIndex]
    active.classList.add('current')
    active.scrollIntoView({ block: 'center', behavior: 'smooth' })
  }

  function close() {
    clearHighlights()
    open = false
  }

  $effect(() => {
    if (open) {
      requestAnimationFrame(() => {
        inputEl?.focus()
        inputEl?.select()
      })
    } else {
      clearHighlights()
    }
  })

  $effect(() => {
    void query
    void matchCase
    void open
    void rootEl
    runSearch()
  })

  onDestroy(clearHighlights)
</script>

{#if open}
  <div class="find-bar" role="search">
    <input
      bind:this={inputEl}
      bind:value={query}
      placeholder={t('find.placeholder')}
      onkeydown={(e) => {
        if (e.key === 'Escape') {
          e.preventDefault()
          close()
        } else if (e.key === 'Enter') {
          e.preventDefault()
          selectHit(currentIndex + (e.shiftKey ? -1 : 1))
        }
      }}
    />
    <span class="counter">
      {#if query.trim()}
        {total > 0 ? `${currentIndex + 1} / ${total}` : '0 / 0'}
      {/if}
    </span>
    <button
      class="fbtn"
      class:on={matchCase}
      title={t('find.matchCase')}
      onclick={() => (matchCase = !matchCase)}
    >
      Aa
    </button>
    <button class="fbtn" disabled={!total} title={t('find.prev')} onclick={() => selectHit(currentIndex - 1)}>
      ↑
    </button>
    <button class="fbtn" disabled={!total} title={t('find.next')} onclick={() => selectHit(currentIndex + 1)}>
      ↓
    </button>
    <button class="fbtn" title={t('help.close')} onclick={close}>×</button>
  </div>
{/if}

<style>
  .find-bar {
    position: absolute;
    top: 10px;
    right: 12px;
    max-width: calc(100% - 24px);
    display: inline-flex;
    align-items: center;
    gap: 4px;
    padding: 5px 8px;
    border-radius: 7px;
    background: var(--paper-bg);
    color: var(--paper-fg);
    border: 1px solid var(--paper-border);
    box-shadow: 0 10px 26px rgba(10, 20, 40, 0.22);
    z-index: 40;
  }

  .find-bar input {
    flex: 1 1 150px;
    min-width: 60px;
    max-width: 170px;
    border: 1px solid var(--paper-border);
    border-radius: 4px;
    padding: 3px 7px;
    background: var(--paper-subtle);
    color: var(--paper-fg);
    font: inherit;
    font-size: 12px;
    outline: none;
  }

  .find-bar input:focus {
    border-color: var(--legal-rule-blue);
  }

  .counter {
    font-family: var(--font-mono);
    font-size: 11px;
    color: var(--paper-fg-muted);
    min-width: 38px;
    text-align: center;
  }

  .fbtn {
    min-width: 22px;
    height: 22px;
    padding: 0 5px;
    border: none;
    border-radius: 4px;
    background: transparent;
    color: var(--paper-fg-muted);
    font-size: 12px;
    cursor: pointer;
  }

  .fbtn:hover:not(:disabled) {
    background: var(--paper-hover);
    color: var(--paper-fg);
  }

  .fbtn.on {
    background: var(--paper-subtle);
    color: var(--paper-accent);
    font-weight: 700;
  }

  .fbtn:disabled {
    opacity: 0.35;
    cursor: default;
  }
</style>
