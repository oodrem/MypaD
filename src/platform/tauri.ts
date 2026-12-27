import { convertFileSrc, invoke } from '@tauri-apps/api/core'
import { listen } from '@tauri-apps/api/event'
import { getCurrentWindow } from '@tauri-apps/api/window'
import { open, save } from '@tauri-apps/plugin-dialog'
import type { Encoding, Eol, FilePayload, FolderEntry, Platform, SavePayload, SaveResult } from './types'

interface RustReadResult {
  path: string
  name: string
  text: string
  encoding: string
  bom: boolean
  eol: string
  lastModified: number
}

function toFilePayload(r: RustReadResult): FilePayload {
  const encoding: Encoding =
    r.encoding === 'utf-16le' || r.encoding === 'utf-16be' || r.encoding === 'euc-kr' ? r.encoding : 'utf-8'
  const eol: Eol = r.eol === '\r\n' ? '\r\n' : '\n'
  return {
    path: r.path,
    name: r.name,
    text: r.text,
    encoding,
    bom: r.bom,
    eol,
    lastModified: r.lastModified,
  }
}

export function createTauriPlatform(): Platform {
  const win = getCurrentWindow()

  return {
    isTauri: true,
    async showWindow() {
      await win.show()
    },
    async minimizeWindow() {
      await win.minimize()
    },
    async toggleMaximizeWindow() {
      await win.toggleMaximize()
      return win.isMaximized()
    },
    async closeWindow() {
      await win.close()
    },
    async startDraggingWindow() {
      await win.startDragging()
    },
    async isWindowMaximized() {
      return win.isMaximized()
    },
    async onWindowStateChange(cb) {
      let maximized = await win.isMaximized()
      let focused = await win.isFocused()
      cb({ maximized, focused })

      const unResize = await win.onResized(async () => {
        const next = await win.isMaximized()
        if (next !== maximized) {
          maximized = next
          cb({ maximized, focused })
        }
      })
      const unFocus = await win.onFocusChanged(({ payload }) => {
        focused = payload
        cb({ maximized, focused })
      })
      return () => {
        unResize()
        unFocus()
      }
    },
    async takeStartupFiles() {
      const paths = await invoke<string[]>('take_startup_files')
      const out: FilePayload[] = []
      for (const path of paths) {
        try {
          out.push(await this.readFile(path))
        } catch (err) {
          console.warn('시작 파일 열기 실패:', path, err)
        }
      }
      return out
    },
    async onExternalOpenFiles(cb) {
      const unlisten = await listen<string[]>('mypad://open-files', async (event) => {
        const out: FilePayload[] = []
        for (const path of event.payload) {
          try {
            out.push(await this.readFile(path))
          } catch (err) {
            console.warn('외부 파일 열기 실패:', path, err)
          }
        }
        if (out.length) cb(out)
      })
      return unlisten
    },
    async onFileDrop(cb, onHoverChange) {
      const unlisten = await win.onDragDropEvent(async (event) => {
        if (event.payload.type === 'enter' || event.payload.type === 'over') {
          onHoverChange?.(true)
        } else if (event.payload.type === 'leave') {
          onHoverChange?.(false)
        } else if (event.payload.type === 'drop') {
          onHoverChange?.(false)
          const out: FilePayload[] = []
          for (const path of event.payload.paths) {
            if (!/\.(md|markdown|mdown|mkd|txt)$/i.test(path)) continue
            try {
              out.push(await this.readFile(path))
            } catch (err) {
              console.warn('드롭 파일 열기 실패:', path, err)
            }
          }
          if (out.length) cb(out)
        }
      })
      return unlisten
    },
    async syncWatchedFiles(paths) {
      try {
        await invoke('sync_watched_files', { paths })
      } catch (err) {
        console.warn('파일 감시 동기화 실패:', err)
      }
    },
    async onFilesChanged(cb) {
      return listen<string[]>('mypad://files-changed', (event) => {
        if (event.payload?.length) cb(event.payload)
      })
    },
    async openFilesDialog() {
      const selected = await open({
        multiple: true,
        filters: [
          { name: 'Markdown', extensions: ['md', 'markdown', 'mdown', 'mkd', 'txt'] },
          { name: 'All Files', extensions: ['*'] },
        ],
      })
      if (!selected) return []
      const paths = Array.isArray(selected) ? selected : [selected]
      const out: FilePayload[] = []
      for (const path of paths) {
        out.push(await this.readFile(path))
      }
      return out
    },
    async openFolderDialog() {
      const selected = await open({ directory: true, multiple: false })
      if (!selected || Array.isArray(selected)) return null
      const entries = await invoke<FolderEntry[]>('scan_markdown_folder', { dir: selected })
      const name = selected.split(/[\\/]/).filter(Boolean).pop() ?? selected
      return { dir: selected, name, entries }
    },
    async scanFolder(dir) {
      return invoke<FolderEntry[]>('scan_markdown_folder', { dir })
    },
    async openDefaultAppsSettings() {
      await invoke('open_default_apps_settings')
    },
    async readFile(path) {
      const res = await invoke<RustReadResult>('read_text_file', { path })
      return toFilePayload(res)
    },
    async saveFile(payload: SavePayload) {
      return invoke<SaveResult>('write_text_file', { req: payload })
    },
    async saveFileAsDialog(defaultName, payload) {
      const target = await save({
        defaultPath: defaultName,
        filters: [
          { name: 'Markdown', extensions: ['md', 'markdown'] },
          { name: 'All Files', extensions: ['*'] },
        ],
      })
      if (!target) return null
      return this.saveFile({ ...payload, path: target })
    },
    resolveImageUrl(docPath, src) {
      if (!src || /^(https?:|data:|blob:|asset:|http:\/\/asset\.localhost)/i.test(src)) {
        return src
      }
      const decoded = (() => {
        try {
          return decodeURIComponent(src)
        } catch {
          return src
        }
      })()
      if (/^[a-zA-Z]:[\\/]/.test(decoded) || decoded.startsWith('\\\\')) {
        return convertFileSrc(decoded)
      }
      if (!docPath) return src
      const normalizedDoc = docPath.replace(/\//g, '\\')
      const lastSlash = normalizedDoc.lastIndexOf('\\')
      const baseDir = lastSlash >= 0 ? normalizedDoc.slice(0, lastSlash) : ''
      const parts = baseDir.split('\\').filter(Boolean)
      for (const seg of decoded.replace(/\\/g, '/').split('/')) {
        if (!seg || seg === '.') continue
        if (seg === '..') {
          if (parts.length > 1) parts.pop()
        } else {
          parts.push(seg)
        }
      }
      return convertFileSrc(parts.join('\\'))
    },
    async saveImageAsset(docPath, fileName, bytes) {
      if (!docPath) return null
      return invoke<string>('save_image_asset', {
        docPath,
        fileName,
        bytes: Array.from(bytes),
      })
    },
    async pickPdfSavePath(defaultName) {
      const pdfName = defaultName.replace(/\.(md|markdown|mdown|mkd|txt)$/i, '') + '.pdf'
      return save({
        defaultPath: pdfName,
        filters: [{ name: 'PDF Document', extensions: ['pdf'] }],
      })
    },
    async exportPdfToPath(path, opts) {
      await invoke('export_pdf', {
        req: {
          path,
          paperSize: opts.paperSize,
          landscape: opts.landscape,
          margin: opts.margin,
          printBackgrounds: true,
          headerFooter: opts.headerFooter,
        },
      })
    },
  }
}
