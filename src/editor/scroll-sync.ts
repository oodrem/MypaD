export interface LineAnchor {
  line: number
  y: number
}

/**
 * 미리보기 DOM의 `[data-line]` 블록 위치들을 수집해
 * (원문 줄 번호 ↔ 스크롤 Y 좌표) 매핑 테이블을 만든다.
 */
export function collectLineAnchors(
  scroller: HTMLElement,
  article: HTMLElement,
  totalLines: number,
): LineAnchor[] {
  const scrollerTop = scroller.getBoundingClientRect().top
  const baseScroll = scroller.scrollTop
  const raw: LineAnchor[] = [{ line: 0, y: 0 }]

  const nodes = article.querySelectorAll<HTMLElement>('[data-line]')
  for (const el of nodes) {
    const line = Number(el.dataset.line)
    if (!Number.isFinite(line) || line <= 0) continue
    const y = Math.max(0, el.getBoundingClientRect().top - scrollerTop + baseScroll)
    const prev = raw[raw.length - 1]
    if (line > prev.line && y >= prev.y) {
      raw.push({ line, y })
    }
  }

  const maxScroll = Math.max(0, scroller.scrollHeight - scroller.clientHeight)
  const last = raw[raw.length - 1]
  const endLine = Math.max(totalLines, last.line + 1)
  if (maxScroll > last.y) {
    raw.push({ line: endLine, y: maxScroll })
  }

  return raw
}

/** 원문 실수 줄 번호 → 미리보기 scrollTop (구간 선형 보간) */
export function lineToScrollTop(anchors: LineAnchor[], targetLine: number): number {
  if (!anchors.length || targetLine <= 0) return 0
  const last = anchors[anchors.length - 1]
  if (targetLine >= last.line) return last.y

  for (let i = 0; i < anchors.length - 1; i++) {
    const a = anchors[i]
    const b = anchors[i + 1]
    if (targetLine >= a.line && targetLine <= b.line) {
      const span = b.line - a.line
      const ratio = span > 0 ? (targetLine - a.line) / span : 0
      return a.y + ratio * (b.y - a.y)
    }
  }
  return last.y
}

/** 미리보기 scrollTop → 원문 실수 줄 번호 (구간 선형 보간) */
export function scrollTopToLine(anchors: LineAnchor[], scrollTop: number): number {
  if (!anchors.length || scrollTop <= 0) return 0
  const last = anchors[anchors.length - 1]
  if (scrollTop >= last.y) return last.line

  for (let i = 0; i < anchors.length - 1; i++) {
    const a = anchors[i]
    const b = anchors[i + 1]
    if (scrollTop >= a.y && scrollTop <= b.y) {
      const span = b.y - a.y
      const ratio = span > 0 ? (scrollTop - a.y) / span : 0
      return a.line + ratio * (b.line - a.line)
    }
  }
  return last.line
}
