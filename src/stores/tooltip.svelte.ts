export interface TooltipState {
  visible: boolean
  label: string
  shortcut: string
  x: number
  y: number
  placement: 'bottom' | 'top'
}

interface TipParams {
  label: string
  shortcut: string
}

export const tooltipState = $state<TooltipState>({
  visible: false,
  label: '',
  shortcut: '',
  x: 0,
  y: 0,
  placement: 'bottom',
})

const tipRegistry = new WeakMap<HTMLElement, TipParams>()
let showTimer: ReturnType<typeof setTimeout> | undefined
let activeNode: HTMLElement | null = null

function normalize(params: { label: string; shortcut?: string } | string): TipParams {
  return typeof params === 'string'
    ? { label: params, shortcut: '' }
    : { label: params.label, shortcut: params.shortcut ?? '' }
}

function findTipAncestor(target: EventTarget | null): HTMLElement | null {
  let el = target instanceof HTMLElement ? target : null
  while (el) {
    if (tipRegistry.has(el)) return el
    el = el.parentElement
  }
  return null
}

export function showTooltip(el: HTMLElement, label: string, shortcut = '') {
  clearTimeout(showTimer)
  activeNode = el

  showTimer = setTimeout(() => {
    if (activeNode !== el || !el.isConnected) return
    const rect = el.getBoundingClientRect()
    const cx = rect.left + rect.width / 2
    const vh = typeof window !== 'undefined' ? window.innerHeight : 800
    const placeTop = rect.bottom + 36 > vh
    const y = placeTop ? rect.top - 7 : rect.bottom + 7

    tooltipState.label = label
    tooltipState.shortcut = shortcut
    tooltipState.x = cx
    tooltipState.y = y
    tooltipState.placement = placeTop ? 'top' : 'bottom'
    tooltipState.visible = true
  }, 160)
}

export function hideTooltip() {
  clearTimeout(showTimer)
  activeNode = null
  tooltipState.visible = false
}

/** Svelte action: use:tip={{ label: '저장', shortcut: 'Ctrl+S' }} */
export function tip(node: HTMLElement, params: { label: string; shortcut?: string } | string) {
  let current = normalize(params)
  tipRegistry.set(node, current)

  const onEnter = () => {
    showTooltip(node, current.label, current.shortcut)
  }

  const onLeave = (e: MouseEvent) => {
    if (activeNode !== node) return
    // 중첩된 자식(예: 탭 내부 × 버튼)에서 부모(탭)로 돌아온 경우 부모 툴팁을 즉시 복원
    const next = findTipAncestor(e.relatedTarget)
    if (next && next !== node) {
      const nextParams = tipRegistry.get(next)
      if (nextParams) {
        showTooltip(next, nextParams.label, nextParams.shortcut)
        return
      }
    }
    hideTooltip()
  }

  const onDown = () => {
    if (activeNode === node) hideTooltip()
  }

  const onBlur = () => {
    if (activeNode === node) hideTooltip()
  }

  node.addEventListener('mouseenter', onEnter)
  node.addEventListener('mouseleave', onLeave)
  node.addEventListener('pointerdown', onDown)
  node.addEventListener('blur', onBlur)

  return {
    update(next: { label: string; shortcut?: string } | string) {
      current = normalize(next)
      tipRegistry.set(node, current)
      if (activeNode === node && tooltipState.visible) {
        tooltipState.label = current.label
        tooltipState.shortcut = current.shortcut
      }
    },
    destroy() {
      tipRegistry.delete(node)
      if (activeNode === node) hideTooltip()
      node.removeEventListener('mouseenter', onEnter)
      node.removeEventListener('mouseleave', onLeave)
      node.removeEventListener('pointerdown', onDown)
      node.removeEventListener('blur', onBlur)
    },
  }
}
