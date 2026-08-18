/** 1234567 -> "1,234,567" */
export function won(n: number): string {
  return Math.round(n).toLocaleString('ko-KR')
}

/** 부호를 붙여 표기. 0 은 부호 없음. */
export function wonSigned(n: number): string {
  const r = Math.round(n)
  if (r > 0) return '+' + won(r)
  if (r < 0) return '-' + won(-r)
  return '0'
}

/** 축 눈금·좁은 자리용 축약 표기. 1234567 -> "123만" */
export function wonCompact(n: number): string {
  const a = Math.abs(n)
  const sign = n < 0 ? '-' : ''
  if (a >= 1_0000_0000) {
    const v = a / 1_0000_0000
    // 1.0억 처럼 군더더기 소수는 떼고 1억 으로 적는다
    const shown = v >= 10 ? String(Math.round(v)) : v.toFixed(1).replace(/\.0$/, '')
    return sign + shown + '억'
  }
  if (a >= 1_0000) return sign + Math.round(a / 1_0000).toLocaleString('ko-KR') + '만'
  if (a === 0) return '0'
  return sign + Math.round(a).toLocaleString('ko-KR')
}

/** 입력 문자열에서 숫자만 추려 정수로. 빈 값이면 0. */
export function parseAmount(s: string): number {
  const digits = s.replace(/[^\d]/g, '')
  if (!digits) return 0
  return Math.min(Number(digits), 9_9999_9999_9999)
}

/** 입력창에 보여줄 천단위 구분 문자열 */
export function formatAmountInput(s: string): string {
  const n = parseAmount(s)
  return n === 0 ? '' : n.toLocaleString('ko-KR')
}

/** 0..1 비율을 정수 퍼센트로. 100% 미달을 100% 로 반올림하지 않는다. */
export function pct(ratio: number): number {
  if (!isFinite(ratio) || ratio <= 0) return 0
  if (ratio >= 1) return 100
  const p = Math.round(ratio * 100)
  return p === 100 ? 99 : p
}
