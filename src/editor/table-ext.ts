import { EditorSelection, Prec, type EditorState, type Extension } from '@codemirror/state'
import { EditorView, keymap } from '@codemirror/view'
import { t } from '../i18n/index.svelte'
import {
  cellAt,
  cellRange,
  colCount,
  createTable,
  deleteRow,
  formatTable,
  htmlToTable,
  insertRow,
  isSeparator,
  parseTable,
  tsvToTable,
  type TableModel,
} from '../markdown/table'
import { openTableModal } from '../stores/tableModal.svelte'

export interface LocatedTable {
  first: number
  last: number
  table: TableModel
  row: number
  col: number
  onSeparator: boolean
}

export function locateTable(state: EditorState, pos = state.selection.main.head): LocatedTable | null {
  const doc = state.doc
  const line = doc.lineAt(pos)
  const isRow = (n: number) => {
    const text = doc.line(n).text
    return text.includes('|') && text.trim() !== ''
  }
  if (!isRow(line.number)) return null
  let first = line.number
  let last = line.number
  while (first > 1 && isRow(first - 1)) first--
  while (last < doc.lines && isRow(last + 1)) last++

  while (first < last && !isSeparator(doc.line(first + 1).text)) first++
  if (first >= last || line.number < first) return null

  const lines: string[] = []
  for (let n = first; n <= last; n++) lines.push(doc.line(n).text)
  const table = parseTable(lines)
  const idx = line.number - first
  return {
    first,
    last,
    table,
    row: idx === 0 ? 0 : Math.max(1, idx - 1),
    col: Math.min(cellAt(line.text, pos - line.from), colCount(table) - 1),
    onSeparator: idx === 1,
  }
}

export function writeTable(
  view: EditorView,
  loc: Pick<LocatedTable, 'first' | 'last'>,
  table: TableModel,
  row: number,
  col: number,
) {
  const lines = formatTable(table)
  const doc = view.state.doc
  const from = doc.line(loc.first).from
  const to = doc.line(loc.last).to
  const li = row === 0 ? 0 : row + 1
  let offset = 0
  for (let i = 0; i < li; i++) offset += lines[i].length + 1
  const [s, e] = cellRange(lines[li], col)
  view.dispatch({
    changes: { from, to, insert: lines.join('\n') },
    selection: EditorSelection.range(from + offset + s, from + offset + e),
    scrollIntoView: true,
    userEvent: 'input.table',
  })
}

function withTable(fn: (view: EditorView, loc: LocatedTable) => boolean) {
  return (view: EditorView) => {
    if (view.state.readOnly) return false
    const loc = locateTable(view.state)
    return loc ? fn(view, loc) : false
  }
}

const nextCell = withTable((view, loc) => {
  let { table, row, col } = loc
  if (loc.onSeparator) col = -1
  if (col + 1 < colCount(table)) {
    col++
  } else {
    row++
    col = 0
    if (row >= table.rows.length) table = insertRow(table, row)
  }
  writeTable(view, loc, table, row, col)
  return true
})

const prevCell = withTable((view, loc) => {
  let { row, col } = loc
  if (col > 0) {
    col--
  } else if (row > 0) {
    row = loc.onSeparator ? 0 : row - 1
    col = colCount(loc.table) - 1
  }
  writeTable(view, loc, loc.table, row, col)
  return true
})

const nextRow = withTable((view, loc) => {
  let { table, row } = loc
  const lastRow = row === table.rows.length - 1
  if (lastRow && row > 1 && table.rows[row].every((c) => !c.trim())) {
    table = deleteRow(table, row)
    const doc = view.state.doc
    const from = doc.line(loc.first).from
    const to = doc.line(loc.last).to
    const body = formatTable(table).join('\n')
    const nextBlank = loc.last < doc.lines && !doc.line(loc.last + 1).text.trim()
    const text = body + (nextBlank ? '\n' : '\n\n')
    view.dispatch({
      changes: { from, to, insert: text },
      selection: { anchor: from + text.length + (nextBlank ? 1 : 0) },
      scrollIntoView: true,
      userEvent: 'input.table',
    })
    return true
  }
  row = loc.onSeparator ? 1 : row + 1
  if (row >= table.rows.length) table = insertRow(table, row)
  writeTable(view, loc, table, row, loc.col)
  return true
})

export function defaultHeader(i: number): string {
  return `${t('table.header')}${i + 1}`
}

export function insertTable(view: EditorView, table: TableModel): void {
  if (view.state.readOnly) return
  const { state } = view
  const r = state.selection.main
  const line = state.doc.lineAt(r.from)
  const prefix = line.text.trim()
    ? '\n\n'
    : line.number > 1 && state.doc.line(line.number - 1).text.trim()
      ? '\n'
      : ''
  const insertAt = line.text.trim() ? line.to : r.from
  const lines = formatTable(table)
  const text = prefix + lines.join('\n') + '\n'
  const [s, e] = cellRange(lines[0], 0)
  const start = insertAt + prefix.length
  view.dispatch({
    changes: { from: insertAt, to: line.text.trim() ? line.to : r.to, insert: text },
    selection: EditorSelection.range(start + s, start + e),
    scrollIntoView: true,
    userEvent: 'input.table',
  })
  view.focus()
}

export async function editTableInModal(view: EditorView): Promise<void> {
  if (view.state.readOnly) return
  const loc = locateTable(view.state)
  const initial = loc ? loc.table : createTable(3, 3, defaultHeader)
  const result = await openTableModal(initial)
  if (!result) {
    view.focus()
    return
  }
  if (loc) {
    writeTable(view, loc, result, 0, 0)
  } else {
    insertTable(view, result)
  }
  view.focus()
}

export function tableExtension(): Extension[] {
  return [
    Prec.high(
      keymap.of([
        { key: 'Tab', run: nextCell },
        { key: 'Shift-Tab', run: prevCell },
        { key: 'Enter', run: nextRow },
      ]),
    ),
    EditorView.domEventHandlers({
      paste(e, view) {
        if (view.state.readOnly || !e.clipboardData) return false
        const html = e.clipboardData.getData('text/html')
        const plain = e.clipboardData.getData('text/plain')
        const tbl = (html && htmlToTable(html)) || (plain && tsvToTable(plain))
        if (!tbl) return false
        e.preventDefault()
        insertTable(view, tbl)
        return true
      },
    }),
  ]
}
