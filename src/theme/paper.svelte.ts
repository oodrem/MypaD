export type PaperPresetId = 'white' | 'yellow' | 'sky' | 'mint' | 'sepia' | 'slate' | 'custom'

export interface PaperTheme {
  preset: PaperPresetId
  customBg?: string
}

export interface PaperPresetMeta {
  id: Exclude<PaperPresetId, 'custom'>
  swatch: string
  dark: boolean
}

export const PAPER_PRESETS: PaperPresetMeta[] = [
  { id: 'white', swatch: '#FFFFFF', dark: false },
  { id: 'yellow', swatch: '#FDF6D8', dark: false },
  { id: 'sky', swatch: '#EDF6FC', dark: false },
  { id: 'mint', swatch: '#EFF9F3', dark: false },
  { id: 'sepia', swatch: '#F8F2E7', dark: false },
  { id: 'slate', swatch: '#181C24', dark: true },
]

const STORAGE_KEY = 'mypad.paperTheme.v1'

function loadSavedTheme(): PaperTheme {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PaperTheme>
      if (parsed.preset) {
        return { preset: parsed.preset, customBg: parsed.customBg ?? '#FFFDF5' }
      }
    }
  } catch {
    // ignore storage errors
  }
  return { preset: 'yellow', customBg: '#FFFDF5' }
}

/** Hex 색상 휘도를 계산해 다크/라이트 여부와 대비가 맞는 파생 CSS 변수를 생성한다. */
export function computeCustomPaperStyle(hex: string): string {
  const clean = /^#[0-9a-fA-F]{6}$/.test(hex) ? hex : '#FFFFFF'
  const r = parseInt(clean.slice(1, 3), 16)
  const g = parseInt(clean.slice(3, 5), 16)
  const b = parseInt(clean.slice(5, 7), 16)
  // WCAG 상대 휘도 근사
  const luma = (0.299 * r + 0.587 * g + 0.114 * b) / 255
  const isDark = luma < 0.48
  const mixTarget = isDark ? '#ffffff' : '#000000'

  return [
    `--paper-bg: ${clean}`,
    `--paper-subtle: color-mix(in srgb, ${clean} 92%, ${mixTarget})`,
    `--paper-hover: color-mix(in srgb, ${clean} 85%, ${mixTarget})`,
    `--paper-border: color-mix(in srgb, ${clean} 78%, ${mixTarget})`,
    `--paper-code-bg: color-mix(in srgb, ${clean} 93%, ${mixTarget})`,
    `--paper-fg: ${isDark ? '#E8EEF5' : '#1E2329'}`,
    `--paper-fg-muted: ${isDark ? '#9BA8BA' : '#5A6572'}`,
    `--paper-accent: ${isDark ? '#76B1FF' : '#1B4D8F'}`,
    `--margin-line: ${isDark ? 'rgba(235, 98, 98, 0.48)' : 'rgba(208, 68, 68, 0.58)'}`,
    `--margin-line-active: ${isDark ? 'rgba(245, 110, 110, 0.9)' : 'rgba(208, 52, 52, 0.94)'}`,
    `--ruled-line-color: ${isDark ? 'rgba(110, 168, 232, 0.17)' : 'rgba(90, 155, 213, 0.26)'}`,
    `--hl-heading: ${isDark ? '#8bc1ff' : '#1b2a4a'}`,
    `--hl-keyword: ${isDark ? '#ff7b72' : '#c62839'}`,
    `--hl-string: ${isDark ? '#a5d6ff' : '#0f4c81'}`,
    `--hl-number: ${isDark ? '#79c0ff' : '#0c5aa6'}`,
    `--hl-comment: ${isDark ? '#8b949e' : '#6e7781'}`,
    `--hl-title: ${isDark ? '#d2a8ff' : '#6f42c1'}`,
    `--hl-builtin: ${isDark ? '#7ee787' : '#186448'}`,
  ].join('; ')
}

export const paperState = $state<PaperTheme>(loadSavedTheme())

export function setGlobalPaper(preset: PaperPresetId, customBg?: string) {
  paperState.preset = preset
  if (customBg) paperState.customBg = customBg
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ preset: paperState.preset, customBg: paperState.customBg }))
  } catch {
    // ignore
  }
}

export function resolvePaperAttrs(theme: PaperTheme): { dataPaper: string; inlineStyle: string } {
  if (theme.preset === 'custom') {
    return {
      dataPaper: 'custom',
      inlineStyle: computeCustomPaperStyle(theme.customBg ?? '#FFFDF5'),
    }
  }
  return { dataPaper: theme.preset, inlineStyle: '' }
}
