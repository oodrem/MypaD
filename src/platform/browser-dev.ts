import type { FilePayload, Platform } from './types'

/** Vite 브라우저 개발 및 단위 테스트용 경량 플랫폼 어댑터 */
export function createBrowserDevPlatform(): Platform {
  let maximized = false
  return {
    isTauri: false,
    async showWindow() {},
    async minimizeWindow() {},
    async toggleMaximizeWindow() {
      maximized = !maximized
      return maximized
    },
    async closeWindow() {},
    async startDraggingWindow() {},
    async isWindowMaximized() {
      return maximized
    },
    async onWindowStateChange(cb) {
      const emit = () => cb({ maximized, focused: document.hasFocus() })
      const onFocus = () => cb({ maximized, focused: true })
      const onBlur = () => cb({ maximized, focused: false })
      window.addEventListener('focus', onFocus)
      window.addEventListener('blur', onBlur)
      emit()
      return () => {
        window.removeEventListener('focus', onFocus)
        window.removeEventListener('blur', onBlur)
      }
    },
    async takeStartupFiles() {
      return []
    },
    async onExternalOpenFiles() {
      return () => {}
    },
    async onFileDrop(cb, onHoverChange) {
      let depth = 0
      const onDragEnter = (e: DragEvent) => {
        e.preventDefault()
        if (++depth === 1) onHoverChange?.(true)
      }
      const onDragOver = (e: DragEvent) => {
        e.preventDefault()
      }
      const onDragLeave = () => {
        if (--depth <= 0) {
          depth = 0
          onHoverChange?.(false)
        }
      }
      const onDrop = async (e: DragEvent) => {
        e.preventDefault()
        depth = 0
        onHoverChange?.(false)
        const files = Array.from(e.dataTransfer?.files ?? [])
        const out: FilePayload[] = []
        for (const f of files) {
          if (!/\.(md|markdown|mdown|mkd|txt)$/i.test(f.name)) continue
          const raw = await f.text()
          out.push({
            path: null,
            name: f.name,
            text: raw.replace(/\r\n/g, '\n'),
            encoding: 'utf-8',
            bom: false,
            eol: raw.includes('\r\n') ? '\r\n' : '\n',
            lastModified: f.lastModified,
          })
        }
        if (out.length) cb(out)
      }
      window.addEventListener('dragenter', onDragEnter)
      window.addEventListener('dragover', onDragOver)
      window.addEventListener('dragleave', onDragLeave)
      window.addEventListener('drop', onDrop)
      return () => {
        window.removeEventListener('dragenter', onDragEnter)
        window.removeEventListener('dragover', onDragOver)
        window.removeEventListener('dragleave', onDragLeave)
        window.removeEventListener('drop', onDrop)
      }
    },
    async syncWatchedFiles() {},
    async onFilesChanged() {
      return () => {}
    },
    async openFilesDialog(): Promise<FilePayload[]> {
      return new Promise((resolve) => {
        const input = document.createElement('input')
        input.type = 'file'
        input.multiple = true
        input.accept = '.md,.markdown,.mdown,.mkd,.txt,text/markdown,text/plain'
        input.onchange = async () => {
          const list = Array.from(input.files ?? [])
          const out: FilePayload[] = []
          for (const f of list) {
            const raw = await f.text()
            const eol = raw.includes('\r\n') ? '\r\n' : '\n'
            out.push({
              path: null,
              name: f.name,
              text: raw.replace(/\r\n/g, '\n'),
              encoding: 'utf-8',
              bom: false,
              eol,
              lastModified: f.lastModified,
            })
          }
          resolve(out)
        }
        input.click()
      })
    },
    async openFolderDialog() {
      return null
    },
    async scanFolder() {
      return []
    },
    async openDefaultAppsSettings() {},
    async readFile() {
      throw new Error('Browser dev adapter cannot read arbitrary paths')
    },
    async saveFile(payload) {
      return {
        path: payload.path,
        name: payload.path.split(/[\\/]/).pop() ?? 'untitled.md',
        lastModified: Date.now(),
      }
    },
    async saveFileAsDialog(defaultName, payload) {
      const blob = new Blob([payload.text], { type: 'text/markdown;charset=utf-8' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = defaultName
      a.click()
      URL.revokeObjectURL(url)
      return { path: defaultName, name: defaultName, lastModified: Date.now() }
    },
    resolveImageUrl(_docPath, src) {
      return src
    },
    async saveImageAsset(_docPath, _fileName, bytes) {
      const copy = new Uint8Array(bytes.byteLength)
      copy.set(bytes)
      const blob = new Blob([copy], { type: 'image/png' })
      return URL.createObjectURL(blob)
    },
    async pickPdfSavePath(defaultName) {
      return defaultName.replace(/\.(md|markdown|mdown|mkd|txt)$/i, '') + '.pdf'
    },
    async exportPdfToPath() {
      window.print()
    },
  }
}
