import type { ViewMode } from '../stores/workspace.svelte'

const VIEW_ORDER: Record<ViewMode, number> = {
  raw: 0,
  split: 1,
  preview: 2,
}

/**
 * 보기 모드 전환 방향(+1: 오른쪽으로, -1: 왼쪽으로)을 계산하고
 * 레이아웃 리플로우 없이 GPU transform만으로 부드럽게 슬라이드 진입시킨다.
 */
export function slideDirection(from: ViewMode, to: ViewMode): 1 | -1 | 0 {
  if (from === to) return 0
  return VIEW_ORDER[to] > VIEW_ORDER[from] ? 1 : -1
}

export function playPaneEnter(el: HTMLElement | undefined, dir: 1 | -1 | 0, enabled: boolean): void {
  if (!el || !enabled || dir === 0 || typeof el.animate !== 'function') return
  el.animate(
    [
      { opacity: 0.55, transform: `translateX(${dir * 20}px)` },
      { opacity: 1, transform: 'translateX(0px)' },
    ],
    {
      duration: 210,
      easing: 'cubic-bezier(0.16, 1, 0.3, 1)',
    },
  )
}
