<script lang="ts">
  import { t } from '../i18n/index.svelte'
  import { renderMarkdown, type TocHeading } from '../markdown/render'
  import { playPaneEnter, slideDirection } from '../motion/paneSlide'
  import type { Platform } from '../platform'
  import { settings } from '../stores/settings.svelte'
  import { tabDrag } from '../stores/tabDrag.svelte'
  import {
    activeTabOf,
    docById,
    ws,
    type DocumentModel,
    type DropZone,
    type PaneModel,
    type ViewMode,
  } from '../stores/workspace.svelte'
  import { paperState, resolvePaperAttrs } from '../theme/paper.svelte'
  import HomeScreen from './HomeScreen.svelte'
  import PaneTabBar from './PaneTabBar.svelte'
  import Preview from './Preview.svelte'
  import SideBySide from './SideBySide.svelte'
  import TocPanel from './TocPanel.svelte'

  let {
    platform,
    findOpen = $bindable(false),
    onReloadDoc,
    onOpenFile,
    onNewFile,
    onOpenFolder,
    onOpenRecent,
  }: {
    platform: Platform
    findOpen?: boolean
    onReloadDoc: (doc: DocumentModel) => void
    onOpenFile: () => void
    onNewFile: () => void
    onOpenFolder: () => void
    onOpenRecent: (path: string) => void
  } = $props()

  // CodeMirror 6 및 Milkdown WYSIWYG는 해당 모드를 열 때만 지연 로드
  let rawEditorPromise: Promise<typeof import('./RawEditor.svelte')> | undefined
  const loadRawEditor = () => (rawEditorPromise ??= import('./RawEditor.svelte'))
  let wysiwygPromise: Promise<typeof import('./WysiwygEditor.svelte')> | undefined
  const loadWysiwygEditor = () => (wysiwygPromise ??= import('./WysiwygEditor.svelte'))

  let grid = $state<HTMLDivElement>()
  let tocHeadings = $state<TocHeading[]>([])
  let activeHeadingId = $state('')
  let jumpRequest = $state<{ id: string; seq: number } | null>(null)
  let jumpSeq = 0

  function dropZoneFor(paneId: number): DropZone | null {
    if (!tabDrag.active || tabDrag.target?.kind !== 'pane') return null
    return tabDrag.target.paneId === paneId ? tabDrag.target.zone : null
  }

  const GAP = '4px'
  const clamp = (v: number) => Math.min(0.84, Math.max(0.16, v))

  let cols = $derived(
    ws.layout === '2v' || ws.layout === '3' || ws.layout === '4'
      ? `${ws.sizes.col}fr ${GAP} ${1 - ws.sizes.col}fr`
      : '1fr',
  )
  let rows = $derived(
    ws.layout === '2h' || ws.layout === '3' || ws.layout === '4'
      ? `${ws.sizes.row}fr ${GAP} ${1 - ws.sizes.row}fr`
      : '1fr',
  )
  let hasCol = $derived(ws.layout === '2v' || ws.layout === '3' || ws.layout === '4')
  let hasRow = $derived(ws.layout === '2h' || ws.layout === '3' || ws.layout === '4')
  let rowArea = $derived(ws.layout === '3' ? '2 / 3 / 3 / 4' : '2 / 1 / 3 / 4')

  function areaOf(index: number): string {
    switch (ws.layout) {
      case '1':
        return '1 / 1 / 2 / 2'
      case '2v':
        return ['1 / 1 / 2 / 2', '1 / 3 / 2 / 4'][index]
      case '2h':
        return ['1 / 1 / 2 / 2', '3 / 1 / 4 / 2'][index]
      case '3':
        return ['1 / 1 / 4 / 2', '1 / 3 / 2 / 4', '3 / 3 / 4 / 4'][index]
      case '4':
        return ['1 / 1 / 2 / 2', '1 / 3 / 2 / 4', '3 / 1 / 4 / 2', '3 / 3 / 4 / 4'][index]
    }
  }

  function startDrag(e: PointerEvent, axis: 'col' | 'row') {
    e.preventDefault()
    if (!grid) return
    const target = e.currentTarget as HTMLElement
    target.setPointerCapture(e.pointerId)
    const rect = grid.getBoundingClientRect()
    const move = (ev: PointerEvent) => {
      if (axis === 'col') ws.sizes.col = clamp((ev.clientX - rect.left) / rect.width)
      else ws.sizes.row = clamp((ev.clientY - rect.top) / rect.height)
    }
    const up = () => {
      target.removeEventListener('pointermove', move)
      target.removeEventListener('pointerup', up)
    }
    target.addEventListener('pointermove', move)
    target.addEventListener('pointerup', up)
  }

  function panePaper(pane: PaneModel) {
    const tab = activeTabOf(pane)
    const theme = tab?.paperOverride ?? paperState
    const attrs = resolvePaperAttrs(theme)
    const isDark = theme.preset === 'slate' || attrs.inlineStyle.includes('#E8EEF5')
    return { ...attrs, isDark }
  }

  function handleJump(id: string) {
    activeHeadingId = id
    jumpRequest = { id, seq: ++jumpSeq }
  }

  function slideOnViewChange(node: HTMLElement, state: { tabKey: number; view: ViewMode }) {
    let last = state
    return {
      update(next: { tabKey: number; view: ViewMode }) {
        if (next.tabKey === last.tabKey && next.view !== last.view) {
          const dir = slideDirection(last.view, next.view)
          playPaneEnter(node, dir, settings.smoothMotion)
        }
        last = next
      },
    }
  }
</script>

<main class="workspace">
  <div class="pane-grid" bind:this={grid} style:grid-template-columns={cols} style:grid-template-rows={rows}>
    {#each ws.panes as pane, i (pane.id)}
      {@const tab = activeTabOf(pane)}
      {@const doc = tab ? docById(tab.docId) : undefined}
      {@const paper = panePaper(pane)}
      {@const isFocused = ws.focusedPaneId === pane.id}
      {@const rawHeadings =
        isFocused &&
        doc &&
        (tab?.view === 'raw' ||
          (tab?.view === 'preview' && tab?.mode === 'edit') ||
          (tab?.view === 'split' && tab?.mode === 'edit'))
          ? renderMarkdown(doc.text, settings.cjkFriendlyEmphasis).headings
          : null}
      {@const dropZone = dropZoneFor(pane.id)}
      <!-- svelte-ignore a11y_no_static_element_interactions -->
      <div
        class="pane-cell"
        class:focused={isFocused && ws.panes.length > 1}
        style:grid-area={areaOf(i)}
        data-paper={paper.dataPaper}
        data-pane-drop=""
        data-pane-id={pane.id}
        style={paper.inlineStyle}
        onmousedown={() => (ws.focusedPaneId = pane.id)}
      >
        {#if dropZone}
          <div class="drop-zone-preview zone-{dropZone}" aria-hidden="true"></div>
        {/if}
        {#if ws.panes.length > 1}
          <PaneTabBar {pane} focused={isFocused} />
        {/if}

        {#if doc?.externalChanged}
          <div class="ext-banner" role="alert">
            <span>{t('external.changed')}</span>
            <div class="ext-actions">
              <button class="ext-primary" onclick={() => onReloadDoc(doc)}>
                {t('external.reload')}
              </button>
              <button class="ext-ghost" onclick={() => (doc.externalChanged = false)}>
                {t('external.ignore')}
              </button>
            </div>
          </div>
        {/if}

        {#if tab && doc}
          <div class="pane-body">
            <div class="doc-area" use:slideOnViewChange={{ tabKey: tab.key, view: tab.view }}>
              {#if tab.view === 'split'}
                <SideBySide
                  {doc}
                  {tab}
                  {platform}
                  isDarkPaper={paper.isDark}
                  focused={isFocused}
                  {loadRawEditor}
                  {loadWysiwygEditor}
                  onHeadings={isFocused ? (h) => (tocHeadings = h) : undefined}
                  onActiveHeading={isFocused ? (id) => (activeHeadingId = id) : undefined}
                  jumpRequest={isFocused ? jumpRequest : null}
                />
              {:else if tab.view === 'raw'}
                {#await loadRawEditor() then mod}
                  <mod.default {doc} {tab} {platform} focused={isFocused} />
                {/await}
              {:else if tab.mode === 'edit'}
                {#await loadWysiwygEditor() then mod}
                  <mod.default
                    {doc}
                    {tab}
                    {platform}
                    focused={isFocused}
                    jumpRequest={isFocused ? jumpRequest : null}
                  />
                {/await}
              {:else}
                {#if isFocused}
                  <Preview
                    {doc}
                    {tab}
                    {platform}
                    isDarkPaper={paper.isDark}
                    bind:findOpen
                    onHeadings={(h) => (tocHeadings = h)}
                    onActiveHeading={(id) => (activeHeadingId = id)}
                    {jumpRequest}
                  />
                {:else}
                  <Preview {doc} {tab} {platform} isDarkPaper={paper.isDark} />
                {/if}
              {/if}
            </div>

            {#if isFocused && ws.tocMode !== 'hidden'}
              <TocPanel
                mode={ws.tocMode}
                headings={rawHeadings ?? tocHeadings}
                activeId={activeHeadingId}
                onJump={handleJump}
              />
            {/if}
          </div>
        {:else}
          <HomeScreen
            {onOpenFile}
            {onNewFile}
            {onOpenFolder}
            {onOpenRecent}
          />
        {/if}
      </div>
    {/each}

    {#if hasCol}
      <!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
      <div
        class="pane-splitter col"
        role="separator"
        aria-orientation="vertical"
        style:grid-area="1 / 2 / 4 / 3"
        onpointerdown={(e) => startDrag(e, 'col')}
        ondblclick={() => (ws.sizes.col = 0.5)}
      ></div>
    {/if}

    {#if hasRow}
      <!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
      <div
        class="pane-splitter row"
        role="separator"
        aria-orientation="horizontal"
        style:grid-area={rowArea}
        onpointerdown={(e) => startDrag(e, 'row')}
        ondblclick={() => (ws.sizes.row = 0.5)}
      ></div>
    {/if}
  </div>
</main>

<style>
  .workspace {
    flex: 1;
    min-height: 0;
    display: flex;
    overflow: hidden;
  }

  .pane-grid {
    flex: 1;
    display: grid;
    min-height: 0;
    background: var(--paper-border);
  }

  .pane-cell {
    position: relative;
    display: flex;
    flex-direction: column;
    min-width: 0;
    min-height: 0;
    background: var(--paper-bg);
    color: var(--paper-fg);
    transition: background-color 180ms ease, color 180ms ease;
  }

  .pane-cell.focused {
    box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--legal-rule-blue) 60%, transparent);
  }

  /* 탭 드래그 시 분할/이동 영역 하이라이트 */
  .drop-zone-preview {
    position: absolute;
    background: color-mix(in srgb, var(--legal-rule-blue) 22%, transparent);
    border: 2px solid var(--legal-rule-blue);
    border-radius: 6px;
    pointer-events: none;
    z-index: 45;
    transition: all 100ms ease-out;
  }

  .drop-zone-preview.zone-center {
    inset: 6px;
  }
  .drop-zone-preview.zone-left {
    inset: 6px 50% 6px 6px;
  }
  .drop-zone-preview.zone-right {
    inset: 6px 6px 6px 50%;
  }
  .drop-zone-preview.zone-top {
    inset: 6px 6px 50% 6px;
  }
  .drop-zone-preview.zone-bottom {
    inset: 50% 6px 6px 6px;
  }

  .ext-banner {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    padding: 6px 12px;
    background: color-mix(in srgb, var(--legal-rule-blue) 14%, var(--paper-subtle));
    border-bottom: 1px solid var(--legal-rule-blue-soft);
    font-size: 12px;
    flex-shrink: 0;
  }

  .ext-actions {
    display: inline-flex;
    gap: 6px;
    flex-shrink: 0;
  }

  .ext-primary,
  .ext-ghost {
    padding: 3px 9px;
    border-radius: 4px;
    font-size: 11.5px;
    font-weight: 600;
    cursor: pointer;
  }

  .ext-primary {
    border: none;
    background: var(--header-bg);
    color: #ffffff;
  }

  .ext-ghost {
    border: 1px solid var(--paper-border);
    background: var(--paper-bg);
    color: var(--paper-fg);
  }

  .pane-body {
    position: relative;
    flex: 1;
    display: flex;
    min-width: 0;
    min-height: 0;
  }

  .doc-area {
    flex: 1;
    min-width: 0;
    min-height: 0;
    overflow: hidden;
    display: flex;
    flex-direction: column;
  }

  .pane-splitter {
    background: var(--paper-border);
    touch-action: none;
    transition: background-color 140ms ease;
  }

  .pane-splitter:hover {
    background: var(--legal-rule-blue);
  }

  .pane-splitter.col {
    cursor: col-resize;
  }

  .pane-splitter.row {
    cursor: row-resize;
  }
</style>
