import type { CalloutKind, LineKind, WrapKind } from './format'

export interface EditorAdapter {
  readonly kind: 'raw' | 'wysiwyg'
  wrap(kind: WrapKind): void
  line(kind: LineKind): void
  link(): void
  image(): void
  codeBlock(): void
  callout(kind: CalloutKind): void
  hr(): void
  insertTable(rows: number, cols: number): void
  openTableEditor(): void
  insertSnippet(text: string): void
}

let active = $state<EditorAdapter | null>(null)

export function registerActiveEditor(adapter: EditorAdapter | null) {
  active = adapter
}

export function unregisterActiveEditor(adapter: EditorAdapter) {
  if (active === adapter) active = null
}

export function getActiveEditor(): EditorAdapter | null {
  return active
}
