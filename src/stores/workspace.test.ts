import { describe, expect, it, vi } from 'vitest'
import {
  buildSessionSnapshot,
  closePane,
  closeTab,
  docById,
  dropTabOnPaneZone,
  isDirty,
  moveTab,
  newTab,
  openFilesInWorkspace,
  reorderTab,
  restoreFromSession,
  setLayout,
  splitRight,
  toggleSideBySideSwap,
  ws,
} from './workspace.svelte'

async function clearAllTabs() {
  for (const p of ws.panes) {
    for (const tab of [...p.tabs]) await closeTab(p.id, tab.key, true)
  }
  setLayout('1')
}

describe('workspace multi-tab & split operations', () => {
  it('reorders tabs within a pane and moves tabs across panes', async () => {
    await clearAllTabs()
    const p1 = ws.panes[0]
    newTab(p1.id)
    newTab(p1.id)
    newTab(p1.id)
    const keysBefore = p1.tabs.map((x) => x.key)
    expect(keysBefore.length).toBe(3)

    reorderTab(p1.id, 0, 2)
    expect(p1.tabs[2].key).toBe(keysBefore[0])

    setLayout('2v')
    const p2 = ws.panes[1]
    const movingKey = p1.tabs[p1.tabs.length - 1].key
    moveTab(p1.id, movingKey, p2.id)
    expect(p2.tabs.some((x) => x.key === movingKey)).toBe(true)
    expect(p1.tabs.some((x) => x.key === movingKey)).toBe(false)

    await clearAllTabs()
  })

  it('splits single pane when dropping a tab onto right/bottom edge and collapses when emptied', async () => {
    await clearAllTabs()
    const p1 = ws.panes[0]
    newTab(p1.id)
    newTab(p1.id)
    const draggedKey = p1.tabs[1].key

    dropTabOnPaneZone(p1.id, draggedKey, p1.id, 'right')
    expect(ws.layout).toBe('2v')
    expect(ws.panes.length).toBe(2)
    expect(ws.panes[1].tabs.map((x) => x.key)).toEqual([draggedKey])

    // 다시 왼쪽 Pane 중앙으로 드롭하면 이동 후 빈 Pane 자동 정리되어 1분할 복귀
    dropTabOnPaneZone(ws.panes[1].id, draggedKey, ws.panes[0].id, 'center')
    expect(ws.layout).toBe('1')
    expect(ws.panes[0].tabs.some((x) => x.key === draggedKey)).toBe(true)

    await clearAllTabs()
  })

  it('awaits async confirm (Tauri plugin-dialog) before closing dirty tab and keeps untouched new tab clean', async () => {
    await clearAllTabs()
    const p1 = ws.panes[0]
    newTab(p1.id)
    const tab = p1.tabs[0]
    const doc = docById(tab.docId)!

    // 방금 만든 수정 전 새 탭은 dirty가 아니어야 함
    expect(isDirty(doc)).toBe(false)

    // 내용을 수정하면 dirty 상태가 되며, 비동기 confirm 취소 시 탭이 절대 사라지면 안 됨
    doc.text += '수정된 본문'
    expect(isDirty(doc)).toBe(true)

    let resolveConfirm!: (v: boolean) => void
    const confirmMock = vi.fn(
      () =>
        new Promise<boolean>((resolve) => {
          resolveConfirm = resolve
        }),
    )
    const prevWindow = (globalThis as { window?: unknown }).window
    ;(globalThis as { window?: unknown }).window = { confirm: confirmMock }

    try {
      const cancelPromise = closeTab(p1.id, tab.key)
      // 팝업이 열려 있는 동안 탭은 유지되어야 함
      expect(p1.tabs.length).toBe(1)
      resolveConfirm(false)
      expect(await cancelPromise).toBe(false)
      expect(p1.tabs.length).toBe(1)

      // 확인(OK)을 누른 뒤에만 탭이 닫혀야 함
      const okPromise = closeTab(p1.id, tab.key)
      expect(p1.tabs.length).toBe(1)
      resolveConfirm(true)
      expect(await okPromise).toBe(true)
      expect(p1.tabs.length).toBe(0)
    } finally {
      if (prevWindow === undefined) delete (globalThis as { window?: unknown }).window
      else (globalThis as { window?: unknown }).window = prevWindow
    }

    await clearAllTabs()
  })

  it('splits current document into side pane and roundtrips session snapshot', async () => {
    await clearAllTabs()
    openFilesInWorkspace([
      {
        path: 'C:\\notes\\alpha.md',
        name: 'alpha.md',
        text: '# Alpha',
        encoding: 'utf-8',
        bom: false,
        eol: '\n',
        lastModified: 1,
      },
    ])
    splitRight()
    expect(ws.layout).toBe('2v')
    expect(ws.panes[1].tabs.length).toBe(1)

    const snap = buildSessionSnapshot()
    expect(snap.layout).toBe('2v')
    expect(snap.panes[0].tabs[0]?.path).toBe('C:\\notes\\alpha.md')

    const loaded = new Map([
      [
        'c:\\notes\\alpha.md',
        {
          path: 'C:\\notes\\alpha.md',
          name: 'alpha.md',
          text: '# Alpha Reloaded',
          encoding: 'utf-8' as const,
          bom: false,
          eol: '\n' as const,
          lastModified: 2,
        },
      ],
    ])
    const ok = restoreFromSession(snap, loaded)
    expect(ok).toBe(true)
    expect(ws.docs[0].text).toBe('# Alpha Reloaded')

    // splitRight 재호출 시 원문↔뷰어 배치가 반복 전환되어야 함
    const v0Before = ws.panes[0].tabs[0].view
    const v1Before = ws.panes[1].tabs[0].view
    splitRight()
    expect(ws.panes[0].tabs[0].view).toBe(v1Before)
    expect(ws.panes[1].tabs[0].view).toBe(v0Before)
    splitRight()
    expect(ws.panes[0].tabs[0].view).toBe(v0Before)
    expect(ws.panes[1].tabs[0].view).toBe(v1Before)

    // closePane으로 분할 화면을 닫으면 1분할로 복귀하고 문서는 유지됨
    closePane(ws.panes[1].id)
    expect(ws.layout).toBe('1')
    expect(ws.panes.length).toBe(1)
    expect(ws.panes[0].tabs.length).toBe(1)

    // 나란히 보기 좌우 전환 토글 검증
    ws.panes[0].tabs[0].view = 'split'
    expect(ws.sideBySideSwapped).toBe(false)
    toggleSideBySideSwap()
    expect(ws.sideBySideSwapped).toBe(true)
    toggleSideBySideSwap()
    expect(ws.sideBySideSwapped).toBe(false)

    await clearAllTabs()
  })
})
