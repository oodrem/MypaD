export type Encoding = 'utf-8' | 'utf-16le' | 'utf-16be' | 'euc-kr'
export type Eol = '\n' | '\r\n'

export interface FilePayload {
  path: string | null
  name: string
  text: string
  encoding: Encoding
  bom: boolean
  eol: Eol
  lastModified: number
}

export interface SavePayload {
  path: string
  text: string
  encoding: Encoding
  bom: boolean
  eol: Eol
}

export interface SaveResult {
  path: string
  name: string
  lastModified: number
}

export interface FolderEntry {
  name: string
  path: string
  isDir: boolean
  children: FolderEntry[]
}

export interface PdfExportOptions {
  paperSize: 'a4' | 'letter'
  landscape: boolean
  margin: 'narrow' | 'normal' | 'wide'
  keepPaperColor: boolean
  headerFooter: boolean
}

export interface Platform {
  readonly isTauri: boolean
  showWindow(): Promise<void>
  minimizeWindow(): Promise<void>
  toggleMaximizeWindow(): Promise<boolean>
  closeWindow(): Promise<void>
  startDraggingWindow(): Promise<void>
  isWindowMaximized(): Promise<boolean>
  onWindowStateChange(cb: (state: { maximized: boolean; focused: boolean }) => void): Promise<() => void>
  takeStartupFiles(): Promise<FilePayload[]>
  onExternalOpenFiles(cb: (files: FilePayload[]) => void): Promise<() => void>
  onFileDrop(
    cb: (files: FilePayload[]) => void,
    onHoverChange?: (hovering: boolean) => void,
  ): Promise<() => void>
  syncWatchedFiles(paths: string[]): Promise<void>
  onFilesChanged(cb: (paths: string[]) => void): Promise<() => void>
  openFilesDialog(): Promise<FilePayload[]>
  openFolderDialog(): Promise<{ dir: string; name: string; entries: FolderEntry[] } | null>
  scanFolder(dir: string): Promise<FolderEntry[]>
  openDefaultAppsSettings(): Promise<void>
  readFile(path: string): Promise<FilePayload>
  saveFile(payload: SavePayload): Promise<SaveResult>
  saveFileAsDialog(defaultName: string, payload: Omit<SavePayload, 'path'>): Promise<SaveResult | null>
  resolveImageUrl(docPath: string | null, src: string): string
  saveImageAsset(docPath: string | null, fileName: string, bytes: Uint8Array): Promise<string | null>
  pickPdfSavePath(defaultName: string): Promise<string | null>
  exportPdfToPath(path: string, opts: PdfExportOptions): Promise<void>
}
