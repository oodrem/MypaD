import {
  Editor,
  defaultValueCtx,
  editorViewCtx,
  editorViewOptionsCtx,
  remarkStringifyOptionsCtx,
  rootCtx,
  serializerCtx,
} from '@milkdown/kit/core'
import { clipboard } from '@milkdown/kit/plugin/clipboard'
import { history } from '@milkdown/kit/plugin/history'
import {
  commonmark,
  createCodeBlockCommand,
  imageSchema,
  insertHrCommand,
  insertImageCommand,
  toggleEmphasisCommand,
  toggleInlineCodeCommand,
  toggleLinkCommand,
  toggleStrongCommand,
  turnIntoTextCommand,
  wrapInBlockquoteCommand,
  wrapInBulletListCommand,
  wrapInHeadingCommand,
  wrapInOrderedListCommand,
} from '@milkdown/kit/preset/commonmark'
import { gfm, insertTableCommand, toggleStrikethroughCommand } from '@milkdown/kit/preset/gfm'
import { Plugin } from '@milkdown/kit/prose/state'
import { $prose, $view, callCommand, insert, replaceAll } from '@milkdown/kit/utils'
import { t } from '../i18n/index.svelte'
import type { EditorAdapter } from './adapter.svelte'
import type { CalloutKind, LineKind, WrapKind } from './format'
import { mergeBlocks, sourceBlocks, type SourceBlocks } from './merge'

export interface WysiwygOptions {
  root: HTMLElement
  markdown: string
  resolveImage: (src: string) => string
  onChange: (markdown: string) => void
}

export interface WysiwygHandle {
  adapter: EditorAdapter
  setMarkdown: (markdown: string) => void
  destroy: () => void
  readonly lockedByRefLinks: boolean
}

const REF_DEFINITION = /^ {0,3}\[(?!\^)[^\]]+\]:\s*\S/m

function styleFrom(md: string) {
  const bullet = (/^\s*([-*+])\s+(?!\[[ xX]\]\s*$)/m.exec(md)?.[1] ?? '-') as '-' | '*' | '+'
  const underscoreEm = /(^|[^\w_])_[^_\s][^_\n]*_(?![\w_])/m.test(md)
  const starEm = /(^|[^*])\*[^*\s][^*\n]*\*(?!\*)/m.test(md)
  const rule = (/^ {0,3}([-*_])(?:[ \t]*\1){2,}[ \t]*$/m.exec(md)?.[1] ?? '-') as '-' | '*' | '_'
  return {
    bullet,
    emphasis: (underscoreEm && !starEm ? '_' : '*') as '_' | '*',
    strong: (/__[^_\n]+__/.test(md) && !/\*\*[^*\n]+\*\*/.test(md) ? '_' : '*') as '_' | '*',
    fence: (/^ {0,3}~~~/m.test(md) && !/^ {0,3}```/m.test(md) ? '~' : '`') as '~' | '`',
    rule,
    listItemIndent: 'one' as const,
  }
}

export async function createWysiwyg(opts: WysiwygOptions): Promise<WysiwygHandle> {
  const lockedByRefLinks = REF_DEFINITION.test(opts.markdown)
  let original = opts.markdown
  let source: SourceBlocks = sourceBlocks(original)
  let baseline: string[] = []
  let suppress = false
  let timer: ReturnType<typeof setTimeout> | undefined

  const changeWatcher = $prose(
    () =>
      new Plugin({
        view: () => ({
          update(view, prev) {
            if (suppress || view.state.doc.eq(prev.doc)) return
            clearTimeout(timer)
            timer = setTimeout(emit, 120)
          },
        }),
      }),
  )

  const imageView = $view(imageSchema.node, () => (node) => {
    const img = document.createElement('img')
    img.alt = node.attrs.alt ?? ''
    if (node.attrs.title) img.title = node.attrs.title
    const src: string = node.attrs.src ?? ''
    img.src = opts.resolveImage(src)
    return { dom: img, ignoreMutation: () => true }
  })

  const editor = await Editor.make()
    .config((ctx) => {
      ctx.set(rootCtx, opts.root)
      ctx.set(defaultValueCtx, opts.markdown)
      ctx.update(remarkStringifyOptionsCtx, (prev) => ({ ...prev, ...styleFrom(opts.markdown) }))
      if (lockedByRefLinks) {
        ctx.update(editorViewOptionsCtx, (prev) => ({ ...prev, editable: () => false }))
      }
    })
    .use(commonmark)
    .use(gfm)
    .use(history)
    .use(clipboard)
    .use(changeWatcher)
    .use(imageView)
    .create()

  const serializeAll = () =>
    editor.action((ctx) => {
      const md = ctx.get(serializerCtx)(ctx.get(editorViewCtx).state.doc)
      return original.endsWith('\n') ? md.replace(/\n*$/, '\n') : md.replace(/\n+$/, '')
    })

  const serializeBlocks = () =>
    editor.action((ctx) => {
      const serializer = ctx.get(serializerCtx)
      const doc = ctx.get(editorViewCtx).state.doc
      const out: string[] = []
      doc.forEach((node) => out.push(serializer(doc.type.create(null, node)).replace(/\n+$/, '')))
      return out
    })

  baseline = serializeBlocks()

  function emit() {
    const merged = mergeBlocks(source, baseline, serializeBlocks()) ?? serializeAll()
    if (merged !== original) {
      original = merged
      source = sourceBlocks(original)
      baseline = serializeBlocks()
      opts.onChange(merged)
    }
  }

  const focusEditor = () => editor.action((ctx) => ctx.get(editorViewCtx).focus())

  const adapter: EditorAdapter = {
    kind: 'wysiwyg',
    wrap(kind: WrapKind) {
      if (lockedByRefLinks) return
      if (kind === 'bold') editor.action(callCommand(toggleStrongCommand.key))
      else if (kind === 'italic') editor.action(callCommand(toggleEmphasisCommand.key))
      else if (kind === 'strike') editor.action(callCommand(toggleStrikethroughCommand.key))
      else if (kind === 'code') editor.action(callCommand(toggleInlineCodeCommand.key))
      focusEditor()
    },
    line(kind: LineKind) {
      if (lockedByRefLinks) return
      if (kind.startsWith('h')) {
        editor.action(callCommand(wrapInHeadingCommand.key, Number(kind[1])))
      } else if (kind === 'p') {
        editor.action(callCommand(turnIntoTextCommand.key))
      } else if (kind === 'quote') {
        editor.action(callCommand(wrapInBlockquoteCommand.key))
      } else if (kind === 'ul') {
        editor.action(callCommand(wrapInBulletListCommand.key))
      } else if (kind === 'ol') {
        editor.action(callCommand(wrapInOrderedListCommand.key))
      } else if (kind === 'task') {
        editor.action(insert('- [ ] '))
      }
      focusEditor()
    },
    link() {
      if (lockedByRefLinks) return
      editor.action(callCommand(toggleLinkCommand.key, { href: 'https://' }))
      focusEditor()
    },
    image() {
      if (lockedByRefLinks) return
      editor.action(callCommand(insertImageCommand.key, { src: 'image.png', alt: t('fmt.imageAlt') }))
      focusEditor()
    },
    codeBlock() {
      if (lockedByRefLinks) return
      editor.action(callCommand(createCodeBlockCommand.key))
      focusEditor()
    },
    callout(kind: CalloutKind) {
      if (lockedByRefLinks) return
      editor.action(insert(`> [!${kind}]\n> ${t('fmt.calloutBody')}\n`))
      focusEditor()
    },
    hr() {
      if (lockedByRefLinks) return
      editor.action(callCommand(insertHrCommand.key))
      focusEditor()
    },
    insertTable(rows: number, cols: number) {
      if (lockedByRefLinks) return
      editor.action(callCommand(insertTableCommand.key, { row: rows, col: cols }))
      focusEditor()
    },
    openTableEditor() {
      if (lockedByRefLinks) return
      editor.action(callCommand(insertTableCommand.key, { row: 3, col: 3 }))
      focusEditor()
    },
    insertSnippet(text: string) {
      if (lockedByRefLinks) return
      editor.action(insert(text))
      focusEditor()
    },
  }

  return {
    adapter,
    lockedByRefLinks,
    setMarkdown(nextMd: string) {
      if (nextMd === original) return
      clearTimeout(timer)
      original = nextMd
      source = sourceBlocks(original)
      suppress = true
      editor.action(replaceAll(nextMd))
      baseline = serializeBlocks()
      suppress = false
    },
    destroy() {
      clearTimeout(timer)
      void editor.destroy()
    },
  }
}
