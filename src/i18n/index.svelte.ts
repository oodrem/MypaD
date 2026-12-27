import en from './en.json'
import ko from './ko.json'

export type Lang = 'ko' | 'en'
type Dict = typeof ko
export type MessageKey = keyof Dict

const DICTS: Record<Lang, Dict> = { ko, en }
const STORAGE_KEY = 'mypad.lang.v1'

function detectLang(): Lang {
  try {
    const saved = localStorage.getItem(STORAGE_KEY)
    if (saved === 'ko' || saved === 'en') return saved
  } catch {
    // ignore
  }
  return navigator.language.toLowerCase().startsWith('ko') ? 'ko' : 'en'
}

export const i18n = $state<{ lang: Lang }>({ lang: detectLang() })

export function setLang(lang: Lang) {
  i18n.lang = lang
  try {
    localStorage.setItem(STORAGE_KEY, lang)
  } catch {
    // ignore
  }
}

export function t(key: MessageKey, params?: Record<string, string | number>): string {
  let text = DICTS[i18n.lang][key] ?? DICTS.ko[key] ?? key
  if (params) {
    for (const [k, v] of Object.entries(params)) {
      text = text.replaceAll(`{${k}}`, String(v))
    }
  }
  return text
}
