<script lang="ts">
  import { EditorState } from '@codemirror/state'
  import { EditorView } from '@codemirror/view'
  import { onDestroy, onMount } from 'svelte'
  import {
    registerActiveEditor,
    unregisterActiveEditor,
    type EditorAdapter,
  } from '../editor/adapter.svelte'
  import {
    createEditorExtensions,
    editorStates,
    getEditorTopLine,
    readOnlyCompartment,
    scrollEditorToLine,
  } from '../editor/cm-setup'
  import { minimalDiff } from '../editor/diff'
  import {
    insertCallout,
    insertCodeBlock,
    insertLink,
    insertRule,
    insertText,
    setLineKind,
    toggleWrapKind,
  } from '../editor/format'
  import { defaultHeader, editTableInModal, insertTable } from '../editor/table-ext'
  import { createTable } from '../markdown/table'
  import type { Platform } from '../platform'
  import { settings } from '../stores/settings.svelte'
  import type { DocumentModel, TabModel } from '../stores/workspace.svelte'

  let {
    doc,
    tab,
    platform,
    focused = true,
    onScrollLine,
    syncLine = null,
  }: {
    doc: DocumentModel
    tab: TabModel
    platform: Platform
    focused?: boolean
    onScrollLine?: (line: number) => void
    syncLine?: { line: number; seq: number } | null
  } = $props()

  let hostEl = $state<HTMLDivElement>()
  let view: EditorView | undefined
  let adapter: EditorAdapter | undefined
  let ignoreScrollUntil = 0
  let scrollRaf = 0

  function makeAdapter(v: EditorView): EditorAdapter {
    return {
      kind: 'raw',
      wrap: (kind) => toggleWrapKind(v, kind),
      line: (kind) => setLineKind(v, kind),
      link: () => insertLink(v, false),
      image: () => insertLink(v, true),
      codeBlock: () => insertCodeBlock(v),
      callout: (kind) => insertCallout(v, kind),
      hr: () => insertRule(v),
      insertTable: (rows, cols) => insertTable(v, createTable(rows, cols, defaultHeader)),
      openTableEditor: () => {
        void editTableInModal(v)
      },
      insertSnippet: (text) => insertText(v, text),
    }
  }

  onMount(() => {
    if (!hostEl) return

    const extensions = createEditorExtensions({
      readOnly: tab.mode === 'read',
      onChange: (nextText) => {
        if (doc.text !== nextText) {
          doc.text = nextText
        }
      },
    })

    const cached = editorStates.get(tab.key)
    let state: EditorState
    if (cached && cached.doc.toString() === doc.text) {
      state = cached
    } else {
      state = EditorState.create({ doc: doc.text, extensions })
    }

    view = new EditorView({ state, parent: hostEl })
    adapter = makeAdapter(view)
    if (focused) registerActiveEditor(adapter)

    view.dispatch({
      effects: readOnlyCompartment.reconfigure([
        EditorState.readOnly.of(tab.mode === 'read'),
        EditorView.editable.of(tab.mode !== 'read'),
      ]),
    })

    if (tab.topLine > 0) {
      requestAnimationFrame(() => {
        if (!view) return
        ignoreScrollUntil = performance.now() + 120
        scrollEditorToLine(view, tab.topLine)
      })
    }

    const handleScroll = () => {
      if (!view) return
      if (performance.now() < ignoreScrollUntil) return
      cancelAnimationFrame(scrollRaf)
      scrollRaf = requestAnimationFrame(() => {
        if (!view) return
        const line = getEditorTopLine(view)
        tab.topLine = line
        onScrollLine?.(line)
      })
    }

    const handleFocusIn = () => {
      if (adapter) registerActiveEditor(adapter)
    }

    const handlePaste = async (e: ClipboardEvent) => {
      if (!view || view.state.readOnly || !e.clipboardData) return
      const imgItem = Array.from(e.clipboardData.items).find((it) => it.type.startsWith('image/'))
      if (!imgItem) return
      const file = imgItem.getAsFile()
      if (!file) return
      e.preventDefault()
      const ext = file.type.split('/')[1]?.replace('jpeg', 'jpg') || 'png'
      const name = `img-${Date.now()}.${ext}`
      const bytes = new Uint8Array(await file.arrayBuffer())
      const rel = await platform.saveImageAsset(doc.path, name, bytes)
      if (rel) insertText(view, `![](${rel})`)
    }

    view.scrollDOM.addEventListener('scroll', handleScroll, { passive: true })
    hostEl.addEventListener('focusin', handleFocusIn)
    hostEl.addEventListener('paste', handlePaste)

    return () => {
      cancelAnimationFrame(scrollRaf)
      view?.scrollDOM.removeEventListener('scroll', handleScroll)
      hostEl?.removeEventListener('focusin', handleFocusIn)
      hostEl?.removeEventListener('paste', handlePaste)
    }
  })

  $effect(() => {
    if (focused && adapter) registerActiveEditor(adapter)
  })

  $effect(() => {
    const readOnly = tab.mode === 'read'
    if (!view) return
    view.dispatch({
      effects: readOnlyCompartment.reconfigure([
        EditorState.readOnly.of(readOnly),
        EditorView.editable.of(!readOnly),
      ]),
    })
  })

  $effect(() => {
    const externalText = doc.text
    if (!view) return
    const currentText = view.state.doc.toString()
    const diff = minimalDiff(currentText, externalText)
    if (diff) {
      view.dispatch({ changes: diff })
    }
  })

  let lastSyncSeq = 0
  $effect(() => {
    if (!syncLine || syncLine.seq === lastSyncSeq || !view) return
    lastSyncSeq = syncLine.seq
    ignoreScrollUntil = performance.now() + 100
    scrollEditorToLine(view, syncLine.line)
  })

  onDestroy(() => {
    if (adapter) unregisterActiveEditor(adapter)
    if (view) {
      editorStates.set(tab.key, view.state)
      view.destroy()
      view = undefined
    }
  })
</script>

<div
  class="cm-host"
  class:readonly={tab.mode === 'read'}
  style:--cm-font-size="{Math.max(12, settings.fontSize - 1)}px"
  bind:this={hostEl}
></div>

<style>
  .cm-host {
    width: 100%;
    height: 100%;
    min-width: 0;
    min-height: 0;
    overflow: hidden;
  }

  .cm-host :global(.cm-editor) {
    font-size: var(--cm-font-size, 13.5px);
  }

  .cm-host.readonly :global(.cm-activeLine) {
    background-color: transparent;
  }
</style>
