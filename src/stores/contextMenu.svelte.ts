export interface ContextMenuItem {
  label: string
  shortcut?: string
  danger?: boolean
  disabled?: boolean
  separator?: boolean
  action?: () => void
}

export const contextMenuState = $state<{
  open: boolean
  x: number
  y: number
  items: ContextMenuItem[]
}>({
  open: false,
  x: 0,
  y: 0,
  items: [],
})

export function openContextMenu(x: number, y: number, items: ContextMenuItem[]) {
  contextMenuState.x = x
  contextMenuState.y = y
  contextMenuState.items = items
  contextMenuState.open = true
}

export function closeContextMenu() {
  contextMenuState.open = false
}
