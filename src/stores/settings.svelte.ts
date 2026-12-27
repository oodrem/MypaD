export interface AppSettings {
  /** 한글·괄호 인접 시 `**텍스트(설명)**은` 강조가 풀리지 않도록 보정 (기본: 켜짐) */
  cjkFriendlyEmphasis: boolean
  /** 엔터 1번(단일 줄바꿈)을 뷰어에서 바로 줄바꿈(<br>)으로 표시 (기본: 꺼짐) */
  singleEnterLineBreak: boolean
  /** 코드 블록의 긴 줄을 가로 스크롤 대신 화면 폭에 맞춰 자동 줄바꿈 (기본: 켜짐) */
  wrapCodeBlocks: boolean
  /** 본문 폰트 크기 (px) */
  fontSize: number
  /** 읽기 영역 최대 폭 (px, null이면 전체 폭) */
  maxWidth: number | null
  /** 부드러운 전환/스크롤 애니메이션 */
  smoothMotion: boolean
}

const STORAGE_KEY = 'mypad.settings.v1'

const DEFAULTS: AppSettings = {
  cjkFriendlyEmphasis: true,
  singleEnterLineBreak: false,
  wrapCodeBlocks: true,
  fontSize: 15,
  maxWidth: 820,
  smoothMotion: true,
}

function loadSettings(): AppSettings {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<AppSettings>
      return {
        cjkFriendlyEmphasis: parsed.cjkFriendlyEmphasis ?? DEFAULTS.cjkFriendlyEmphasis,
        singleEnterLineBreak: parsed.singleEnterLineBreak ?? DEFAULTS.singleEnterLineBreak,
        wrapCodeBlocks: parsed.wrapCodeBlocks ?? DEFAULTS.wrapCodeBlocks,
        fontSize: typeof parsed.fontSize === 'number' ? parsed.fontSize : DEFAULTS.fontSize,
        maxWidth: parsed.maxWidth === null || typeof parsed.maxWidth === 'number' ? parsed.maxWidth : DEFAULTS.maxWidth,
        smoothMotion: parsed.smoothMotion ?? DEFAULTS.smoothMotion,
      }
    }
  } catch {
    // ignore storage errors
  }
  return { ...DEFAULTS }
}

export const settings = $state<AppSettings>(loadSettings())

export function saveSettings() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...settings }))
  } catch {
    // ignore
  }
}

export function toggleCjkFriendlyEmphasis() {
  settings.cjkFriendlyEmphasis = !settings.cjkFriendlyEmphasis
  saveSettings()
}

export function toggleSingleEnterLineBreak() {
  settings.singleEnterLineBreak = !settings.singleEnterLineBreak
  saveSettings()
}

export function toggleWrapCodeBlocks() {
  settings.wrapCodeBlocks = !settings.wrapCodeBlocks
  saveSettings()
}

export function setFontSize(size: number) {
  settings.fontSize = Math.min(24, Math.max(12, size))
  saveSettings()
}

export function setMaxWidth(width: number | null) {
  settings.maxWidth = width
  saveSettings()
}
