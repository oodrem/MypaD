import { autocompletion, closeBrackets, closeBracketsKeymap } from '@codemirror/autocomplete'
import { defaultKeymap, history, historyKeymap, indentWithTab } from '@codemirror/commands'
import { markdown, markdownLanguage } from '@codemirror/lang-markdown'
import {
  bracketMatching,
  HighlightStyle,
  indentOnInput,
  syntaxHighlighting,
} from '@codemirror/language'
import { languages } from '@codemirror/language-data'
import { highlightSelectionMatches, search, searchKeymap } from '@codemirror/search'
import { Compartment, EditorState, type Extension } from '@codemirror/state'
import {
  drawSelection,
  dropCursor,
  EditorView,
  highlightActiveLine,
  keymap,
  lineNumbers,
  type ViewUpdate,
} from '@codemirror/view'
import { tags as t } from '@lezer/highlight'
import { insertLink, toggleWrapKind } from './format'
import { slashSource } from './slash'
import { tableExtension } from './table-ext'

/** 탭별 EditorState 캐시 (탭 전환 시 커서·실행취소 기록 보존) */
export const editorStates = new Map<number, EditorState>()

export const readOnlyCompartment = new Compartment()

/** MypaD 용지 CSS 변수에 자동 연동되는 CodeMirror 6 테마 */
const mypadTheme = EditorView.theme({
  '&': {
    height: '100%',
    backgroundColor: 'transparent',
    color: 'var(--paper-fg)',
    fontFamily: 'var(--font-mono)',
    fontSize: '13.5px',
  },
  '.cm-scroller': {
    overflow: 'auto',
    fontFamily: 'var(--font-mono)',
    lineHeight: '1.72',
    padding: '18px 0 64px',
  },
  '.cm-content': {
    padding: '0 22px 0 12px',
    caretColor: 'var(--paper-accent)',
  },
  '.cm-line': {
    padding: '0 4px',
  },
  '.cm-gutters': {
    backgroundColor: 'transparent',
    color: 'var(--paper-fg-muted)',
    border: 'none',
    paddingLeft: '8px',
    opacity: '0.52',
    userSelect: 'none',
  },
  '.cm-activeLineGutter': {
    backgroundColor: 'transparent',
    color: 'var(--paper-fg)',
    fontWeight: '600',
  },
  '.cm-activeLine': {
    backgroundColor: 'color-mix(in srgb, var(--paper-subtle) 65%, transparent)',
    borderRadius: '3px',
  },
  '&.cm-focused': {
    outline: 'none',
  },
  '&.cm-focused .cm-cursor': {
    borderLeftColor: 'var(--paper-accent)',
    borderLeftWidth: '2px',
  },
  '&.cm-focused .cm-selectionBackground, .cm-selectionBackground, .cm-content ::selection': {
    backgroundColor: 'color-mix(in srgb, var(--legal-rule-blue) 26%, transparent) !important',
  },
  '.cm-panels': {
    backgroundColor: 'var(--paper-subtle)',
    color: 'var(--paper-fg)',
    borderColor: 'var(--paper-border)',
  },
  '.cm-panel.cm-search': {
    padding: '6px 10px',
    fontFamily: 'var(--font-ui)',
    fontSize: '12px',
  },
  '.cm-panel.cm-search input, .cm-panel.cm-search button': {
    borderRadius: '4px',
    border: '1px solid var(--paper-border)',
    backgroundColor: 'var(--paper-bg)',
    color: 'var(--paper-fg)',
    fontSize: '12px',
    padding: '2px 7px',
  },
  '.cm-panel.cm-search button[name="close"]': {
    border: 'none',
    backgroundColor: 'transparent',
    cursor: 'pointer',
  },
  '.cm-searchMatch': {
    backgroundColor: 'rgba(240, 180, 41, 0.35)',
    borderRadius: '2px',
  },
  '.cm-searchMatch.cm-searchMatch-selected': {
    backgroundColor: 'rgba(240, 140, 20, 0.55)',
  },
  '.cm-tooltip.cm-tooltip-autocomplete': {
    backgroundColor: 'var(--paper-bg)',
    color: 'var(--paper-fg)',
    border: '1px solid var(--paper-border)',
    borderRadius: '7px',
    boxShadow: '0 10px 26px rgba(10, 20, 40, 0.2)',
    overflow: 'hidden',
    fontFamily: 'var(--font-ui)',
    fontSize: '12px',
  },
  '.cm-tooltip.cm-tooltip-autocomplete > ul > li': {
    padding: '4px 10px',
  },
  '.cm-tooltip.cm-tooltip-autocomplete > ul > li[aria-selected]': {
    backgroundColor: 'var(--paper-subtle)',
    color: 'var(--paper-accent)',
    fontWeight: '600',
  },
  '.cm-completionDetail': {
    marginLeft: '10px',
    color: 'var(--paper-fg-muted)',
    fontStyle: 'normal',
  },
})

const mypadHighlight = HighlightStyle.define([
  { tag: t.heading1, color: 'var(--hl-heading)', fontWeight: '700', fontSize: '1.22em' },
  { tag: t.heading2, color: 'var(--hl-heading)', fontWeight: '700', fontSize: '1.12em' },
  { tag: [t.heading3, t.heading4, t.heading5, t.heading6], color: 'var(--hl-heading)', fontWeight: '700' },
  { tag: t.strong, fontWeight: '700', color: 'var(--paper-fg)' },
  { tag: t.emphasis, fontStyle: 'italic' },
  { tag: t.strikethrough, textDecoration: 'line-through', opacity: '0.68' },
  { tag: t.link, color: 'var(--paper-accent)', textDecoration: 'underline' },
  { tag: t.url, color: 'var(--paper-fg-muted)' },
  { tag: [t.monospace, t.processingInstruction], color: 'var(--hl-builtin)' },
  { tag: t.quote, color: 'var(--paper-fg-muted)', fontStyle: 'italic' },
  { tag: [t.meta, t.contentSeparator], color: 'var(--paper-fg-muted)' },
  { tag: t.keyword, color: 'var(--hl-keyword)' },
  { tag: t.string, color: 'var(--hl-string)' },
  { tag: [t.number, t.bool, t.atom], color: 'var(--hl-number)' },
  { tag: t.comment, color: 'var(--hl-comment)', fontStyle: 'italic' },
  { tag: [t.function(t.variableName), t.className, t.typeName], color: 'var(--hl-title)' },
])

/**
 * 목록/체크리스트에서 Enter 입력 시 다음 항목을 자동 생성하고,
 * 빈 항목에서 Enter 입력 시 목록 마커를 정리한다.
 */
function handleMarkdownEnter(view: EditorView): boolean {
  const { state } = view
  if (state.readOnly || state.selection.ranges.length !== 1) return false
  const range = state.selection.main
  if (!range.empty) return false

  const line = state.doc.lineAt(range.head)
  if (range.head !== line.to) return false

  // 체크리스트: `- [ ] `, `- [x] `
  const taskMatch = /^(\s*(?:>\s*)*)([-+*])\s+\[[ xX]\]\s(.*)$/.exec(line.text)
  if (taskMatch) {
    const [, indent, bullet, body] = taskMatch
    if (!body.trim()) {
      view.dispatch({ changes: { from: line.from, to: line.to, insert: '' } })
      return true
    }
    const insert = `\n${indent}${bullet} [ ] `
    view.dispatch({
      changes: { from: range.head, insert },
      selection: { anchor: range.head + insert.length },
    })
    return true
  }

  // 글머리 목록: `- `, `* `, `+ `
  const ulMatch = /^(\s*(?:>\s*)*)([-+*])\s(.*)$/.exec(line.text)
  if (ulMatch) {
    const [, indent, bullet, body] = ulMatch
    if (!body.trim()) {
      view.dispatch({ changes: { from: line.from, to: line.to, insert: '' } })
      return true
    }
    const insert = `\n${indent}${bullet} `
    view.dispatch({
      changes: { from: range.head, insert },
      selection: { anchor: range.head + insert.length },
    })
    return true
  }

  // 번호 목록: `1. `, `2) `
  const olMatch = /^(\s*(?:>\s*)*)(\d+)([.)])\s(.*)$/.exec(line.text)
  if (olMatch) {
    const [, indent, numStr, sep, body] = olMatch
    if (!body.trim()) {
      view.dispatch({ changes: { from: line.from, to: line.to, insert: '' } })
      return true
    }
    const nextNum = Number(numStr) + 1
    const insert = `\n${indent}${nextNum}${sep} `
    view.dispatch({
      changes: { from: range.head, insert },
      selection: { anchor: range.head + insert.length },
    })
    return true
  }

  return false
}

export function createEditorExtensions(opts: {
  readOnly: boolean
  onChange: (text: string) => void
}): Extension[] {
  return [
    lineNumbers(),
    highlightActiveLine(),
    history(),
    drawSelection(),
    dropCursor(),
    indentOnInput(),
    bracketMatching(),
    closeBrackets(),
    autocompletion({ override: [slashSource], icons: false }),
    highlightSelectionMatches(),
    search({ top: true }),
    EditorView.lineWrapping,
    markdown({ base: markdownLanguage, codeLanguages: languages }),
    syntaxHighlighting(mypadHighlight),
    mypadTheme,
    ...tableExtension(),
    readOnlyCompartment.of([
      EditorState.readOnly.of(opts.readOnly),
      EditorView.editable.of(!opts.readOnly),
    ]),
    keymap.of([
      { key: 'Mod-b', run: (v) => toggleWrapKind(v, 'bold') },
      { key: 'Mod-i', run: (v) => toggleWrapKind(v, 'italic') },
      { key: 'Mod-Shift-x', run: (v) => toggleWrapKind(v, 'strike') },
      { key: 'Mod-`', run: (v) => toggleWrapKind(v, 'code') },
      { key: 'Mod-k', run: (v) => insertLink(v, false) },
      { key: 'Enter', run: handleMarkdownEnter },
      indentWithTab,
      ...closeBracketsKeymap,
      ...defaultKeymap,
      ...searchKeymap,
      ...historyKeymap,
    ]),
    EditorView.updateListener.of((update: ViewUpdate) => {
      if (update.docChanged) {
        opts.onChange(update.state.doc.toString())
      }
    }),
  ]
}

/** 현재 스크롤 최상단에 보이는 원문 0-based 실수 줄 번호를 계산한다. */
export function getEditorTopLine(view: EditorView): number {
  const scrollTop = view.scrollDOM.scrollTop
  if (scrollTop <= 0) return 0
  const block = view.lineBlockAtHeight(scrollTop)
  const line = view.state.doc.lineAt(block.from)
  const frac = block.height > 0 ? Math.min(1, Math.max(0, (scrollTop - block.top) / block.height)) : 0
  return line.number - 1 + frac
}

/** 지정한 0-based 실수 줄 번호로 에디터 스크롤을 이동한다. */
export function scrollEditorToLine(view: EditorView, targetLine: number): void {
  const total = view.state.doc.lines
  if (total <= 0) return
  const clamped = Math.max(0, Math.min(total - 1, targetLine))
  const whole = Math.floor(clamped)
  const frac = clamped - whole
  const line = view.state.doc.line(whole + 1)
  const block = view.lineBlockAt(line.from)
  view.scrollDOM.scrollTop = Math.max(0, block.top + frac * block.height)
}
