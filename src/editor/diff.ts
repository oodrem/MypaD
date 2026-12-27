/**
 * 두 문자열 간 최소 변경 구간(from, to, insert)을 계산한다.
 * 같은 문서를 다른 분할 창이나 미리보기 체크박스에서 수정했을 때
 * CodeMirror의 커서와 실행 취소 기록을 최대한 보존하기 위해 사용한다.
 */
export function minimalDiff(
  prev: string,
  next: string,
): { from: number; to: number; insert: string } | null {
  if (prev === next) return null
  let start = 0
  const minLen = Math.min(prev.length, next.length)
  while (start < minLen && prev.charCodeAt(start) === next.charCodeAt(start)) {
    start++
  }

  let endPrev = prev.length
  let endNext = next.length
  while (
    endPrev > start &&
    endNext > start &&
    prev.charCodeAt(endPrev - 1) === next.charCodeAt(endNext - 1)
  ) {
    endPrev--
    endNext--
  }

  return {
    from: start,
    to: endPrev,
    insert: next.slice(start, endNext),
  }
}
