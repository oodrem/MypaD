import {
  dropTabOnPaneZone,
  moveTab,
  paneById,
  ws,
  type DropZone,
} from './workspace.svelte'

export type DragTarget =
  | { kind: 'tab'; paneId: number; index: number }
  | { kind: 'strip'; paneId: number }
  | { kind: 'pane'; paneId: number; zone: DropZone }

export const tabDrag = $state<{
  active: boolean
  fromPaneId: number
  tabKey: number
  title: string
  x: number
  y: number
  target: DragTarget | null
}>({
  active: false,
  fromPaneId: 0,
  tabKey: 0,
  title: '',
  x: 0,
  y: 0,
  target: null,
})

let suppressClickUntil = 0

export function shouldSuppressTabClick(): boolean {
  return performance.now() < suppressClickUntil
}

function resolveZone(
  clientX: number,
  clientY: number,
  rect: DOMRect,
  fromPaneId: number,
  targetPaneId: number,
): DropZone | null {
  const fromPane = paneById(fromPaneId)
  if (!fromPane) return null
  const rx = (clientX - rect.left) / Math.max(1, rect.width)
  const ry = (clientY - rect.top) / Math.max(1, rect.height)

  // 1분할 상태: 탭이 2개 이상이면 가장 가까운 변으로 분할 미리보기 표시
  if (ws.layout === '1') {
    if (fromPane.tabs.length < 2) return null
    const dLeft = rx
    const dRight = 1 - rx
    const dTop = ry
    const dBottom = 1 - ry
    const min = Math.min(dLeft, dRight, dTop, dBottom)
    if (min === dRight) return 'right'
    if (min === dLeft) return 'left'
    if (min === dBottom) return 'bottom'
    return 'top'
  }

  // 이미 분할된 상태
  const canExpand =
    ws.panes.length < 4 && (fromPaneId !== targetPaneId || fromPane.tabs.length >= 2)
  const edge = 0.25

  if (canExpand) {
    if (ws.layout === '2v' || ws.layout === '3') {
      if (ry < edge) return 'top'
      if (ry > 1 - edge) return 'bottom'
    } else if (ws.layout === '2h') {
      if (rx < edge) return 'left'
      if (rx > 1 - edge) return 'right'
    }
  }

  return fromPaneId !== targetPaneId ? 'center' : null
}

function hitTestTarget(clientX: number, clientY: number): DragTarget | null {
  const els = document.elementsFromPoint(clientX, clientY)

  for (const el of els) {
    if (!(el instanceof HTMLElement)) continue
    if (el.dataset.tabDrop !== undefined) {
      const paneId = Number(el.dataset.paneId)
      const index = Number(el.dataset.tabIndex)
      if (Number.isFinite(paneId) && Number.isFinite(index)) {
        return { kind: 'tab', paneId, index }
      }
    }
  }

  for (const el of els) {
    if (!(el instanceof HTMLElement)) continue
    if (el.dataset.tabstripDrop !== undefined) {
      const paneId = Number(el.dataset.paneId)
      if (Number.isFinite(paneId)) {
        return { kind: 'strip', paneId }
      }
    }
  }

  for (const el of els) {
    if (!(el instanceof HTMLElement)) continue
    if (el.dataset.paneDrop !== undefined) {
      const paneId = Number(el.dataset.paneId)
      if (Number.isFinite(paneId)) {
        const zone = resolveZone(clientX, clientY, el.getBoundingClientRect(), tabDrag.fromPaneId, paneId)
        if (zone) return { kind: 'pane', paneId, zone }
      }
    }
  }

  return null
}

/**
 * Pointer Events 기반 탭 드래그 시작 (WebView2에서도 100% 안정적으로 동작).
 * 6px 이상 이동 시 드래그 모드로 진입해 탭 순서 변경, 분할 영역 간 이동, 가장자리 드롭 분할을 처리한다.
 */
export function beginTabPointerDrag(
  e: PointerEvent,
  fromPaneId: number,
  tabKey: number,
  title: string,
) {
  if (e.button !== 0) return
  const target = e.target as HTMLElement | null
  if (target?.closest('button')) return

  const startX = e.clientX
  const startY = e.clientY
  let started = false

  const onMove = (ev: PointerEvent) => {
    const dx = ev.clientX - startX
    const dy = ev.clientY - startY
    if (!started) {
      if (Math.hypot(dx, dy) < 6) return
      started = true
      tabDrag.active = true
      tabDrag.fromPaneId = fromPaneId
      tabDrag.tabKey = tabKey
      tabDrag.title = title
    }
    tabDrag.x = ev.clientX
    tabDrag.y = ev.clientY
    tabDrag.target = hitTestTarget(ev.clientX, ev.clientY)
  }

  const finish = (commit: boolean) => {
    window.removeEventListener('pointermove', onMove)
    window.removeEventListener('pointerup', onUp)
    window.removeEventListener('pointercancel', onCancel)

    if (started) {
      suppressClickUntil = performance.now() + 140
      const drop = tabDrag.target
      if (commit && drop) {
        if (drop.kind === 'tab') {
          moveTab(fromPaneId, tabKey, drop.paneId, drop.index)
        } else if (drop.kind === 'strip') {
          moveTab(fromPaneId, tabKey, drop.paneId)
        } else if (drop.kind === 'pane') {
          dropTabOnPaneZone(fromPaneId, tabKey, drop.paneId, drop.zone)
        }
      }
    }

    tabDrag.active = false
    tabDrag.fromPaneId = 0
    tabDrag.tabKey = 0
    tabDrag.title = ''
    tabDrag.target = null
  }

  const onUp = () => finish(true)
  const onCancel = () => finish(false)

  window.addEventListener('pointermove', onMove)
  window.addEventListener('pointerup', onUp)
  window.addEventListener('pointercancel', onCancel)
}
