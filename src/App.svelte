<script lang="ts">
  import { onMount } from 'svelte'
  import type { PaletteCommand } from './components/CommandPalette.svelte'
  import ContextMenu from './components/ContextMenu.svelte'
  import FolderSidebar, { type FolderSidebarMode } from './components/FolderSidebar.svelte'
  import HeaderBar from './components/HeaderBar.svelte'
  import Lightbox from './components/Lightbox.svelte'
  import PaneWorkspace from './components/PaneWorkspace.svelte'
  import StatusBar from './components/StatusBar.svelte'
  import TabDragOverlay from './components/TabDragOverlay.svelte'
  import Toast from './components/Toast.svelte'
  import Tooltip from './components/Tooltip.svelte'
  import { i18n, setLang, t, type MessageKey } from './i18n/index.svelte'
  import { createPlatform, type FilePayload, type FolderEntry } from './platform'
  import { addRecentFile } from './stores/recent.svelte'
  import {
    setFontSize,
    settings,
    toggleCjkFriendlyEmphasis,
    toggleSingleEnterLineBreak,
    toggleWrapCodeBlocks,
  } from './stores/settings.svelte'
  import { tableModalState } from './stores/tableModal.svelte'
  import {
    applyExternalFileData,
    buildSessionSnapshot,
    closeTab,
    currentContext,
    cyclePane,
    cycleTab,
    cycleTocMode,
    docByPath,
    isDirty,
    newTab,
    normalizePath,
    openFilesInWorkspace,
    restoreFromSession,
    selectTabIndex,
    setLayout,
    setTabClosedHandler,
    splitRight,
    toggleSideBySideSwap,
    ws,
    type DocumentModel,
    type SessionSnapshot,
  } from './stores/workspace.svelte'
  import {
    PAPER_PRESETS,
    paperState,
    resolvePaperAttrs,
    setGlobalPaper,
  } from './theme/paper.svelte'

  const platform = createPlatform()
  const SESSION_KEY = 'mypad.session.v1'

  let maximized = $state(false)
  let focused = $state(true)
  let draggingFiles = $state(false)
  let helpOpen = $state(false)
  let pdfOpen = $state(false)
  let findOpen = $state(false)
  let paletteOpen = $state(false)
  let zenMode = $state(false)
  let folderState = $state<{ dir: string; name: string; entries: FolderEntry[] } | null>(null)
  let folderMode = $state<FolderSidebarMode>('hidden')
  let sessionReady = false

  const selfSavedAt = new Map<string, number>()

  let formatBarMod: Promise<typeof import('./components/FormatBar.svelte')> | undefined
  const loadFormatBar = () => (formatBarMod ??= import('./components/FormatBar.svelte'))
  let tableModalMod: Promise<typeof import('./components/TableModal.svelte')> | undefined
  const loadTableModal = () => (tableModalMod ??= import('./components/TableModal.svelte'))
  let helpPanelMod: Promise<typeof import('./components/HelpPanel.svelte')> | undefined
  const loadHelpPanel = () => (helpPanelMod ??= import('./components/HelpPanel.svelte'))
  let pdfDialogMod: Promise<typeof import('./components/PdfDialog.svelte')> | undefined
  const loadPdfDialog = () => (pdfDialogMod ??= import('./components/PdfDialog.svelte'))
  let paletteMod: Promise<typeof import('./components/CommandPalette.svelte')> | undefined
  const loadPalette = () => (paletteMod ??= import('./components/CommandPalette.svelte'))

  let cur = $derived(currentContext())
  let activePaperTheme = $derived(cur?.tab.paperOverride ?? paperState)
  let activePaper = $derived(resolvePaperAttrs(activePaperTheme))
  let showFormatBar = $derived(!zenMode && !!cur && cur.tab.mode === 'edit')

  let paletteCommands = $derived.by<PaletteCommand[]>(() => [
    { id: 'new', label: t('file.new'), shortcut: 'Ctrl+N', action: () => newTab() },
    { id: 'open', label: t('file.open'), shortcut: 'Ctrl+O', action: () => void handleOpen() },
    { id: 'folder', label: t('folder.open'), shortcut: 'Ctrl+Shift+O', action: () => void handleOpenFolder() },
    ...(folderState
      ? [
          { id: 'folder-toggle', label: t('folder.toggle'), shortcut: 'Ctrl+Shift+E', action: cycleFolderMode },
          { id: 'folder-refresh', label: t('folder.refresh'), action: () => void handleRefreshFolder() },
        ]
      : []),
    { id: 'save', label: t('file.save'), shortcut: 'Ctrl+S', action: () => void handleSave(false) },
    { id: 'saveAs', label: t('file.saveAs'), shortcut: 'Ctrl+Shift+S', action: () => void handleSave(true) },
    ...(cur ? [{ id: 'pdf', label: t('file.pdf'), shortcut: 'Ctrl+P', action: () => (pdfOpen = true) }] : []),
    ...(cur
      ? [
          { id: 'view-raw', label: t('view.raw'), shortcut: 'Ctrl+/', action: () => (cur.tab.view = 'raw') },
          { id: 'view-split', label: t('view.split'), shortcut: 'Ctrl+Shift+/', action: () => (cur.tab.view = 'split') },
          { id: 'view-preview', label: t('view.preview'), shortcut: 'Ctrl+/', action: () => (cur.tab.view = 'preview') },
          {
            id: 'mode-toggle',
            label: `${t('mode.read')} ⇄ ${t('mode.edit')}`,
            shortcut: 'Ctrl+E',
            action: () => (cur.tab.mode = cur.tab.mode === 'read' ? 'edit' : 'read'),
          },
        ]
      : []),
    { id: 'swap-sides', label: t('view.swapSides'), shortcut: 'Ctrl+\\', action: toggleSideBySideSwap },
    { id: 'split-right', label: t('tab.splitRight'), action: splitRight },
    { id: 'layout-1', label: t('layout.1'), action: () => setLayout('1') },
    { id: 'layout-2v', label: t('layout.2v'), action: () => setLayout('2v') },
    { id: 'layout-2h', label: t('layout.2h'), action: () => setLayout('2h') },
    { id: 'layout-3', label: t('layout.3'), action: () => setLayout('3') },
    { id: 'layout-4', label: t('layout.4'), action: () => setLayout('4') },
    { id: 'toc', label: t('toc.title'), action: cycleTocMode },
    { id: 'zen', label: t('zen.toggle'), shortcut: 'F11', action: () => (zenMode = !zenMode) },
    { id: 'help', label: t('help.title'), shortcut: 'F1', action: () => (helpOpen = !helpOpen) },
    { id: 'cjk', label: t('settings.cjkEmphasis'), action: toggleCjkFriendlyEmphasis },
    { id: 'single-enter-break', label: t('settings.singleEnterBreak'), action: toggleSingleEnterLineBreak },
    { id: 'wrap-code', label: t('settings.wrapCode'), action: toggleWrapCodeBlocks },
    ...PAPER_PRESETS.map((p) => ({
      id: `paper-${p.id}`,
      label: `${t('paper.title')}: ${t(`paper.${p.id}` as MessageKey)}`,
      action: () => setGlobalPaper(p.id),
    })),
    {
      id: 'lang',
      label: `${t('settings.language')}: ${i18n.lang === 'ko' ? 'English' : '한국어'}`,
      action: () => setLang(i18n.lang === 'ko' ? 'en' : 'ko'),
    },
    ...(platform.isTauri
      ? [
          {
            id: 'default-apps',
            label: t('settings.defaultApps'),
            action: () => void platform.openDefaultAppsSettings(),
          },
        ]
      : []),
  ])

  $effect(() => {
    const doc = cur?.doc
    document.title = doc ? `${isDirty(doc) ? '● ' : ''}${doc.name} - MypaD` : 'MypaD'
  })

  $effect(() => {
    const paths = ws.docs.map((d) => d.path).filter((p): p is string => !!p)
    void platform.syncWatchedFiles(paths)
  })

  let sessionTimer: ReturnType<typeof setTimeout> | undefined
  $effect(() => {
    const snap = buildSessionSnapshot()
    if (!sessionReady) return
    clearTimeout(sessionTimer)
    sessionTimer = setTimeout(() => {
      try {
        localStorage.setItem(SESSION_KEY, JSON.stringify(snap))
      } catch {
        // ignore
      }
    }, 500)
  })

  function openAndTrack(files: FilePayload[]) {
    if (!files.length) return
    openFilesInWorkspace(files)
    for (const f of files) {
      if (f.path) addRecentFile(f.path, f.name)
    }
  }

  async function handleOpen() {
    const files = await platform.openFilesDialog()
    openAndTrack(files)
  }

  async function handleOpenFolder() {
    const res = await platform.openFolderDialog()
    if (res) {
      folderState = res
      folderMode = 'docked'
    }
  }

  async function handleRefreshFolder() {
    if (!folderState) return
    try {
      const entries = await platform.scanFolder(folderState.dir)
      folderState = { ...folderState, entries }
    } catch (err) {
      console.warn('폴더 새로고침 실패:', folderState.dir, err)
    }
  }

  function cycleFolderMode() {
    if (!folderState) {
      void handleOpenFolder()
      return
    }
    folderMode =
      folderMode === 'docked' ? 'floating' : folderMode === 'floating' ? 'hidden' : 'docked'
  }

  async function handleOpenPath(path: string) {
    try {
      const file = await platform.readFile(path)
      openAndTrack([file])
    } catch (err) {
      console.warn('파일 열기 실패:', path, err)
    }
  }

  async function handleSave(saveAs = false) {
    if (!cur) return
    const { doc } = cur
    const payload = {
      text: doc.text,
      encoding: doc.encoding,
      bom: doc.bom,
      eol: doc.eol,
    }
    const targetPath = !saveAs && doc.path ? doc.path : null
    if (targetPath) selfSavedAt.set(normalizePath(targetPath), Date.now())

    const res = targetPath
      ? await platform.saveFile({ ...payload, path: targetPath })
      : await platform.saveFileAsDialog(doc.name, payload)
    if (!res) return

    selfSavedAt.set(normalizePath(res.path), Date.now())
    doc.path = res.path
    doc.name = res.name
    doc.savedText = doc.text
    doc.lastModified = res.lastModified
    doc.externalChanged = false
    addRecentFile(res.path, res.name)
  }

  async function handleReloadDoc(doc: DocumentModel) {
    if (!doc.path) return
    try {
      const fresh = await platform.readFile(doc.path)
      applyExternalFileData(doc, fresh)
    } catch (err) {
      console.warn('파일 다시 불러오기 실패:', doc.path, err)
    }
  }

  async function handleExternalChanged(paths: string[]) {
    const now = Date.now()
    for (const p of paths) {
      const norm = normalizePath(p)
      const savedTs = selfSavedAt.get(norm)
      if (savedTs && now - savedTs < 900) continue

      const doc = docByPath(p)
      if (!doc || !doc.path) continue

      try {
        const fresh = await platform.readFile(doc.path)
        if (fresh.text === doc.text) {
          doc.lastModified = fresh.lastModified
          continue
        }
        if (!isDirty(doc)) {
          applyExternalFileData(doc, fresh)
        } else {
          doc.externalChanged = true
        }
      } catch {
        // ignore transient file locks
      }
    }
  }

  async function restoreLastSession() {
    if (!platform.isTauri) return
    try {
      const raw = localStorage.getItem(SESSION_KEY)
      if (!raw) return
      const snap = JSON.parse(raw) as SessionSnapshot
      const uniquePaths = new Set<string>()
      for (const p of snap.panes) {
        for (const tab of p.tabs) uniquePaths.add(tab.path)
      }
      if (!uniquePaths.size) return

      const loaded = new Map<string, FilePayload>()
      await Promise.all(
        [...uniquePaths].map(async (path) => {
          try {
            const file = await platform.readFile(path)
            loaded.set(normalizePath(path), file)
          } catch {
            // skip missing files
          }
        }),
      )
      restoreFromSession(snap, loaded)
    } catch {
      // ignore invalid session
    }
  }

  function handleWheel(e: WheelEvent) {
    if (!e.ctrlKey) return
    e.preventDefault()
    setFontSize(settings.fontSize + (e.deltaY < 0 ? 1 : -1))
  }

  function handleKeydown(e: KeyboardEvent) {
    if (tableModalState.current || pdfOpen || paletteOpen) {
      if (e.key === 'Escape') {
        pdfOpen = false
        paletteOpen = false
      }
      return
    }
    if (e.key === 'F11') {
      e.preventDefault()
      zenMode = !zenMode
      return
    }
    if (e.key === 'Escape' && zenMode) {
      e.preventDefault()
      zenMode = false
      return
    }
    if (e.key === 'F1') {
      e.preventDefault()
      helpOpen = !helpOpen
      return
    }
    if (e.key === 'F6' && !e.ctrlKey && !e.altKey) {
      e.preventDefault()
      cyclePane(e.shiftKey ? -1 : 1)
      return
    }
    if (!e.ctrlKey || e.altKey) return

    if (e.key === '0') {
      e.preventDefault()
      setFontSize(15)
      return
    }
    if (e.key === 'Tab') {
      e.preventDefault()
      cycleTab(e.shiftKey ? -1 : 1)
      return
    }
    if (e.key >= '1' && e.key <= '9' && !e.shiftKey) {
      e.preventDefault()
      selectTabIndex(Number(e.key) - 1)
      return
    }
    if (e.key === '\\') {
      e.preventDefault()
      if (cur?.tab.view === 'split' || ws.panes.length === 2) {
        toggleSideBySideSwap()
      } else {
        splitRight()
      }
      return
    }

    const key = e.key.toLowerCase()
    if (key === 'p' && e.shiftKey) {
      e.preventDefault()
      paletteOpen = true
    } else if (key === 'p' && cur) {
      e.preventDefault()
      pdfOpen = true
    } else if (key === 'o' && e.shiftKey) {
      e.preventDefault()
      void handleOpenFolder()
    } else if (key === 'e' && e.shiftKey) {
      e.preventDefault()
      cycleFolderMode()
    } else if (key === 'f' && cur && cur.tab.view === 'preview' && cur.tab.mode === 'read') {
      e.preventDefault()
      findOpen = true
    } else if (key === 'n') {
      e.preventDefault()
      newTab()
    } else if (key === 'o') {
      e.preventDefault()
      void handleOpen()
    } else if (key === 's') {
      e.preventDefault()
      void handleSave(e.shiftKey)
    } else if (key === 'w' && cur) {
      e.preventDefault()
      void closeTab(cur.pane.id, cur.tab.key)
    } else if (key === 'e' && cur) {
      e.preventDefault()
      cur.tab.mode = cur.tab.mode === 'read' ? 'edit' : 'read'
    } else if (e.key === '/' && cur) {
      e.preventDefault()
      if (e.shiftKey) {
        cur.tab.view = cur.tab.view === 'split' ? 'preview' : 'split'
      } else {
        cur.tab.view = cur.tab.view === 'raw' ? 'preview' : 'raw'
      }
    }
  }

  onMount(() => {
    let cleanupWin: (() => void) | undefined
    let cleanupOpen: (() => void) | undefined
    let cleanupDrop: (() => void) | undefined
    let cleanupWatch: (() => void) | undefined

    setTabClosedHandler((tabKey) => {
      import('./editor/cm-setup').then((m) => m.editorStates.delete(tabKey))
    })

    ;(async () => {
      cleanupWin = await platform.onWindowStateChange((state) => {
        maximized = state.maximized
        focused = state.focused
      })
      cleanupOpen = await platform.onExternalOpenFiles((files) => openAndTrack(files))
      cleanupDrop = await platform.onFileDrop(
        (files) => openAndTrack(files),
        (hovering) => (draggingFiles = hovering),
      )
      cleanupWatch = await platform.onFilesChanged((paths) => {
        void handleExternalChanged(paths)
      })

      await restoreLastSession()
      const startup = await platform.takeStartupFiles()
      if (startup.length) openAndTrack(startup)

      sessionReady = true
      await platform.showWindow()
    })()

    return () => {
      cleanupWin?.()
      cleanupOpen?.()
      cleanupDrop?.()
      cleanupWatch?.()
    }
  })
</script>

<svelte:window onkeydown={handleKeydown} onwheel={handleWheel} />

<div
  class="app-shell"
  class:maximized
  data-paper={activePaper.dataPaper}
  style={activePaper.inlineStyle}
>
  {#if !zenMode}
    <HeaderBar
      {platform}
      {focused}
      {maximized}
      hasFolder={!!folderState}
      {folderMode}
      onOpen={handleOpen}
      onToggleFolder={cycleFolderMode}
      onOpenRecent={handleOpenPath}
      onSave={() => handleSave(false)}
      onExportPdf={() => cur && (pdfOpen = true)}
      onToggleZen={() => (zenMode = !zenMode)}
    />
  {:else}
    <button class="zen-exit" onclick={() => (zenMode = false)}>
      {t('zen.exit')}
    </button>
  {/if}

  {#if showFormatBar}
    {#await loadFormatBar() then mod}
      <mod.default onToggleHelp={() => (helpOpen = !helpOpen)} />
    {/await}
  {/if}

  <div class="main-row">
    {#if folderState && folderMode !== 'hidden' && !zenMode}
      <FolderSidebar
        mode={folderMode}
        folderName={folderState.name}
        entries={folderState.entries}
        activePath={cur?.doc.path ?? null}
        onOpenFile={handleOpenPath}
        onRefresh={handleRefreshFolder}
        onHide={() => (folderMode = 'hidden')}
        onCloseFolder={() => {
          folderState = null
          folderMode = 'hidden'
        }}
        onChangeFolder={handleOpenFolder}
      />
    {/if}

    <PaneWorkspace
      {platform}
      bind:findOpen
      onReloadDoc={handleReloadDoc}
      onOpenFile={handleOpen}
      onNewFile={() => newTab()}
      onOpenFolder={handleOpenFolder}
      onOpenRecent={handleOpenPath}
    />
  </div>

  {#if !zenMode}
    <StatusBar />
  {/if}

  {#if tableModalState.current}
    {#await loadTableModal() then mod}
      <mod.default />
    {/await}
  {/if}

  {#if helpOpen}
    {#await loadHelpPanel() then mod}
      <mod.default bind:open={helpOpen} />
    {/await}
  {/if}

  {#if pdfOpen && cur}
    {#await loadPdfDialog() then mod}
      <mod.default
        bind:open={pdfOpen}
        doc={cur.doc}
        paperTheme={activePaperTheme}
        {platform}
      />
    {/await}
  {/if}

  {#if paletteOpen}
    {#await loadPalette() then mod}
      <mod.default bind:open={paletteOpen} commands={paletteCommands} />
    {/await}
  {/if}

  {#if draggingFiles}
    <div class="drop-overlay" aria-hidden="true">
      <div class="drop-badge">{t('drop.hint')}</div>
    </div>
  {/if}
</div>

<div id="print-root" aria-hidden="true"></div>

<ContextMenu />
<Lightbox />
<TabDragOverlay />
<Toast />
<Tooltip />

<style>
  .main-row {
    position: relative;
    flex: 1;
    min-height: 0;
    display: flex;
    overflow: hidden;
  }

  .zen-exit {
    position: fixed;
    top: 10px;
    right: 14px;
    z-index: 80;
    padding: 5px 11px;
    border-radius: 6px;
    border: 1px solid var(--paper-border);
    background: color-mix(in srgb, var(--paper-bg) 88%, transparent);
    color: var(--paper-fg-muted);
    font-size: 11.5px;
    cursor: pointer;
    opacity: 0.25;
    transition: opacity 150ms ease, background-color 150ms ease;
  }

  .zen-exit:hover {
    opacity: 1;
    color: var(--paper-fg);
    background: var(--paper-bg);
  }

  .drop-overlay {
    position: absolute;
    inset: 0;
    background: rgba(24, 38, 66, 0.24);
    backdrop-filter: blur(2px);
    display: flex;
    align-items: center;
    justify-content: center;
    z-index: 90;
    pointer-events: none;
  }

  .drop-badge {
    padding: 14px 24px;
    border-radius: 8px;
    background: var(--header-bg);
    color: var(--header-fg);
    border: 1.5px dashed var(--legal-rule-blue);
    font-size: 13.5px;
    font-weight: 600;
    box-shadow: 0 12px 32px rgba(10, 18, 36, 0.3);
  }
</style>
