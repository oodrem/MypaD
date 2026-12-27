export interface RecentFileEntry {
  path: string
  name: string
  openedAt: number
}

const STORAGE_KEY = 'mypad.recentFiles.v1'
const MAX_RECENT = 12

function loadRecent(): RecentFileEntry[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) {
      const parsed = JSON.parse(raw) as RecentFileEntry[]
      if (Array.isArray(parsed)) return parsed.slice(0, MAX_RECENT)
    }
  } catch {
    // ignore
  }
  return []
}

function saveRecent(list: RecentFileEntry[]) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(list))
  } catch {
    // ignore
  }
}

export const recentState = $state<{ items: RecentFileEntry[] }>({
  items: loadRecent(),
})

export function addRecentFile(path: string, name: string) {
  const norm = path.toLowerCase()
  const filtered = recentState.items.filter((x) => x.path.toLowerCase() !== norm)
  recentState.items = [{ path, name, openedAt: Date.now() }, ...filtered].slice(0, MAX_RECENT)
  saveRecent(recentState.items)
}

export function clearRecentFiles() {
  recentState.items = []
  saveRecent([])
}
