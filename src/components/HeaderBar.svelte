<script lang="ts">
  import { t, type MessageKey } from '../i18n/index.svelte'
  import type { Platform } from '../platform'
  import { openContextMenu } from '../stores/contextMenu.svelte'
  import { clearRecentFiles, recentState } from '../stores/recent.svelte'
  import { beginTabPointerDrag, shouldSuppressTabClick, tabDrag } from '../stores/tabDrag.svelte'
  import { tip } from '../stores/tooltip.svelte'
  import {
    closeOtherTabs,
    closeTab,
    closeTabsToRight,
    confirmCloseDirtyDocs,
    currentContext,
    cycleTocMode,
    docById,
    focusedPane,
    isDirty,
    newTab,
    selectTab,
    setLayout,
    SPLIT_LAYOUTS,
    splitRight,
    toggleSideBySideSwap,
    ws,
    type SplitLayout,
    type TabModel,
  } from '../stores/workspace.svelte'
  import { paperState, PAPER_PRESETS } from '../theme/paper.svelte'
  import type { FolderSidebarMode } from './FolderSidebar.svelte'
  import PaperPicker from './PaperPicker.svelte'
  import SettingsPopover from './SettingsPopover.svelte'

  let {
    platform,
    focused,
    maximized,
    hasFolder = false,
    folderMode = 'hidden',
    onOpen,
    onToggleFolder,
    onOpenRecent,
    onSave,
    onExportPdf,
    onToggleZen,
  }: {
    platform: Platform
    focused: boolean
    maximized: boolean
    hasFolder?: boolean
    folderMode?: FolderSidebarMode
    onOpen: () => void
    onToggleFolder: () => void
    onOpenRecent: (path: string) => void
    onSave: () => void
    onExportPdf: () => void
    onToggleZen: () => void
  } = $props()

  let pickerOpen = $state(false)
  let layoutOpen = $state(false)
  let settingsOpen = $state(false)
  let recentOpen = $state(false)

  let pickerWrapEl = $state<HTMLDivElement>()
  let layoutWrapEl = $state<HTMLDivElement>()
  let settingsWrapEl = $state<HTMLDivElement>()
  let recentWrapEl = $state<HTMLDivElement>()

  let pane = $derived(focusedPane())
  let cur = $derived(currentContext())
  let singlePane = $derived(ws.panes.length === 1)

  let currentSwatch = $derived.by(() => {
    const active = cur?.tab.paperOverride ?? paperState
    if (active.preset === 'custom') return active.customBg ?? '#FFFDF5'
    return PAPER_PRESETS.find((p) => p.id === active.preset)?.swatch ?? '#FFFFFF'
  })

  let tocTooltip = $derived(
    ws.tocMode === 'docked'
      ? t('toc.docked')
      : ws.tocMode === 'floating'
        ? t('toc.floating')
        : t('toc.hidden'),
  )

  let folderTooltip = $derived(
    !hasFolder
      ? t('folder.open')
      : folderMode === 'docked'
        ? t('folder.docked')
        : folderMode === 'floating'
          ? t('folder.floating')
          : t('folder.hidden'),
  )

  const LAYOUT_PATHS: Record<SplitLayout, string> = {
    '1': '',
    '2v': 'M8 2.5v11',
    '2h': 'M2.5 8h11',
    '3': 'M7 2.5v11M7 8h6.5',
    '4': 'M8 2.5v11M2.5 8h11',
  }

  function closeAllPopovers() {
    pickerOpen = false
    layoutOpen = false
    settingsOpen = false
    recentOpen = false
  }

  function handleDragStart(e: MouseEvent) {
    if (e.button !== 0) return
    const target = e.target as HTMLElement
    if (target.closest('button, input, .tab, .no-drag')) return
    if (e.detail === 2) {
      platform.toggleMaximizeWindow()
    } else {
      platform.startDraggingWindow()
    }
  }

  function handleWindowPointer(e: PointerEvent) {
    const target = e.target as Node
    if (pickerOpen && pickerWrapEl && !pickerWrapEl.contains(target)) pickerOpen = false
    if (layoutOpen && layoutWrapEl && !layoutWrapEl.contains(target)) layoutOpen = false
    if (settingsOpen && settingsWrapEl && !settingsWrapEl.contains(target)) settingsOpen = false
    if (recentOpen && recentWrapEl && !recentWrapEl.contains(target)) recentOpen = false
  }

  function isHeaderTabDropTarget(idx: number): boolean {
    return (
      tabDrag.active &&
      tabDrag.target?.kind === 'tab' &&
      tabDrag.target.paneId === pane.id &&
      tabDrag.target.index === idx
    )
  }

  function showTabMenu(e: MouseEvent, tab: TabModel) {
    e.preventDefault()
    selectTab(pane.id, tab.key)
    const doc = docById(tab.docId)
    openContextMenu(e.clientX, e.clientY, [
      {
        label: t('tab.splitRight'),
        shortcut: 'Ctrl+\\',
        action: () => splitRight(),
      },
      {
        label: t('tab.copyPath'),
        disabled: !doc?.path,
        action: () => {
          if (doc?.path) void navigator.clipboard?.writeText(doc.path)
        },
      },
      {
        label: t('tab.closeOthers'),
        separator: true,
        disabled: pane.tabs.length <= 1,
        action: () => void closeOtherTabs(pane.id, tab.key),
      },
      {
        label: t('tab.closeRight'),
        disabled: pane.tabs[pane.tabs.length - 1]?.key === tab.key,
        action: () => void closeTabsToRight(pane.id, tab.key),
      },
      {
        label: t('tab.close'),
        shortcut: 'Ctrl+W',
        danger: true,
        action: () => void closeTab(pane.id, tab.key),
      },
    ])
  }
</script>

<svelte:window onpointerdowncapture={handleWindowPointer} />

<header class="navy-header" class:unfocused={!focused}>
  <!-- 상단 제본 바: 미니멀 리갈패드 아이콘 + 종이 일체형 탭(1분할 시) + 창 컨트롤 -->
  <!-- svelte-ignore a11y_no_static_element_interactions -->
  <div class="top-row" onmousedown={handleDragStart}>
    <div class="brand" use:tip={`MypaD v${__APP_VERSION__}`}>
      <span class="brand-badge" aria-hidden="true">
        <span class="badge-top"></span>
        <span class="badge-line"></span>
      </span>
      <span class="brand-name">MypaD</span>
    </div>

    {#if singlePane}
      <div class="tab-area" data-tabstrip-drop="" data-pane-id={pane.id}>
        <div class="tab-strip" role="tablist">
          {#each pane.tabs as tab, idx (tab.key)}
            {@const doc = docById(tab.docId)}
            {@const active = tab.key === pane.activeTabKey}
            {#if doc}
              <div
                class="tab"
                class:active
                class:dragging={tabDrag.active && tabDrag.tabKey === tab.key}
                class:drag-over={isHeaderTabDropTarget(idx)}
                role="tab"
                aria-selected={active}
                tabindex={active ? 0 : -1}
                data-tab-drop=""
                data-pane-id={pane.id}
                data-tab-index={idx}
                use:tip={doc.name}
                onpointerdown={(e) => beginTabPointerDrag(e, pane.id, tab.key, doc.name)}
                onclick={() => !shouldSuppressTabClick() && selectTab(pane.id, tab.key)}
                oncontextmenu={(e) => showTabMenu(e, tab)}
                onauxclick={(e) => e.button === 1 && void closeTab(pane.id, tab.key)}
                onkeydown={(e) => (e.key === 'Enter' || e.key === ' ') && selectTab(pane.id, tab.key)}
              >
                {#if isDirty(doc)}
                  <span class="dirty-dot"></span>
                {/if}
                <span class="tab-title">{doc.name}</span>
                <button
                  class="tab-close"
                  aria-label={t('tab.close')}
                  use:tip={{ label: t('tab.close'), shortcut: 'Ctrl+W' }}
                  onclick={(e) => {
                    e.stopPropagation()
                    void closeTab(pane.id, tab.key)
                  }}
                >
                  <svg viewBox="0 0 12 12" width="10" height="10"><path d="M3 3l6 6M9 3l-6 6" /></svg>
                </button>
              </div>
            {/if}
          {/each}
        </div>

        <button
          class="icon-btn subtle add-tab-btn"
          aria-label={t('tab.new')}
          use:tip={{ label: t('tab.new'), shortcut: 'Ctrl+N' }}
          onclick={() => newTab()}
        >
          <svg viewBox="0 0 16 16" width="14" height="14"><path d="M8 3.5v9M3.5 8h9" /></svg>
        </button>
      </div>
    {:else}
      <div class="split-doc-caption">
        {#if cur}
          <span>{cur.doc.name}</span>
        {/if}
      </div>
    {/if}

    <div class="window-controls no-drag">
      <button
        class="win-btn"
        aria-label={t('win.minimize')}
        use:tip={t('win.minimize')}
        onclick={() => platform.minimizeWindow()}
      >
        <svg viewBox="0 0 12 12" width="11" height="11"><path d="M2 6h8" /></svg>
      </button>
      <button
        class="win-btn"
        aria-label={maximized ? t('win.restore') : t('win.maximize')}
        use:tip={maximized ? t('win.restore') : t('win.maximize')}
        onclick={() => platform.toggleMaximizeWindow()}
      >
        {#if maximized}
          <svg viewBox="0 0 12 12" width="11" height="11">
            <rect x="2" y="3.5" width="6.5" height="6.5" rx="1" />
            <path d="M3.8 3.5V2.2a.7.7 0 0 1 .7-.7h5.3a.7.7 0 0 1 .7.7v5.3a.7.7 0 0 1-.7.7H8.5" />
          </svg>
        {:else}
          <svg viewBox="0 0 12 12" width="11" height="11">
            <rect x="2" y="2" width="8" height="8" rx="1.2" />
          </svg>
        {/if}
      </button>
      <button
        class="win-btn close"
        aria-label={t('win.close')}
        use:tip={t('win.close')}
        onclick={async () => {
          if (await confirmCloseDirtyDocs()) {
            await platform.closeWindow()
          }
        }}
      >
        <svg viewBox="0 0 12 12" width="11" height="11"><path d="M2.5 2.5l7 7M9.5 2.5l-7 7" /></svg>
      </button>
    </div>
  </div>

  <!-- 하단 슬림 아이콘 바 -->
  <div class="icon-bar">
    <div class="bar-group">
      <button
        class="icon-btn"
        aria-label={t('file.new')}
        use:tip={{ label: t('file.new'), shortcut: 'Ctrl+N' }}
        onclick={() => newTab()}
      >
        <svg viewBox="0 0 16 16" width="15" height="15">
          <path d="M4 2.2h5.2L12.5 5.5v8.3a.7.7 0 0 1-.7.7H4a.7.7 0 0 1-.7-.7V2.9a.7.7 0 0 1 .7-.7z" />
          <path d="M9 2.2v3.5h3.5M8 8v3.6M6.2 9.8h3.6" />
        </svg>
      </button>
      <button
        class="icon-btn"
        aria-label={t('file.open')}
        use:tip={{ label: t('file.open'), shortcut: 'Ctrl+O' }}
        onclick={onOpen}
      >
        <svg viewBox="0 0 16 16" width="15" height="15">
          <path d="M4 2.2h5.2L12.5 5.5v8.3a.7.7 0 0 1-.7.7H4a.7.7 0 0 1-.7-.7V2.9a.7.7 0 0 1 .7-.7z" />
          <path d="M9 2.2v3.5h3.5M5.5 8.6h5M5.5 11.1h3.4" />
        </svg>
      </button>

      <!-- 폴더 사이드바 (미열림: 폴더 열기 / 열림: 고정 → 플로팅 → 숨김 순환) -->
      <button
        class="icon-btn"
        class:on={hasFolder && folderMode !== 'hidden'}
        aria-label={folderTooltip}
        use:tip={{ label: folderTooltip, shortcut: hasFolder ? 'Ctrl+Shift+E' : 'Ctrl+Shift+O' }}
        onclick={onToggleFolder}
      >
        <svg viewBox="0 0 16 16" width="15" height="15">
          <path d="M2 4.2a1 1 0 0 1 1-1h3.2l1.3 1.5H13a1 1 0 0 1 1 1v6.6a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1z" />
        </svg>
      </button>

      <!-- 최근 파일 팝오버 -->
      <div class="anchor" bind:this={recentWrapEl}>
        <button
          class="icon-btn"
          class:on={recentOpen}
          aria-label={t('recent.title')}
          use:tip={t('recent.title')}
          onclick={() => {
            const next = !recentOpen
            closeAllPopovers()
            recentOpen = next
          }}
        >
          <svg viewBox="0 0 16 16" width="14" height="14">
            <circle cx="8" cy="8" r="5.6" />
            <path d="M8 4.8V8l2.2 1.4" />
          </svg>
        </button>
        {#if recentOpen}
          <div class="recent-popover" role="menu" aria-label={t('recent.title')}>
            <div class="pop-head">{t('recent.title')}</div>
            {#if recentState.items.length}
              {#each recentState.items as item (item.path)}
                <button
                  class="recent-item"
                  title={item.path}
                  onclick={() => {
                    recentOpen = false
                    onOpenRecent(item.path)
                  }}
                >
                  <span class="recent-name">{item.name}</span>
                  <span class="recent-path">{item.path}</span>
                </button>
              {/each}
              <div class="pop-sep"></div>
              <button
                class="recent-clear"
                onclick={() => {
                  clearRecentFiles()
                  recentOpen = false
                }}
              >
                {t('recent.clear')}
              </button>
            {:else}
              <div class="pop-empty">{t('recent.empty')}</div>
            {/if}
          </div>
        {/if}
      </div>

      <button
        class="icon-btn"
        aria-label={t('file.save')}
        disabled={!cur}
        use:tip={{ label: t('file.save'), shortcut: 'Ctrl+S' }}
        onclick={onSave}
      >
        <svg viewBox="0 0 16 16" width="15" height="15">
          <path d="M3 2.5h8.2l2.3 2.3v8.2a.8.8 0 0 1-.8.8H3.3a.8.8 0 0 1-.8-.8V3.3a.8.8 0 0 1 .5-.8z" />
          <path d="M5.2 2.5v3.3h4.6V2.5M5 13.5v-4h6v4" />
        </svg>
      </button>

      <!-- PDF로 저장 -->
      <button
        class="icon-btn"
        aria-label={t('file.pdf')}
        disabled={!cur}
        use:tip={{ label: t('file.pdf'), shortcut: 'Ctrl+P' }}
        onclick={onExportPdf}
      >
        <svg viewBox="0 0 16 16" width="15" height="15">
          <path d="M4.5 5.5V2.6h7v2.9M4.5 11H3a1 1 0 0 1-1-1V6.5a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1V10a1 1 0 0 1-1 1h-1.5" />
          <rect x="4.5" y="9" width="7" height="4.4" rx="0.6" />
        </svg>
      </button>
    </div>

    {#if cur}
      <span class="v-sep"></span>

      <!-- 보기 모드: 원문 / 나란히 / 뷰어 -->
      <div class="seg-icons" role="group" aria-label="View Mode">
        <button
          class="seg-btn"
          class:on={cur.tab.view === 'raw'}
          aria-label={t('view.raw')}
          use:tip={{ label: t('view.raw'), shortcut: 'Ctrl+/' }}
          onclick={() => (cur.tab.view = 'raw')}
        >
          <svg viewBox="0 0 16 16" width="15" height="15">
            <path d="M5.5 4.5 2.2 8l3.3 3.5M10.5 4.5 13.8 8l-3.3 3.5M8.8 3.5 7.2 12.5" />
          </svg>
        </button>
        <button
          class="seg-btn"
          class:on={cur.tab.view === 'split'}
          aria-label={t('view.split')}
          use:tip={{ label: t('view.split'), shortcut: 'Ctrl+Shift+/' }}
          onclick={() => (cur.tab.view = 'split')}
        >
          <svg viewBox="0 0 16 16" width="15" height="15">
            <rect x="2" y="2.6" width="12" height="10.8" rx="1.6" />
            <path class="red-accent" d="M8 3.1v9.8" />
          </svg>
        </button>
        <button
          class="seg-btn"
          class:on={cur.tab.view === 'preview'}
          aria-label={t('view.preview')}
          use:tip={{ label: t('view.preview'), shortcut: 'Ctrl+/' }}
          onclick={() => (cur.tab.view = 'preview')}
        >
          <svg viewBox="0 0 16 16" width="15" height="15">
            <path d="M1.8 8s2.4-4.2 6.2-4.2S14.2 8 14.2 8s-2.4 4.2-6.2 4.2S1.8 8 1.8 8z" />
            <circle cx="8" cy="8" r="1.9" />
          </svg>
        </button>
      </div>

      <!-- 읽기 / 편집 모드 -->
      <div class="seg-icons" role="group" aria-label="Edit Mode">
        <button
          class="seg-btn"
          class:on={cur.tab.mode === 'read'}
          aria-label={t('mode.read')}
          use:tip={{ label: t('mode.read'), shortcut: 'Ctrl+E' }}
          onclick={() => (cur.tab.mode = 'read')}
        >
          <svg viewBox="0 0 16 16" width="15" height="15">
            <path d="M2.2 3.6c1.8-.6 3.9-.4 5.8.7 1.9-1.1 4-1.3 5.8-.7v8.8c-1.8-.6-3.9-.4-5.8.7-1.9-1.1-4-1.3-5.8-.7z" />
            <path d="M8 4.3v8.8" />
          </svg>
        </button>
        <button
          class="seg-btn"
          class:on={cur.tab.mode === 'edit'}
          aria-label={t('mode.edit')}
          use:tip={{ label: t('mode.edit'), shortcut: 'Ctrl+E' }}
          onclick={() => (cur.tab.mode = 'edit')}
        >
          <svg viewBox="0 0 16 16" width="15" height="15">
            <path d="M10.8 2.6a1.5 1.5 0 0 1 2.1 2.1L5.8 11.8l-3 .7.7-3z" />
            <path d="M9.6 3.8l2.1 2.1" />
          </svg>
        </button>
      </div>
    {/if}

    <span class="spacer"></span>

    <div class="bar-group">
      <!-- 원문 · 뷰어 좌우 배치 전환 (나란히 보기 또는 2분할에서 왔다갔다 전환) -->
      <button
        class="icon-btn"
        class:on={cur?.tab.view === 'split' && ws.sideBySideSwapped}
        disabled={!(cur?.tab.view === 'split' || ws.panes.length === 2)}
        aria-label={t('view.swapSides')}
        use:tip={{ label: t('view.swapSides'), shortcut: 'Ctrl+\\' }}
        onclick={toggleSideBySideSwap}
      >
        <svg viewBox="0 0 16 16" width="15" height="15">
          <path d="M3 5.2h10M10.4 2.8 13 5.2l-2.6 2.4M13 10.8H3M5.6 8.4 3 10.8l2.6 2.4" />
        </svg>
      </button>

      <!-- 화면 분할 팝오버 -->
      <div class="anchor" bind:this={layoutWrapEl}>
        <button
          class="icon-btn"
          class:on={ws.layout !== '1' || layoutOpen}
          aria-label={t('layout.title')}
          use:tip={t('layout.title')}
          onclick={() => {
            const next = !layoutOpen
            closeAllPopovers()
            layoutOpen = next
          }}
        >
          <svg viewBox="0 0 16 16" width="15" height="15">
            <rect x="2.2" y="2.2" width="11.6" height="11.6" rx="1.6" />
            {#if LAYOUT_PATHS[ws.layout]}<path d={LAYOUT_PATHS[ws.layout]} />{/if}
          </svg>
        </button>
        {#if layoutOpen}
          <div class="layout-popover" role="menu" aria-label={t('layout.title')}>
            {#each SPLIT_LAYOUTS as layout (layout)}
              <button
                class="layout-option"
                class:selected={ws.layout === layout}
                onclick={() => {
                  setLayout(layout)
                  layoutOpen = false
                }}
              >
                <svg viewBox="0 0 16 16" width="15" height="15">
                  <rect x="2.2" y="2.2" width="11.6" height="11.6" rx="1.6" />
                  {#if LAYOUT_PATHS[layout]}<path d={LAYOUT_PATHS[layout]} />{/if}
                </svg>
                <span>{t(`layout.${layout}` as MessageKey)}</span>
              </button>
            {/each}
          </div>
        {/if}
      </div>

      <!-- 용지 색상 팔레트 -->
      <div class="anchor" bind:this={pickerWrapEl}>
        <button
          class="icon-btn"
          class:on={pickerOpen}
          aria-label={t('paper.title')}
          use:tip={t('paper.title')}
          onclick={() => {
            const next = !pickerOpen
            closeAllPopovers()
            pickerOpen = next
          }}
        >
          <span class="swatch-icon" style:background={currentSwatch}></span>
        </button>
        <PaperPicker bind:open={pickerOpen} />
      </div>

      <!-- 목차 토글 -->
      <button
        class="icon-btn"
        class:on={ws.tocMode !== 'hidden'}
        aria-label={tocTooltip}
        use:tip={tocTooltip}
        onclick={cycleTocMode}
      >
        <svg viewBox="0 0 16 16" width="15" height="15">
          <path d="M2.5 4h11M4.5 8h9M4.5 12h6.5" />
        </svg>
      </button>

      <!-- 집중 모드 (Zen) -->
      <button
        class="icon-btn"
        aria-label={t('zen.toggle')}
        use:tip={{ label: t('zen.toggle'), shortcut: 'F11' }}
        onclick={onToggleZen}
      >
        <svg viewBox="0 0 16 16" width="14" height="14">
          <path d="M2.5 6V3.5a1 1 0 0 1 1-1H6M10 2.5h2.5a1 1 0 0 1 1 1V6M13.5 10v2.5a1 1 0 0 1-1 1H10M6 13.5H3.5a1 1 0 0 1-1-1V10" />
        </svg>
      </button>

      <!-- 설정 -->
      <div class="anchor" bind:this={settingsWrapEl}>
        <button
          class="icon-btn"
          class:on={settingsOpen}
          aria-label={t('settings.title')}
          use:tip={t('settings.title')}
          onclick={() => {
            const next = !settingsOpen
            closeAllPopovers()
            settingsOpen = next
          }}
        >
          <svg viewBox="0 0 16 16" width="15" height="15">
            <circle cx="8" cy="8" r="2.2" />
            <path d="M8 2v1.5M8 12.5V14M2 8h1.5M12.5 8H14M3.8 3.8l1.1 1.1M11.1 11.1l1.1 1.1M12.2 3.8l-1.1 1.1M4.9 11.1l-1.1 1.1" />
          </svg>
        </button>
        <SettingsPopover
          bind:open={settingsOpen}
          onOpenDefaultApps={platform.isTauri ? () => void platform.openDefaultAppsSettings() : undefined}
        />
      </div>
    </div>
  </div>
</header>

<style>
  .navy-header {
    background: linear-gradient(180deg, #1a2846 0%, #16223b 100%);
    color: var(--header-fg);
    display: flex;
    flex-direction: column;
    border-bottom: 1px solid rgba(10, 18, 34, 0.35);
    z-index: 30;
    transition: opacity 160ms ease;
  }

  .navy-header.unfocused {
    background: #23304a;
  }

  .top-row {
    display: flex;
    align-items: flex-end;
    height: 36px;
    padding: 0 4px 0 12px;
    gap: 8px;
  }

  .brand {
    display: inline-flex;
    align-items: center;
    gap: 7px;
    align-self: center;
    flex-shrink: 0;
    padding-right: 4px;
  }

  .brand-badge {
    width: 15px;
    height: 17px;
    border-radius: 3px;
    background: #fdf5ce;
    position: relative;
    overflow: hidden;
    box-shadow: 0 1px 2px rgba(0, 0, 0, 0.28);
  }

  .badge-top {
    position: absolute;
    inset: 0 0 auto 0;
    height: 4.5px;
    background: #2b4475;
  }

  .badge-line {
    position: absolute;
    top: 4.5px;
    bottom: 0;
    left: 4px;
    width: 1.5px;
    background: #d84c4c;
  }

  .brand-name {
    font-size: 12.5px;
    font-weight: 700;
    letter-spacing: 0.02em;
    color: var(--header-fg);
    white-space: nowrap;
  }

  .tab-area {
    display: flex;
    align-items: flex-end;
    gap: 3px;
    flex: 1;
    min-width: 0;
    height: 100%;
  }

  .tab-strip {
    display: flex;
    align-items: flex-end;
    gap: 3px;
    flex: 0 1 auto;
    min-width: 0;
    max-width: calc(100% - 28px);
    overflow-x: auto;
    scrollbar-width: none;
    height: 100%;
    padding-top: 5px;
  }

  .tab-strip::-webkit-scrollbar {
    display: none;
  }

  .add-tab-btn {
    flex-shrink: 0;
    margin-bottom: 3px;
  }

  .split-doc-caption {
    flex: 1;
    min-width: 0;
    align-self: center;
    font-size: 12px;
    color: var(--header-fg-muted);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .tab {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    height: 29px;
    flex: 0 1 auto;
    max-width: 185px;
    min-width: 50px;
    padding: 0 6px 0 9px;
    border-radius: 6px 6px 0 0;
    background: rgba(255, 255, 255, 0.06);
    color: var(--header-fg-muted);
    cursor: pointer;
    overflow: hidden;
    transition: background-color 140ms ease, color 140ms ease;
  }

  .tab:hover {
    background: rgba(255, 255, 255, 0.12);
    color: var(--header-fg);
  }

  .tab.active {
    background: var(--paper-bg);
    color: var(--paper-fg);
    font-weight: 600;
  }

  .tab.drag-over {
    box-shadow: inset 2.5px 0 0 var(--legal-rule-blue);
  }

  .tab.dragging {
    opacity: 0.45;
  }

  .dirty-dot {
    width: 6px;
    height: 6px;
    border-radius: 50%;
    background: #e05a4f;
    flex-shrink: 0;
  }

  .tab-title {
    flex: 1 1 auto;
    min-width: 0;
    font-size: 12px;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .tab-close {
    width: 18px;
    height: 18px;
    border: none;
    border-radius: 4px;
    background: transparent;
    color: inherit;
    opacity: 0.55;
    cursor: pointer;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    padding: 0;
    flex-shrink: 0;
    transition: opacity 120ms ease, background-color 120ms ease;
  }

  .tab-close svg {
    fill: none;
    stroke: currentColor;
    stroke-width: 1.5;
    stroke-linecap: round;
  }

  .tab-close:hover {
    opacity: 1;
    background: rgba(128, 128, 128, 0.22);
  }

  .window-controls {
    display: inline-flex;
    align-items: center;
    gap: 2px;
    align-self: center;
    flex-shrink: 0;
  }

  .win-btn {
    width: 32px;
    height: 26px;
    border: none;
    border-radius: 5px;
    background: transparent;
    color: var(--header-fg-muted);
    display: inline-flex;
    align-items: center;
    justify-content: center;
    cursor: pointer;
    transition: background-color 120ms ease, color 120ms ease;
  }

  .win-btn svg {
    fill: none;
    stroke: currentColor;
    stroke-width: 1.3;
    stroke-linecap: round;
    stroke-linejoin: round;
  }

  .win-btn:hover {
    background: rgba(255, 255, 255, 0.11);
    color: var(--header-fg);
  }

  .win-btn.close:hover {
    background: #d84343;
    color: #ffffff;
  }

  .icon-bar {
    display: flex;
    align-items: center;
    gap: 6px;
    height: 34px;
    padding: 0 10px;
    background: rgba(255, 255, 255, 0.04);
    border-top: 1px solid rgba(255, 255, 255, 0.07);
    white-space: nowrap;
  }

  .bar-group {
    display: inline-flex;
    align-items: center;
    gap: 3px;
    flex-shrink: 0;
  }

  .v-sep {
    width: 1px;
    height: 15px;
    background: rgba(255, 255, 255, 0.13);
    margin: 0 2px;
    flex-shrink: 0;
  }

  .spacer {
    flex: 1;
    min-width: 4px;
  }

  .icon-btn {
    width: 27px;
    height: 25px;
    padding: 0;
    border: none;
    border-radius: 5px;
    background: transparent;
    color: var(--header-fg-muted);
    display: inline-flex;
    align-items: center;
    justify-content: center;
    cursor: pointer;
    flex-shrink: 0;
    transition: background-color 130ms ease, color 130ms ease;
  }

  .icon-btn.subtle {
    align-self: center;
    width: 24px;
    height: 24px;
  }

  .icon-btn svg,
  .seg-btn svg {
    fill: none;
    stroke: currentColor;
    stroke-width: 1.5;
    stroke-linecap: round;
    stroke-linejoin: round;
  }

  .icon-btn:hover:not(:disabled) {
    background: rgba(255, 255, 255, 0.12);
    color: var(--header-fg);
  }

  .icon-btn:disabled {
    opacity: 0.35;
    cursor: default;
  }

  .icon-btn.on {
    background: rgba(255, 255, 255, 0.18);
    color: #ffffff;
  }

  .seg-icons {
    display: inline-flex;
    align-items: center;
    gap: 2px;
    padding: 2px;
    border-radius: 6px;
    background: rgba(0, 0, 0, 0.22);
    flex-shrink: 0;
  }

  .seg-btn {
    width: 26px;
    height: 22px;
    padding: 0;
    border: none;
    border-radius: 4px;
    background: transparent;
    color: var(--header-fg-muted);
    display: inline-flex;
    align-items: center;
    justify-content: center;
    cursor: pointer;
    transition: background-color 130ms ease, color 130ms ease;
  }

  .seg-btn:hover {
    color: var(--header-fg);
  }

  .seg-btn.on {
    background: rgba(255, 255, 255, 0.2);
    color: #ffffff;
    box-shadow: 0 1px 2px rgba(0, 0, 0, 0.2);
  }

  .seg-btn .red-accent {
    stroke: #f06a6a;
  }

  .swatch-icon {
    width: 14px;
    height: 14px;
    border-radius: 3.5px;
    border: 1.5px solid rgba(255, 255, 255, 0.55);
    box-shadow: 0 1px 2px rgba(0, 0, 0, 0.25);
  }

  .anchor {
    position: relative;
    display: inline-flex;
  }

  .recent-popover {
    position: absolute;
    top: calc(100% + 7px);
    left: 0;
    width: 270px;
    max-height: 340px;
    overflow-y: auto;
    padding: 6px;
    border-radius: 8px;
    background: var(--paper-bg);
    color: var(--paper-fg);
    border: 1px solid var(--paper-border);
    box-shadow: 0 12px 30px rgba(10, 20, 40, 0.25);
    display: flex;
    flex-direction: column;
    gap: 2px;
    z-index: 60;
  }

  .pop-head {
    font-size: 11px;
    font-weight: 700;
    color: var(--paper-fg-muted);
    padding: 4px 8px;
  }

  .recent-item {
    display: flex;
    flex-direction: column;
    gap: 1px;
    width: 100%;
    padding: 6px 8px;
    border: none;
    border-radius: 5px;
    background: transparent;
    color: var(--paper-fg);
    text-align: left;
    cursor: pointer;
  }

  .recent-item:hover {
    background: var(--paper-hover);
  }

  .recent-name {
    font-size: 12px;
    font-weight: 600;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .recent-path {
    font-size: 10.5px;
    color: var(--paper-fg-muted);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .pop-sep {
    height: 1px;
    background: var(--paper-border);
    margin: 4px 4px;
  }

  .recent-clear {
    padding: 5px 8px;
    border: none;
    border-radius: 4px;
    background: transparent;
    color: var(--paper-fg-muted);
    font-size: 11.5px;
    text-align: left;
    cursor: pointer;
  }

  .recent-clear:hover {
    background: var(--paper-hover);
    color: #cf222e;
  }

  .pop-empty {
    padding: 10px 8px;
    font-size: 12px;
    color: var(--paper-fg-muted);
  }

  .layout-popover {
    position: absolute;
    top: calc(100% + 7px);
    right: 0;
    width: 164px;
    padding: 5px;
    border-radius: 8px;
    background: var(--paper-bg);
    color: var(--paper-fg);
    border: 1px solid var(--paper-border);
    box-shadow: 0 12px 30px rgba(10, 20, 40, 0.24);
    display: flex;
    flex-direction: column;
    gap: 2px;
    z-index: 60;
  }

  .layout-option {
    display: flex;
    align-items: center;
    gap: 9px;
    width: 100%;
    padding: 6px 8px;
    border: none;
    border-radius: 5px;
    background: transparent;
    color: var(--paper-fg);
    font-size: 12px;
    cursor: pointer;
    text-align: left;
    white-space: nowrap;
  }

  .layout-option svg {
    fill: none;
    stroke: currentColor;
    stroke-width: 1.45;
    stroke-linecap: round;
    flex-shrink: 0;
  }

  .layout-option:hover {
    background: var(--paper-hover);
  }

  .layout-option.selected {
    background: var(--paper-subtle);
    color: var(--paper-accent);
    font-weight: 600;
  }

  @media (max-width: 560px) {
    .icon-bar {
      padding: 0 6px;
      gap: 3px;
    }

    .bar-group {
      gap: 1px;
    }

    .icon-btn {
      width: 24px;
    }

    .seg-btn {
      width: 23px;
    }
  }

  @media (max-width: 440px) {
    .recent-popover {
      position: fixed;
      top: 74px;
      left: 8px;
      right: 8px;
      width: auto;
    }
  }

  @media (max-width: 380px) {
    .brand-name {
      display: none;
    }
  }
</style>
