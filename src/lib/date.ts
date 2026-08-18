/** 로컬 시간대 기준 YYYY-MM-DD */
export function toISO(d: Date): string {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

export function todayISO(): string {
  return toISO(new Date())
}

/** YYYY-MM-DD 를 로컬 자정 Date 로. (new Date(str) 은 UTC 로 읽혀 하루씩 밀린다) */
export function fromISO(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(y, (m || 1) - 1, d || 1)
}

/** 'YYYY-MM-DD' -> 'YYYY-MM' */
export function monthOf(iso: string): string {
  return iso.slice(0, 7)
}

export function thisMonth(): string {
  return monthOf(todayISO())
}

/** 'YYYY-MM' 에 개월 수를 더한 'YYYY-MM' */
export function addMonths(month: string, delta: number): string {
  const [y, m] = month.split('-').map(Number)
  const d = new Date(y, m - 1 + delta, 1)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
}

/** 'YYYY-MM' -> '2026년 8월' */
export function monthLabel(month: string): string {
  const [y, m] = month.split('-').map(Number)
  return `${y}년 ${m}월`
}

/** 'YYYY-MM' -> '8월' (연도가 바뀌는 1월은 "26.1" 로) */
export function monthLabelShort(month: string): string {
  const [y, m] = month.split('-').map(Number)
  return m === 1 ? `${String(y).slice(2)}.1` : `${m}월`
}

const WEEK = ['일', '월', '화', '수', '목', '금', '토']

/** 'YYYY-MM-DD' -> '8월 18일 (화)' */
export function dayLabel(iso: string): string {
  const d = fromISO(iso)
  return `${d.getMonth() + 1}월 ${d.getDate()}일 (${WEEK[d.getDay()]})`
}

/**
 * a 에서 b 까지 지난 개월 수. 같은 날짜에 도달해야 1개월로 센다.
 * 31일처럼 그 달에 없는 날짜는 말일로 당겨 센다 (1/31 -> 2/28 은 1개월).
 */
export function monthsElapsed(fromIso: string, toIso: string): number {
  const a = fromISO(fromIso)
  const b = fromISO(toIso)
  let m = (b.getFullYear() - a.getFullYear()) * 12 + (b.getMonth() - a.getMonth())
  const lastOfB = new Date(b.getFullYear(), b.getMonth() + 1, 0).getDate()
  if (b.getDate() < Math.min(a.getDate(), lastOfB)) m -= 1
  return m
}

/** 최근 n개월의 'YYYY-MM' 배열 (endMonth 포함, 과거 -> 현재 순) */
export function recentMonths(endMonth: string, n: number): string[] {
  const out: string[] = []
  for (let i = n - 1; i >= 0; i--) out.push(addMonths(endMonth, -i))
  return out
}
