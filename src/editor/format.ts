import { EditorSelection, type ChangeSpec } from '@codemirror/state'
import type { EditorView } from '@codemirror/view'
import { t } from '../i18n/index.svelte'

export type WrapKind = 'bold' | 'italic' | 'strike' | 'code'
export type LineKind = 'h1' | 'h2' | 'h3' | 'h4' | 'h5' | 'h6' | 'p' | 'quote' | 'ul' | 'ol' | 'task'
export type CalloutKind = 'NOTE' | 'TIP' | 'IMPORTANT' | 'WARNING' | 'CAUTION'

const WRAP_MARKERS: Record<WrapKind, string> = {
  bold: '**',
  italic: '*',
  strike: '~~',
  code: '`',
}

function focusBack(view: EditorView): boolean {
  view.focus()
  return true
}

export function toggleWrapKind(view: EditorView, kind: WrapKind): boolean {
  return toggleWrap(view, WRAP_MARKERS[kind])
}

/** 선택 영역을 기호로 감싸거나(없으면 기호 사이로 이동) 이미 감싸져 있으면 해제 */
export function toggleWrap(view: EditorView, marker: string): boolean {
  if (view.state.readOnly) return false
  const { state } = view
  const m = marker.length
  view.dispatch(
    state.update(
      state.changeByRange((range) => {
        const before = state.sliceDoc(Math.max(0, range.from - m), range.from)
        const after = state.sliceDoc(range.to, Math.min(state.doc.length, range.to + m))
        if (before === marker && after === marker) {
          return {
            changes: [
              { from: range.from - m, to: range.from },
              { from: range.to, to: range.to + m },
            ],
            range: EditorSelection.range(range.from - m, range.to - m),
          }
        }
        const text = state.sliceDoc(range.from, range.to)
        if (text.length >= 2 * m && text.startsWith(marker) && text.endsWith(marker)) {
          return {
            changes: { from: range.from, to: range.to, insert: text.slice(m, -m) },
            range: EditorSelection.range(range.from, range.to - 2 * m),
          }
        }
        return {
          changes: { from: range.from, to: range.to, insert: marker + text + marker },
          range: EditorSelection.range(range.from + m, range.to + m),
        }
      }),
      { scrollIntoView: true, userEvent: 'input.format' },
    ),
  )
  return focusBack(view)
}

const LINE_PREFIX = /^(\s*)(#{1,6}\s+|>\s?|[-*+]\s+\[[ xX]\]\s+|[-*+]\s+|\d+[.)]\s+)?/

function hasLineKind(prefix: string, kind: LineKind): boolean {
  if (kind.startsWith('h')) return new RegExp(`^#{${kind[1]}}\\s`).test(prefix)
  if (kind === 'quote') return prefix.startsWith('>')
  if (kind === 'task') return /^[-*+]\s+\[/.test(prefix)
  if (kind === 'ul') return /^[-*+]\s/.test(prefix) && !prefix.includes('[')
  if (kind === 'ol') return /^\d/.test(prefix)
  return false
}

export function setLineKind(view: EditorView, kind: LineKind): boolean {
  if (view.state.readOnly) return false
  const { state } = view
  const lines = new Map<number, { from: number; text: string }>()
  for (const r of state.selection.ranges) {
    const startLine = state.doc.lineAt(r.from).number
    const endLine = state.doc.lineAt(r.to).number
    for (let n = startLine; n <= endLine; n++) {
      const line = state.doc.line(n)
      lines.set(n, { from: line.from, text: line.text })
    }
  }
  const targets = [...lines.values()].filter((l, _, all) => all.length === 1 || l.text.trim())
  const parsed = targets.map((l) => ({ ...l, m: LINE_PREFIX.exec(l.text)! }))
  const toggleOff = kind !== 'p' && parsed.every((p) => hasLineKind(p.m[2] ?? '', kind))

  const changes: ChangeSpec[] = parsed.map((p, i) => {
    const indent = p.m[1]
    const existing = p.m[2] ?? ''
    let insert = ''
    if (!toggleOff) {
      if (kind.startsWith('h')) insert = '#'.repeat(Number(kind[1])) + ' '
      else if (kind === 'quote') insert = '> '
      else if (kind === 'ul') insert = '- '
      else if (kind === 'ol') insert = `${i + 1}. `
      else if (kind === 'task') insert = '- [ ] '
    }
    return { from: p.from + indent.length, to: p.from + indent.length + existing.length, insert }
  })
  view.dispatch({ changes, scrollIntoView: true, userEvent: 'input.format' })
  return focusBack(view)
}

export function insertText(view: EditorView, text: string, select?: [number, number]): boolean {
  if (view.state.readOnly) return false
  const r = view.state.selection.main
  const sel = select ?? [text.length, text.length]
  view.dispatch({
    changes: { from: r.from, to: r.to, insert: text },
    selection: EditorSelection.range(r.from + sel[0], r.from + sel[1]),
    scrollIntoView: true,
    userEvent: 'input.format',
  })
  return focusBack(view)
}

export function insertBlock(view: EditorView, block: string, select?: [number, number]): boolean {
  if (view.state.readOnly) return false
  const { state } = view
  const r = state.selection.main
  const line = state.doc.lineAt(r.from)
  const atStart = r.from === line.from
  const prevBlank = line.number === 1 || !state.doc.line(line.number - 1).text.trim()
  const before = line.text.trim()
    ? atStart
      ? prevBlank
        ? ''
        : '\n'
      : '\n\n'
    : prevBlank
      ? ''
      : '\n'
  const text = before + block + '\n'
  const sel = select ?? [block.length, block.length]
  return insertText(view, text, [before.length + sel[0], before.length + sel[1]])
}

export function insertLink(view: EditorView, image = false): boolean {
  const sel = view.state.sliceDoc(view.state.selection.main.from, view.state.selection.main.to)
  const label = sel || t(image ? 'fmt.imageAlt' : 'fmt.linkText')
  const url = image ? 'image.png' : 'https://'
  const text = `${image ? '!' : ''}[${label}](${url})`
  const labelStart = image ? 2 : 1
  const urlStart = labelStart + label.length + 2
  return insertText(
    view,
    text,
    sel ? [urlStart, urlStart + url.length] : [labelStart, labelStart + label.length],
  )
}

export function insertCodeBlock(view: EditorView): boolean {
  const sel = view.state.sliceDoc(view.state.selection.main.from, view.state.selection.main.to)
  const block = '```\n' + sel + '\n```'
  return insertBlock(view, block, [3, 3])
}

export function insertCallout(view: EditorView, kind: CalloutKind): boolean {
  const sel = view.state.sliceDoc(view.state.selection.main.from, view.state.selection.main.to)
  const body = sel || t('fmt.calloutBody')
  const header = `> [!${kind}]\n> `
  const block = header + body
  return insertBlock(view, block, [header.length, block.length])
}

export function insertRule(view: EditorView): boolean {
  return insertBlock(view, '---')
}
