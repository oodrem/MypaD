import type MarkdownIt from 'markdown-it'

/**
 * CommonMark는 닫는 `**` 직전에 `)`, `"`, `”`, `%` 등 문장부호가 오고
 * 바로 뒤에 공백 없이 한글/CJK 조사(`은`, `는`, `이`, `가`, `을`, `를` 등)가 붙으면
 * right-flanking으로 인정하지 않아 `**`가 그대로 노출되는 문제가 있다.
 *
 * 이 플러그인은 `*` 계열 강조 구분자(`*`, `**`, `***`)에 한해
 * 한글/CJK 인접 및 괄호·따옴표 경계에서 flanking 판정을 보정한다.
 * (`_`는 snake_case 보호를 위해 건드리지 않으며, 코드 스팬·이스케이프는 markdown-it이 자동 제외)
 */
function isCjkCode(code: number): boolean {
  return (
    (code >= 0xac00 && code <= 0xd7a3) || // 한글 음절
    (code >= 0x1100 && code <= 0x11ff) || // 한글 자모
    (code >= 0x3130 && code <= 0x318f) || // 한글 호환 자모
    (code >= 0x4e00 && code <= 0x9fff) || // CJK 한자
    (code >= 0x3400 && code <= 0x4dbf) || // CJK 확장 A
    (code >= 0x3040 && code <= 0x30ff) || // 일본어 가나
    (code >= 0x3000 && code <= 0x303f) || // CJK 문장부호
    (code >= 0xff00 && code <= 0xffef)    // 전각 문자
  )
}

const OPEN_WRAP_PUNCT = new Set(['(', '[', '{', '"', "'", '“', '‘', '「', '『', '《', '〈', '【', '<'])
const CLOSE_WRAP_PUNCT = new Set([')', ']', '}', '"', "'", '”', '’', '」', '』', '》', '〉', '】', '>', '?', '!', '%'])

const PATCHED = Symbol('mypadCjkEmphasisPatched')
const ENABLED = Symbol('mypadCjkEmphasisEnabled')

type PatchedMd = MarkdownIt & { [ENABLED]?: boolean }

export function cjkFriendlyEmphasisPlugin(md: MarkdownIt): void {
  ;(md as PatchedMd)[ENABLED] = true

  const proto = md.inline.State.prototype as typeof md.inline.State.prototype & {
    [PATCHED]?: boolean
  }
  if (proto[PATCHED]) return
  proto[PATCHED] = true

  const originalScanDelims = proto.scanDelims
  proto.scanDelims = function (start: number, canSplitWord: boolean) {
    const res = originalScanDelims.call(this, start, canSplitWord)
    if (!(this.md as PatchedMd)[ENABLED]) return res

    // `_` (canSplitWord === false)는 건드리지 않고 `*` 계열만 보정
    if (!canSplitWord || this.src.charCodeAt(start) !== 0x2a /* '*' */) {
      return res
    }

    const posAfter = start + res.length
    const lastCode = start > 0 ? this.src.charCodeAt(start - 1) : 0x20
    const nextCode = posAfter < this.posMax ? this.src.charCodeAt(posAfter) : 0x20
    const lastChar = start > 0 ? this.src.charAt(start - 1) : ' '
    const nextChar = posAfter < this.posMax ? this.src.charAt(posAfter) : ' '

    const lastIsWs = md.utils.isWhiteSpace(lastCode)
    const nextIsWs = md.utils.isWhiteSpace(nextCode)

    // 여는 `**` 보정: 예) `한글**(설명)**`, `**(괄호)**`
    if (!res.can_open && !nextIsWs) {
      if (isCjkCode(lastCode) || isCjkCode(nextCode) || OPEN_WRAP_PUNCT.has(nextChar)) {
        res.can_open = true
      }
    }

    // 닫는 `**` 보정: 예) `**남색(Navy)**은`, `**100%**의`, `**"강조"**가`
    if (!res.can_close && !lastIsWs) {
      if (isCjkCode(nextCode) || isCjkCode(lastCode) || CLOSE_WRAP_PUNCT.has(lastChar)) {
        res.can_close = true
      }
    }

    return res
  }
}
