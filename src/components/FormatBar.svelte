<script lang="ts">
  import { getActiveEditor, type EditorAdapter } from '../editor/adapter.svelte'
  import type { CalloutKind, LineKind } from '../editor/format'
  import { t } from '../i18n/index.svelte'
  import { tip } from '../stores/tooltip.svelte'

  let { onToggleHelp }: { onToggleHelp: () => void } = $props()

  let headingOpen = $state(false)
  let calloutOpen = $state(false)
  let tableOpen = $state(false)
  let popPos = $state({ left: 10, top: 104 })
  let hover = $state({ r: 3, c: 3 })

  let headingEl = $state<HTMLDivElement>()
  let calloutEl = $state<HTMLDivElement>()
  let tableEl = $state<HTMLDivElement>()

  function positionPopover(btn: HTMLElement, estWidth: number) {
    const r = btn.getBoundingClientRect()
    const vw = typeof window !== 'undefined' ? window.innerWidth : 1000
    popPos = {
      left: Math.max(8, Math.min(vw - estWidth - 8, r.left)),
      top: r.bottom + 5,
    }
  }

  const MAX_R = 8
  const MAX_C = 8
  const CALLOUTS: { kind: CalloutKind; color: string }[] = [
    { kind: 'NOTE', color: '#1b4d8f' },
    { kind: 'TIP', color: '#1f7a32' },
    { kind: 'IMPORTANT', color: '#7a42c1' },
    { kind: 'WARNING', color: '#b87000' },
    { kind: 'CAUTION', color: '#c4222e' },
  ]

  function closePopovers() {
    headingOpen = false
    calloutOpen = false
    tableOpen = false
  }

  function run(fn: (a: EditorAdapter) => void) {
    return () => {
      closePopovers()
      const a = getActiveEditor()
      if (a) fn(a)
    }
  }

  function pickTable(rows: number, cols: number) {
    tableOpen = false
    getActiveEditor()?.insertTable(rows, cols)
  }

  function onWindowPointer(e: PointerEvent) {
    const target = e.target as Node
    if (headingOpen && headingEl && !headingEl.contains(target)) headingOpen = false
    if (calloutOpen && calloutEl && !calloutEl.contains(target)) calloutOpen = false
    if (tableOpen && tableEl && !tableEl.contains(target)) tableOpen = false
  }
</script>

<svelte:window onpointerdowncapture={onWindowPointer} />

<div class="format-bar" role="toolbar" aria-label={t('fmt.toolbar')}>
  <div class="bar-scroll">
    <!-- 제목 선택 드롭다운 -->
    <div class="anchor" bind:this={headingEl}>
      <button
        class="fmt-btn text-btn"
        class:open={headingOpen}
        aria-label={t('fmt.heading')}
        use:tip={t('fmt.heading')}
        onclick={(e) => {
          const next = !headingOpen
          closePopovers()
          if (next) positionPopover(e.currentTarget as HTMLElement, 156)
          headingOpen = next
        }}
      >
        <span class="glyph">H</span>
        <svg viewBox="0 0 10 10" width="8" height="8" class="caret"><path d="M2 3.5 5 6.5 8 3.5" /></svg>
      </button>
      {#if headingOpen}
        <div class="popover menu" style:left="{popPos.left}px" style:top="{popPos.top}px" role="menu">
          {#each [1, 2, 3, 4, 5, 6] as n (n)}
            <button class="menu-item" onclick={run((a) => a.line(`h${n}` as LineKind))}>
              <code class="tag">{'#'.repeat(n)}</code>
              <span>{t('fmt.heading')} {n}</span>
            </button>
          {/each}
          <div class="menu-sep"></div>
          <button class="menu-item" onclick={run((a) => a.line('p'))}>
            <code class="tag">¶</code>
            <span>{t('fmt.paragraph')}</span>
          </button>
        </div>
      {/if}
    </div>

    <span class="sep"></span>

    <!-- 인라인 서식 -->
    <button
      class="fmt-btn text-btn bold"
      aria-label={t('fmt.bold')}
      use:tip={{ label: t('fmt.bold'), shortcut: 'Ctrl+B' }}
      onclick={run((a) => a.wrap('bold'))}
    >
      B
    </button>
    <button
      class="fmt-btn text-btn italic"
      aria-label={t('fmt.italic')}
      use:tip={{ label: t('fmt.italic'), shortcut: 'Ctrl+I' }}
      onclick={run((a) => a.wrap('italic'))}
    >
      I
    </button>
    <button
      class="fmt-btn text-btn strike"
      aria-label={t('fmt.strike')}
      use:tip={{ label: t('fmt.strike'), shortcut: 'Ctrl+Shift+X' }}
      onclick={run((a) => a.wrap('strike'))}
    >
      S
    </button>
    <button
      class="fmt-btn"
      aria-label={t('fmt.code')}
      use:tip={{ label: t('fmt.code'), shortcut: 'Ctrl+`' }}
      onclick={run((a) => a.wrap('code'))}
    >
      <svg viewBox="0 0 16 16" width="14" height="14">
        <path d="M5.5 4.8 2.4 8l3.1 3.2M10.5 4.8 13.6 8l-3.1 3.2" />
      </svg>
    </button>

    <span class="sep"></span>

    <!-- 링크 · 이미지 -->
    <button
      class="fmt-btn"
      aria-label={t('fmt.link')}
      use:tip={{ label: t('fmt.link'), shortcut: 'Ctrl+K' }}
      onclick={run((a) => a.link())}
    >
      <svg viewBox="0 0 16 16" width="14" height="14">
        <path d="M6.4 9.6 9.6 6.4M5 8.5 3.6 9.9a2.1 2.1 0 0 0 3 3L8 11.5M11 7.5l1.4-1.4a2.1 2.1 0 0 0-3-3L8 4.5" />
      </svg>
    </button>
    <button
      class="fmt-btn"
      aria-label={t('fmt.image')}
      use:tip={t('fmt.image')}
      onclick={run((a) => a.image())}
    >
      <svg viewBox="0 0 16 16" width="14" height="14">
        <rect x="2.2" y="3.2" width="11.6" height="9.6" rx="1.4" />
        <path d="m2.4 11 3.4-3.3 2.8 2.8 2-1.9 3 2.8" />
        <circle cx="10.8" cy="6.1" r="0.9" />
      </svg>
    </button>

    <span class="sep"></span>

    <!-- 인용 · 콜아웃 · 목록 · 체크리스트 -->
    <button
      class="fmt-btn"
      aria-label={t('fmt.quote')}
      use:tip={t('fmt.quote')}
      onclick={run((a) => a.line('quote'))}
    >
      <svg viewBox="0 0 16 16" width="14" height="14">
        <path d="M3.2 3.5v9M6.2 5h7.2M6.2 8h7.2M6.2 11h5" />
      </svg>
    </button>

    <div class="anchor" bind:this={calloutEl}>
      <button
        class="fmt-btn"
        class:open={calloutOpen}
        aria-label={t('fmt.callout')}
        use:tip={t('fmt.callout')}
        onclick={(e) => {
          const next = !calloutOpen
          closePopovers()
          if (next) positionPopover(e.currentTarget as HTMLElement, 156)
          calloutOpen = next
        }}
      >
        <svg viewBox="0 0 16 16" width="14" height="14">
          <rect x="2.2" y="2.8" width="11.6" height="10.4" rx="1.6" />
          <path d="M8 6.5v3.8M8 4.8h.01" />
        </svg>
      </button>
      {#if calloutOpen}
        <div class="popover menu" style:left="{popPos.left}px" style:top="{popPos.top}px" role="menu">
          {#each CALLOUTS as item (item.kind)}
            <button class="menu-item" onclick={run((a) => a.callout(item.kind))}>
              <span class="callout-dot" style:background={item.color}></span>
              <span>{item.kind}</span>
            </button>
          {/each}
        </div>
      {/if}
    </div>

    <button
      class="fmt-btn"
      aria-label={t('fmt.ul')}
      use:tip={t('fmt.ul')}
      onclick={run((a) => a.line('ul'))}
    >
      <svg viewBox="0 0 16 16" width="14" height="14">
        <path d="M6.2 4.2h7.3M6.2 8h7.3M6.2 11.8h7.3M3 4.2h.01M3 8h.01M3 11.8h.01" />
      </svg>
    </button>
    <button
      class="fmt-btn"
      aria-label={t('fmt.ol')}
      use:tip={t('fmt.ol')}
      onclick={run((a) => a.line('ol'))}
    >
      <svg viewBox="0 0 16 16" width="14" height="14">
        <path d="M6.8 4.2h6.7M6.8 8h6.7M6.8 11.8h6.7M2.6 3.2h1v3M2.4 9.6h1.8l-1.8 2.2h1.8" />
      </svg>
    </button>
    <button
      class="fmt-btn"
      aria-label={t('fmt.task')}
      use:tip={t('fmt.task')}
      onclick={run((a) => a.line('task'))}
    >
      <svg viewBox="0 0 16 16" width="14" height="14">
        <rect x="2.2" y="3.2" width="4.2" height="4.2" rx="0.9" />
        <path d="m3.1 5.3.9.9 1.6-1.8M8.2 5.3h5.3M2.2 10h4.2v3.6H2.2zM8.2 11.8h5.3" />
      </svg>
    </button>

    <span class="sep"></span>

    <!-- 코드 블록 · 구분선 · 표 그리드 + 표 편집기 -->
    <button
      class="fmt-btn"
      aria-label={t('fmt.codeBlock')}
      use:tip={t('fmt.codeBlock')}
      onclick={run((a) => a.codeBlock())}
    >
      <svg viewBox="0 0 16 16" width="14" height="14">
        <rect x="2" y="2.8" width="12" height="10.4" rx="1.5" />
        <path d="M6.2 6.2 4.5 8l1.7 1.8M9.8 6.2 11.5 8l-1.7 1.8" />
      </svg>
    </button>
    <button
      class="fmt-btn"
      aria-label={t('fmt.hr')}
      use:tip={t('fmt.hr')}
      onclick={run((a) => a.hr())}
    >
      <svg viewBox="0 0 16 16" width="14" height="14"><path d="M2 8h12" /></svg>
    </button>

    <div class="anchor" bind:this={tableEl}>
      <button
        class="fmt-btn"
        class:open={tableOpen}
        aria-label={t('fmt.table')}
        use:tip={t('fmt.table')}
        onclick={(e) => {
          const next = !tableOpen
          closePopovers()
          if (next) positionPopover(e.currentTarget as HTMLElement, 180)
          tableOpen = next
        }}
      >
        <svg viewBox="0 0 16 16" width="14" height="14">
          <rect x="2.2" y="3" width="11.6" height="10" rx="1.4" />
          <path d="M2.2 6.4h11.6M2.2 9.7h11.6M6.1 3v10M9.9 3v10" />
        </svg>
      </button>
      {#if tableOpen}
        <div
          class="popover table-picker"
          style:left="{popPos.left}px"
          style:top="{popPos.top}px"
          role="dialog"
          aria-label={t('fmt.table')}
        >
          <div class="grid-size">{t('table.pick', { rows: hover.r, cols: hover.c })}</div>
          <div class="grid" style:grid-template-columns="repeat({MAX_C}, 16px)">
            {#each { length: MAX_R } as _, r (r)}
              {#each { length: MAX_C } as _, c (c)}
                <button
                  class="cell"
                  class:sel={r < hover.r && c < hover.c}
                  aria-label="{r + 1}x{c + 1}"
                  onpointerenter={() => (hover = { r: r + 1, c: c + 1 })}
                  onclick={() => pickTable(r + 1, c + 1)}
                ></button>
              {/each}
            {/each}
          </div>
          <button class="modal-launch" onclick={run((a) => a.openTableEditor())}>
            {t('fmt.tableEditor')}
          </button>
        </div>
      {/if}
    </div>
  </div>

  <!-- 우측 고정: 문법 치트시트 (F1) -->
  <div class="bar-end">
    <button
      class="fmt-btn"
      aria-label={t('help.title')}
      use:tip={{ label: t('help.title'), shortcut: 'F1' }}
      onclick={onToggleHelp}
    >
      <svg viewBox="0 0 16 16" width="14" height="14">
        <circle cx="8" cy="8" r="5.8" />
        <path d="M6.4 6.2a1.7 1.7 0 0 1 3.3.6c0 1.1-1.7 1.4-1.7 2.4M8 11.4h.01" />
      </svg>
    </button>
  </div>
</div>

<style>
  .format-bar {
    height: 31px;
    padding: 0 10px;
    display: flex;
    align-items: center;
    gap: 4px;
    background: var(--paper-subtle);
    border-bottom: 1px solid var(--paper-border);
    color: var(--paper-fg);
    flex-shrink: 0;
    z-index: 25;
  }

  .bar-scroll {
    flex: 1;
    min-width: 0;
    display: flex;
    align-items: center;
    gap: 2px;
    overflow-x: auto;
    overflow-y: visible;
    scrollbar-width: none;
  }

  .bar-scroll::-webkit-scrollbar {
    display: none;
  }

  .bar-end {
    display: inline-flex;
    align-items: center;
    flex-shrink: 0;
    padding-left: 4px;
    border-left: 1px solid var(--paper-border);
  }

  .sep {
    width: 1px;
    height: 15px;
    background: var(--paper-border);
    margin: 0 4px;
    flex-shrink: 0;
  }

  .fmt-btn {
    height: 23px;
    min-width: 24px;
    padding: 0 5px;
    border: none;
    border-radius: 4px;
    background: transparent;
    color: var(--paper-fg-muted);
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 2px;
    cursor: pointer;
    flex-shrink: 0;
    transition: background-color 120ms ease, color 120ms ease;
  }

  .fmt-btn svg {
    fill: none;
    stroke: currentColor;
    stroke-width: 1.55;
    stroke-linecap: round;
    stroke-linejoin: round;
  }

  .fmt-btn:hover,
  .fmt-btn.open {
    background: var(--paper-hover);
    color: var(--paper-fg);
  }

  .text-btn {
    font-family: Georgia, 'Times New Roman', serif;
    font-size: 13px;
    font-weight: 700;
  }

  .text-btn.italic {
    font-style: italic;
  }

  .text-btn.strike {
    text-decoration: line-through;
  }

  .glyph {
    font-family: var(--font-ui);
    font-size: 12px;
    font-weight: 700;
  }

  .anchor {
    position: relative;
    display: inline-flex;
    flex-shrink: 0;
  }

  .popover {
    position: fixed;
    border-radius: 7px;
    background: var(--paper-bg);
    color: var(--paper-fg);
    border: 1px solid var(--paper-border);
    box-shadow: 0 10px 28px rgba(10, 20, 40, 0.22);
    z-index: 80;
  }

  .menu {
    min-width: 148px;
    padding: 4px;
    display: flex;
    flex-direction: column;
    gap: 1px;
  }

  .menu-item {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 5px 8px;
    border: none;
    border-radius: 4px;
    background: transparent;
    color: var(--paper-fg);
    font-size: 12px;
    cursor: pointer;
    text-align: left;
    white-space: nowrap;
  }

  .menu-item:hover {
    background: var(--paper-hover);
  }

  .tag {
    font-family: var(--font-mono);
    font-size: 11px;
    color: var(--paper-accent);
    min-width: 44px;
  }

  .menu-sep {
    height: 1px;
    background: var(--paper-border);
    margin: 3px 4px;
  }

  .callout-dot {
    width: 8px;
    height: 8px;
    border-radius: 50%;
    flex-shrink: 0;
  }

  .table-picker {
    padding: 10px;
    display: flex;
    flex-direction: column;
    gap: 8px;
  }

  .grid-size {
    font-size: 11.5px;
    font-weight: 600;
    color: var(--paper-fg-muted);
    text-align: center;
  }

  .grid {
    display: grid;
    gap: 3px;
  }

  .cell {
    width: 16px;
    height: 16px;
    padding: 0;
    border: 1px solid var(--paper-border);
    border-radius: 3px;
    background: var(--paper-subtle);
    cursor: pointer;
  }

  .cell.sel {
    background: color-mix(in srgb, var(--legal-rule-blue) 45%, var(--paper-bg));
    border-color: var(--legal-rule-blue);
  }

  .modal-launch {
    padding: 5px 8px;
    border-radius: 5px;
    border: 1px solid var(--paper-border);
    background: var(--paper-subtle);
    color: var(--paper-fg);
    font-size: 11.5px;
    font-weight: 600;
    cursor: pointer;
  }

  .modal-launch:hover {
    border-color: var(--paper-accent);
    color: var(--paper-accent);
  }
</style>
