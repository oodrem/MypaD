import { t } from '../i18n/index.svelte'
import type { Encoding, Eol, FilePayload } from '../platform'
import type { PaperTheme } from '../theme/paper.svelte'

export type ViewMode = 'raw' | 'split' | 'preview'
export type EditMode = 'read' | 'edit'
export type SplitLayout = '1' | '2v' | '2h' | '3' | '4'
export type TocMode = 'hidden' | 'floating' | 'docked'

export const SPLIT_LAYOUTS: SplitLayout[] = ['1', '2v', '2h', '3', '4']
export const PANE_COUNTS: Record<SplitLayout, number> = { '1': 1, '2v': 2, '2h': 2, '3': 3, '4': 4 }

export interface DocumentModel {
  id: number
  name: string
  path: string | null
  text: string
  savedText: string
  encoding: Encoding
  bom: boolean
  eol: Eol
  lastModified: number
  externalChanged: boolean
}

export interface TabModel {
  key: number
  docId: number
  view: ViewMode
  mode: EditMode
  topLine: number
  paperOverride?: PaperTheme
  foldedHeadings: string[]
}

export interface PaneModel {
  id: number
  tabs: TabModel[]
  activeTabKey: number
}

export interface SessionSnapshot {
  layout: SplitLayout
  sizes: { col: number; row: number; inner: number }
  tocMode: TocMode
  focusedPaneIndex: number
  panes: {
    activeIndex: number
    tabs: {
      path: string
      view: ViewMode
      mode: EditMode
      paperOverride?: PaperTheme
    }[]
  }[]
}

let nextDocId = 1
let nextTabKey = 1
let nextPaneId = 1
let untitledSeq = 1
let tabClosedHook: ((tabKey: number) => void) | undefined
const pendingCloseTabs = new Set<number>()

/**
 * Tauri의 tauri-plugin-dialog는 window.confirm을 async Promise<boolean>으로 재정의하므로
 * 동기 boolean과 비동기 Promise<boolean> 모두를 안전하게 await한다.
 */
async function confirmAction(message: string): Promise<boolean> {
  if (typeof window === 'undefined' || typeof window.confirm !== 'function') return true
  const res = window.confirm(message) as boolean | Promise<boolean>
  return Boolean(await Promise.resolve(res))
}

function makePane(): PaneModel {
  return { id: nextPaneId++, tabs: [], activeTabKey: 0 }
}

const initialPane: PaneModel = makePane()

export const ws = $state({
  docs: [] as DocumentModel[],
  panes: [initialPane] as PaneModel[],
  focusedPaneId: initialPane.id,
  layout: '1' as SplitLayout,
  sizes: { col: 0.5, row: 0.5, inner: 0.5 },
  sideBySideSwapped: false,
  tocMode: 'docked' as TocMode,
})

export function normalizePath(p: string): string {
  return p.replace(/^\\\\\?\\/, '').replace(/\//g, '\\').toLowerCase()
}

export const isDirty = (doc: DocumentModel) => doc.text !== doc.savedText
export const docById = (id: number) => ws.docs.find((d) => d.id === id)
export const docByPath = (path: string) => {
  const key = normalizePath(path)
  return ws.docs.find((d) => d.path && normalizePath(d.path) === key)
}
export const paneById = (id: number) => ws.panes.find((p) => p.id === id)
export const activeTabOf = (pane: PaneModel) => pane.tabs.find((tab) => tab.key === pane.activeTabKey)
export const focusedPane = () => paneById(ws.focusedPaneId) ?? ws.panes[0]

export function currentContext(): { pane: PaneModel; tab: TabModel; doc: DocumentModel } | undefined {
  const pane = focusedPane()
  const tab = activeTabOf(pane)
  const doc = tab ? docById(tab.docId) : undefined
  return tab && doc ? { pane, tab, doc } : undefined
}

export function setTabClosedHandler(fn: (tabKey: number) => void) {
  tabClosedHook = fn
}

export function setLayout(next: SplitLayout) {
  ws.layout = next
  const targetCount = PANE_COUNTS[next]
  while (ws.panes.length < targetCount) {
    ws.panes.push(makePane())
  }
  while (ws.panes.length > targetCount) {
    const removed = ws.panes.pop()!
    const dest = ws.panes[ws.panes.length - 1]
    for (const tab of removed.tabs) {
      if (!dest.tabs.some((x) => x.docId === tab.docId)) {
        dest.tabs.push(tab)
      } else {
        tabClosedHook?.(tab.key)
      }
    }
    if (!dest.activeTabKey && dest.tabs.length) {
      dest.activeTabKey = dest.tabs[0].key
    }
  }
  if (!paneById(ws.focusedPaneId)) {
    ws.focusedPaneId = ws.panes[0].id
  }
}

/**
 * 나란히 보기에서는 원문↔뷰어 좌우 배치를 전환하고,
 * 2분할 상태(단일 보기)에서는 두 분할 화면의 위치를 서로 맞바꾼다.
 */
export function toggleSideBySideSwap() {
  const cur = currentContext()
  if (cur?.tab.view === 'split') {
    ws.sideBySideSwapped = !ws.sideBySideSwapped
    return
  }
  if (ws.panes.length === 2) {
    const [first, second] = ws.panes
    ws.panes.splice(0, 2, second, first)
  }
}

/** 특정 분할 화면을 닫고 내부 탭들은 인접 분할 화면으로 안전하게 합친다. */
export function closePane(paneId: number) {
  if (ws.panes.length <= 1) return
  const idx = ws.panes.findIndex((p) => p.id === paneId)
  if (idx < 0) return

  const removing = ws.panes[idx]
  const dest = ws.panes[idx - 1] ?? ws.panes[idx + 1]
  for (const tab of removing.tabs) {
    if (!dest.tabs.some((x) => x.docId === tab.docId)) {
      dest.tabs.push(tab)
    } else {
      tabClosedHook?.(tab.key)
    }
  }
  if (!dest.activeTabKey && dest.tabs.length) {
    dest.activeTabKey = dest.tabs[0].key
  }

  ws.panes.splice(idx, 1)

  if (ws.panes.length === 1) {
    ws.layout = '1'
  } else if (ws.panes.length === 2) {
    ws.layout = ws.layout === '2h' ? '2h' : '2v'
  } else if (ws.panes.length === 3) {
    ws.layout = '3'
  }

  if (ws.focusedPaneId === paneId) {
    ws.focusedPaneId = dest.id
  }
}

/** 현재 문서를 옆 분할 영역에서 원문↔뷰어 짝으로 열기 (이미 양쪽에 열려 있으면 배치 전환) */
export function splitRight() {
  const cur = currentContext()
  if (!cur) return
  if (ws.layout === '1') {
    setLayout('2v')
  }
  const curIdx = ws.panes.findIndex((p) => p.id === cur.pane.id)
  const targetPane = ws.panes[(curIdx + 1) % ws.panes.length]
  if (!targetPane || targetPane.id === cur.pane.id) return

  let tab = targetPane.tabs.find((x) => x.docId === cur.doc.id)
  if (!tab) {
    const pairedView: ViewMode = cur.tab.view === 'preview' ? 'raw' : 'preview'
    tab = {
      key: nextTabKey++,
      docId: cur.doc.id,
      view: pairedView,
      mode: pairedView === 'raw' ? 'edit' : 'read',
      topLine: cur.tab.topLine,
      foldedHeadings: [],
    }
    targetPane.tabs.push(tab)
    targetPane.activeTabKey = tab.key
    ws.focusedPaneId = targetPane.id
    return
  }

  // 이미 옆 분할 창에도 같은 문서가 열려 있다면 원문↔뷰어 배치를 서로 맞바꾼다
  if (cur.tab.view !== tab.view) {
    const prevCurView = cur.tab.view
    const prevCurMode = cur.tab.mode
    cur.tab.view = tab.view
    cur.tab.mode = tab.mode
    tab.view = prevCurView
    tab.mode = prevCurMode
  } else {
    const nextView: ViewMode = cur.tab.view === 'preview' ? 'raw' : 'preview'
    tab.view = nextView
    tab.mode = nextView === 'raw' ? 'edit' : 'read'
  }
  targetPane.activeTabKey = tab.key
}

export function newTab(paneId = ws.focusedPaneId) {
  const pane = paneById(paneId) ?? focusedPane()
  const initialText = `# ${t('doc.untitled')}\n\n`
  const doc: DocumentModel = {
    id: nextDocId++,
    name: `${t('doc.untitled')}-${untitledSeq++}.md`,
    path: null,
    text: initialText,
    savedText: initialText,
    encoding: 'utf-8',
    bom: false,
    eol: '\n',
    lastModified: Date.now(),
    externalChanged: false,
  }
  ws.docs.push(doc)
  const tab: TabModel = {
    key: nextTabKey++,
    docId: doc.id,
    view: 'split',
    mode: 'edit',
    topLine: 0,
    foldedHeadings: [],
  }
  pane.tabs.push(tab)
  pane.activeTabKey = tab.key
  ws.focusedPaneId = pane.id
}

export function openFilesInWorkspace(files: FilePayload[], paneId = ws.focusedPaneId) {
  if (!files.length) return
  const pane = paneById(paneId) ?? focusedPane()
  for (const file of files) {
    let doc = file.path ? docByPath(file.path) : undefined
    if (!doc) {
      doc = {
        id: nextDocId++,
        name: file.name,
        path: file.path,
        text: file.text,
        savedText: file.text,
        encoding: file.encoding,
        bom: file.bom,
        eol: file.eol,
        lastModified: file.lastModified,
        externalChanged: false,
      }
      ws.docs.push(doc)
    }
    let tab = pane.tabs.find((x) => x.docId === doc.id)
    if (!tab) {
      tab = {
        key: nextTabKey++,
        docId: doc.id,
        view: 'preview',
        mode: 'read',
        topLine: 0,
        foldedHeadings: [],
      }
      pane.tabs.push(tab)
    }
    pane.activeTabKey = tab.key
  }
  ws.focusedPaneId = pane.id
}

export function selectTab(paneId: number, tabKey: number) {
  const pane = paneById(paneId)
  if (!pane) return
  pane.activeTabKey = tabKey
  ws.focusedPaneId = pane.id
}

export function cyclePane(delta: 1 | -1) {
  if (ws.panes.length <= 1) return
  const idx = ws.panes.findIndex((p) => p.id === ws.focusedPaneId)
  const next = (idx + delta + ws.panes.length) % ws.panes.length
  ws.focusedPaneId = ws.panes[next].id
}

export function cycleTab(delta: 1 | -1) {
  const pane = focusedPane()
  if (pane.tabs.length <= 1) return
  const idx = pane.tabs.findIndex((x) => x.key === pane.activeTabKey)
  const next = (idx + delta + pane.tabs.length) % pane.tabs.length
  pane.activeTabKey = pane.tabs[next].key
}

export function selectTabIndex(zeroBasedIdx: number) {
  const pane = focusedPane()
  const target = pane.tabs[zeroBasedIdx]
  if (target) pane.activeTabKey = target.key
}

function gcOrphanDoc(docId: number) {
  const stillReferenced = ws.panes.some((p) => p.tabs.some((x) => x.docId === docId))
  if (!stillReferenced) {
    const dIdx = ws.docs.findIndex((d) => d.id === docId)
    if (dIdx >= 0) ws.docs.splice(dIdx, 1)
  }
}

export function dirtyDocs(): DocumentModel[] {
  return ws.docs.filter((d) => isDirty(d))
}

export async function confirmCloseDirtyDocs(): Promise<boolean> {
  const dirty = dirtyDocs()
  if (!dirty.length) return true
  const names = dirty.map((d) => d.name).join(', ')
  return confirmAction(t('tab.confirmCloseDirty', { name: names }))
}

export async function closeTab(paneId: number, tabKey: number, force = false): Promise<boolean> {
  if (pendingCloseTabs.has(tabKey)) return false
  const pane = paneById(paneId)
  if (!pane) return false
  const idx = pane.tabs.findIndex((x) => x.key === tabKey)
  if (idx < 0) return false
  const tab = pane.tabs[idx]
  const doc = docById(tab.docId)

  // 마지막 참조 탭이고 미저장 변경사항이 있으면 사용자 확인 (비동기 다이얼로그 완전 대기)
  if (!force && doc && isDirty(doc)) {
    const refs = ws.panes.reduce((n, p) => n + p.tabs.filter((x) => x.docId === doc.id).length, 0)
    if (refs === 1) {
      pendingCloseTabs.add(tabKey)
      let ok = false
      try {
        ok = await confirmAction(t('tab.confirmCloseDirty', { name: doc.name }))
      } finally {
        pendingCloseTabs.delete(tabKey)
      }
      if (!ok) return false
    }
  }

  // 비동기 확인 대기 중 상태가 바뀌었을 수 있으므로 다시 조회 후 제거
  const curPane = paneById(paneId)
  if (!curPane) return false
  const curIdx = curPane.tabs.findIndex((x) => x.key === tabKey)
  if (curIdx < 0) return false

  const [removed] = curPane.tabs.splice(curIdx, 1)
  tabClosedHook?.(removed.key)
  if (curPane.activeTabKey === tabKey) {
    const next = curPane.tabs[curIdx] ?? curPane.tabs[curIdx - 1]
    curPane.activeTabKey = next ? next.key : 0
  }
  gcOrphanDoc(removed.docId)
  return true
}

export async function closeOtherTabs(paneId: number, keepTabKey: number) {
  const pane = paneById(paneId)
  if (!pane) return
  const targets = pane.tabs.filter((x) => x.key !== keepTabKey).map((x) => x.key)
  for (const key of targets) await closeTab(paneId, key)
}

export async function closeTabsToRight(paneId: number, tabKey: number) {
  const pane = paneById(paneId)
  if (!pane) return
  const idx = pane.tabs.findIndex((x) => x.key === tabKey)
  if (idx < 0) return
  const targets = pane.tabs.slice(idx + 1).map((x) => x.key)
  for (const key of targets) await closeTab(paneId, key)
}

/** 같은 Pane 내에서 탭 순서 변경 */
export function reorderTab(paneId: number, fromIdx: number, toIdx: number) {
  const pane = paneById(paneId)
  if (!pane) return
  if (fromIdx === toIdx || fromIdx < 0 || toIdx < 0 || fromIdx >= pane.tabs.length || toIdx >= pane.tabs.length) {
    return
  }
  const [moved] = pane.tabs.splice(fromIdx, 1)
  pane.tabs.splice(toIdx, 0, moved)
}

export type DropZone = 'center' | 'left' | 'right' | 'top' | 'bottom'

/** 빈 분할 영역이 생기면 레이아웃을 자동으로 정리한다 (드래그 이동 후 깔끔한 유지). */
function collapseEmptyPanes() {
  if (ws.panes.length <= 1) return
  const nonEmpty = ws.panes.filter((p) => p.tabs.length > 0)
  if (nonEmpty.length === ws.panes.length || nonEmpty.length === 0) return

  if (nonEmpty.length === 1) {
    const keep = nonEmpty[0]
    ws.panes.splice(0, ws.panes.length, keep)
    ws.layout = '1'
    ws.focusedPaneId = keep.id
  } else if (nonEmpty.length === 2 && (ws.layout === '3' || ws.layout === '4')) {
    ws.panes.splice(0, ws.panes.length, nonEmpty[0], nonEmpty[1])
    ws.layout = '2v'
    if (!paneById(ws.focusedPaneId)) ws.focusedPaneId = nonEmpty[0].id
  } else if (nonEmpty.length === 3 && ws.layout === '4') {
    ws.panes.splice(0, ws.panes.length, nonEmpty[0], nonEmpty[1], nonEmpty[2])
    ws.layout = '3'
    if (!paneById(ws.focusedPaneId)) ws.focusedPaneId = nonEmpty[0].id
  }
}

/** 탭을 한 Pane에서 다른 Pane으로 이동 */
export function moveTab(
  fromPaneId: number,
  tabKey: number,
  toPaneId: number,
  toIndex?: number,
  autoCollapse = true,
) {
  const fromPane = paneById(fromPaneId)
  const toPane = paneById(toPaneId)
  if (!fromPane || !toPane) return

  const fromIdx = fromPane.tabs.findIndex((x) => x.key === tabKey)
  if (fromIdx < 0) return

  if (fromPaneId === toPaneId) {
    if (toIndex !== undefined) {
      reorderTab(fromPaneId, fromIdx, Math.min(toPane.tabs.length - 1, Math.max(0, toIndex)))
    }
    return
  }

  const [tab] = fromPane.tabs.splice(fromIdx, 1)
  if (fromPane.activeTabKey === tabKey) {
    const next = fromPane.tabs[fromIdx] ?? fromPane.tabs[fromIdx - 1]
    fromPane.activeTabKey = next ? next.key : 0
  }

  const existing = toPane.tabs.find((x) => x.docId === tab.docId)
  if (existing) {
    tabClosedHook?.(tab.key)
    toPane.activeTabKey = existing.key
  } else {
    const insertAt =
      toIndex === undefined ? toPane.tabs.length : Math.min(toPane.tabs.length, Math.max(0, toIndex))
    toPane.tabs.splice(insertAt, 0, tab)
    toPane.activeTabKey = tab.key
  }
  ws.focusedPaneId = toPane.id

  if (autoCollapse) collapseEmptyPanes()
}

/**
 * 탭을 특정 Pane의 영역(center / left / right / top / bottom)에 드롭했을 때:
 * - 단일 화면(1분할) + 여러 탭: 가장자리 드롭으로 즉시 좌우(2v) 또는 상하(2h) 분할
 * - 분할 화면: center 드롭은 해당 분할 영역으로 이동, 가장자리 드롭은 3·4분할 확장 또는 이동
 */
export function dropTabOnPaneZone(
  fromPaneId: number,
  tabKey: number,
  targetPaneId: number,
  zone: DropZone,
) {
  const fromPane = paneById(fromPaneId)
  const targetPane = paneById(targetPaneId)
  if (!fromPane || !targetPane) return
  if (!fromPane.tabs.some((x) => x.key === tabKey)) return

  // 1) 중앙 드롭 → 다른 Pane으로 단순 이동
  if (zone === 'center') {
    if (fromPaneId !== targetPaneId) {
      moveTab(fromPaneId, tabKey, targetPaneId)
    }
    return
  }

  const canSplitFromSelf = fromPaneId !== targetPaneId || fromPane.tabs.length >= 2

  // 2) 1분할 상태 → 좌/우/상/하 드래그로 2분할 생성
  if (ws.layout === '1') {
    if (!canSplitFromSelf) return
    const nextLayout: SplitLayout = zone === 'left' || zone === 'right' ? '2v' : '2h'
    setLayout(nextLayout)
    const firstPane = ws.panes[0]
    const secondPane = ws.panes[1]
    if (zone === 'right' || zone === 'bottom') {
      moveTab(firstPane.id, tabKey, secondPane.id, undefined, false)
    } else {
      // 드래그한 탭을 첫 번째(좌/상) 영역에 남기고 나머지 탭을 두 번째(우/하) 영역으로 이동
      const others = firstPane.tabs.filter((x) => x.key !== tabKey)
      firstPane.tabs = firstPane.tabs.filter((x) => x.key === tabKey)
      firstPane.activeTabKey = tabKey
      secondPane.tabs.push(...others)
      if (others.length) secondPane.activeTabKey = others[0].key
      ws.focusedPaneId = firstPane.id
    }
    return
  }

  // 3) 2v(좌우) → 상/하 가장자리 드롭 시 3분할 또는 4분할로 확장
  if (ws.layout === '2v' && (zone === 'top' || zone === 'bottom') && canSplitFromSelf) {
    const targetIdx = ws.panes.findIndex((p) => p.id === targetPaneId)
    if (targetIdx === 1) {
      setLayout('3')
      const topRight = ws.panes[1]
      const bottomRight = ws.panes[2]
      if (zone === 'bottom') {
        moveTab(fromPaneId, tabKey, bottomRight.id, undefined, false)
      } else {
        const existing = topRight.tabs.filter((x) => x.key !== tabKey)
        if (fromPaneId === topRight.id) {
          topRight.tabs = topRight.tabs.filter((x) => x.key === tabKey)
          topRight.activeTabKey = tabKey
          bottomRight.tabs.push(...existing)
          if (existing.length) bottomRight.activeTabKey = existing[0].key
          ws.focusedPaneId = topRight.id
        } else {
          bottomRight.tabs.push(...existing)
          if (existing.length) bottomRight.activeTabKey = existing[0].key
          topRight.tabs = []
          topRight.activeTabKey = 0
          moveTab(fromPaneId, tabKey, topRight.id, undefined, false)
        }
      }
      collapseEmptyPanes()
      return
    }
    if (targetIdx === 0) {
      setLayout('4')
      const bottomLeft = ws.panes[2]
      moveTab(fromPaneId, tabKey, bottomLeft.id, undefined, false)
      collapseEmptyPanes()
      return
    }
  }

  // 4) 2h(상하) → 좌/우 가장자리 드롭 시 4분할(十)로 확장
  if (ws.layout === '2h' && (zone === 'left' || zone === 'right') && canSplitFromSelf) {
    const targetIdx = ws.panes.findIndex((p) => p.id === targetPaneId)
    setLayout('4')
    // 기존 2h의 두 번째 Pane(하단)을 4분할의 좌하(index 2)로 옮김
    const oldBottom = ws.panes[1]
    const bottomLeft = ws.panes[2]
    if (oldBottom.tabs.length && !bottomLeft.tabs.length) {
      bottomLeft.tabs.push(...oldBottom.tabs)
      bottomLeft.activeTabKey = oldBottom.activeTabKey
      oldBottom.tabs = []
      oldBottom.activeTabKey = 0
    }
    const destPane = targetIdx === 0 ? ws.panes[1] : ws.panes[3]
    moveTab(fromPaneId, tabKey, destPane.id, undefined, false)
    collapseEmptyPanes()
    return
  }

  // 5) 3분할 → 좌측 Pane 상/하 가장자리 드롭 시 4분할로 확장
  if (ws.layout === '3' && (zone === 'top' || zone === 'bottom') && canSplitFromSelf) {
    const targetIdx = ws.panes.findIndex((p) => p.id === targetPaneId)
    if (targetIdx === 0) {
      setLayout('4')
      const destPane = ws.panes[2]
      moveTab(fromPaneId, tabKey, destPane.id, undefined, false)
      collapseEmptyPanes()
      return
    }
  }

  // 6) 그 외 다른 Pane으로의 드롭은 이동 처리
  if (fromPaneId !== targetPaneId) {
    moveTab(fromPaneId, tabKey, targetPaneId)
  }
}

export function cycleTocMode() {
  ws.tocMode = ws.tocMode === 'hidden' ? 'docked' : ws.tocMode === 'docked' ? 'floating' : 'hidden'
}

export function applyExternalFileData(doc: DocumentModel, fresh: FilePayload) {
  doc.text = fresh.text
  doc.savedText = fresh.text
  doc.encoding = fresh.encoding
  doc.bom = fresh.bom
  doc.eol = fresh.eol
  doc.lastModified = fresh.lastModified
  doc.externalChanged = false
}

export function buildSessionSnapshot(): SessionSnapshot {
  const focusedPaneIndex = Math.max(
    0,
    ws.panes.findIndex((p) => p.id === ws.focusedPaneId),
  )
  return {
    layout: ws.layout,
    sizes: { ...ws.sizes },
    tocMode: ws.tocMode,
    focusedPaneIndex,
    panes: ws.panes.map((p) => {
      const persistedTabs = p.tabs
        .map((tab) => {
          const doc = docById(tab.docId)
          if (!doc?.path) return null
          return {
            path: doc.path,
            view: tab.view,
            mode: tab.mode,
            paperOverride: tab.paperOverride,
            key: tab.key,
          }
        })
        .filter((x): x is NonNullable<typeof x> => x !== null)
      const activeIdx = Math.max(
        0,
        persistedTabs.findIndex((t) => t.key === p.activeTabKey),
      )
      return {
        activeIndex: activeIdx,
        tabs: persistedTabs.map(({ path, view, mode, paperOverride }) => ({
          path,
          view,
          mode,
          paperOverride,
        })),
      }
    }),
  }
}

export function restoreFromSession(
  snapshot: SessionSnapshot,
  loadedByPath: Map<string, FilePayload>,
): boolean {
  const hasAnyFile = snapshot.panes.some((p) => p.tabs.some((tab) => loadedByPath.has(normalizePath(tab.path))))
  if (!hasAnyFile) return false

  ws.docs.splice(0, ws.docs.length)
  ws.panes.splice(0, ws.panes.length)
  ws.layout = snapshot.layout
  ws.sizes = { ...snapshot.sizes }
  ws.tocMode = snapshot.tocMode

  const paneCount = PANE_COUNTS[snapshot.layout]
  for (let i = 0; i < paneCount; i++) {
    const srcPane = snapshot.panes[i]
    const pane = makePane()
    if (srcPane) {
      for (const tMeta of srcPane.tabs) {
        const file = loadedByPath.get(normalizePath(tMeta.path))
        if (!file) continue
        let doc = file.path ? docByPath(file.path) : undefined
        if (!doc) {
          doc = {
            id: nextDocId++,
            name: file.name,
            path: file.path,
            text: file.text,
            savedText: file.text,
            encoding: file.encoding,
            bom: file.bom,
            eol: file.eol,
            lastModified: file.lastModified,
            externalChanged: false,
          }
          ws.docs.push(doc)
        }
        pane.tabs.push({
          key: nextTabKey++,
          docId: doc.id,
          view: tMeta.view,
          mode: tMeta.mode,
          topLine: 0,
          paperOverride: tMeta.paperOverride,
          foldedHeadings: [],
        })
      }
      if (pane.tabs.length) {
        const active = pane.tabs[srcPane.activeIndex] ?? pane.tabs[0]
        pane.activeTabKey = active.key
      }
    }
    ws.panes.push(pane)
  }

  const focused = ws.panes[snapshot.focusedPaneIndex] ?? ws.panes[0]
  ws.focusedPaneId = focused.id
  return true
}
