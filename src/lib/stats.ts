import type { AppData, Category, Tx } from '../types'
import { monthOf } from './date'
import { loanState, savingState } from './finance'

export function txsInMonth(txs: Tx[], month: string): Tx[] {
  return txs.filter((t) => monthOf(t.date) === month)
}

export interface MonthTotals {
  income: number
  /** 지출 전체 (저축 납입·대출 상환 포함 — 실제로 지갑에서 나간 돈) */
  expense: number
  /** 수입 - 지출 */
  net: number
  /** 저축·대출을 뺀 순수 소비 */
  spending: number
  savingOut: number
  loanOut: number
  count: number
}

export function monthTotals(txs: Tx[], month: string): MonthTotals {
  let income = 0
  let expense = 0
  let savingOut = 0
  let loanOut = 0
  let count = 0
  for (const t of txs) {
    if (monthOf(t.date) !== month) continue
    count++
    if (t.kind === 'income') {
      income += t.amount
      continue
    }
    expense += t.amount
    if (t.savingId) savingOut += t.amount
    else if (t.loanId) loanOut += t.amount
  }
  return {
    income,
    expense,
    net: income - expense,
    spending: expense - savingOut - loanOut,
    savingOut,
    loanOut,
    count,
  }
}

export interface CategorySlice {
  id: string
  name: string
  amount: number
  /** 해당 월 지출 합계 대비 비중 0..1 */
  ratio: number
}

/**
 * 월별 카테고리 지출. 금액 내림차순.
 * limit 을 주면 상위 limit 개만 남기고 나머지를 '기타 N개' 로 합친다.
 */
export function categoryBreakdown(
  txs: Tx[],
  categories: Category[],
  month: string,
  kind: Tx['kind'] = 'expense',
  limit?: number,
): CategorySlice[] {
  const nameOf = new Map(categories.map((c) => [c.id, c.name]))
  const sums = new Map<string, number>()
  let total = 0
  for (const t of txs) {
    if (t.kind !== kind || monthOf(t.date) !== month) continue
    sums.set(t.categoryId, (sums.get(t.categoryId) ?? 0) + t.amount)
    total += t.amount
  }
  const slices: CategorySlice[] = [...sums.entries()]
    .map(([id, amount]) => ({
      id,
      name: nameOf.get(id) ?? '삭제된 카테고리',
      amount,
      ratio: total > 0 ? amount / total : 0,
    }))
    .sort((a, b) => b.amount - a.amount)

  if (limit === undefined || slices.length <= limit) return slices

  const head = slices.slice(0, limit)
  const tail = slices.slice(limit)
  const tailAmount = tail.reduce((s, x) => s + x.amount, 0)
  head.push({
    id: '__other__',
    name: `기타 ${tail.length}개`,
    amount: tailAmount,
    ratio: total > 0 ? tailAmount / total : 0,
  })
  return head
}

export interface MonthPoint {
  month: string
  income: number
  expense: number
}

export function monthlySeries(txs: Tx[], months: string[]): MonthPoint[] {
  const index = new Map(months.map((m, i) => [m, i]))
  const out: MonthPoint[] = months.map((month) => ({ month, income: 0, expense: 0 }))
  for (const t of txs) {
    const i = index.get(monthOf(t.date))
    if (i === undefined) continue
    if (t.kind === 'income') out[i].income += t.amount
    else out[i].expense += t.amount
  }
  return out
}

/** 이 저축에 앱으로 기록한 납입 총액 */
export function depositedFor(txs: Tx[], savingId: string): number {
  let sum = 0
  for (const t of txs) if (t.savingId === savingId && t.kind === 'expense') sum += t.amount
  return sum
}

/** 이 대출에 앱으로 기록한 상환 총액 */
export function repaidFor(txs: Tx[], loanId: string): number {
  let sum = 0
  for (const t of txs) if (t.loanId === loanId && t.kind === 'expense') sum += t.amount
  return sum
}

/** 기록이 있는 가장 이른 달 (없으면 null) */
export function firstMonth(data: AppData): string | null {
  let min: string | null = null
  for (const t of data.txs) {
    const m = monthOf(t.date)
    if (min === null || m < min) min = m
  }
  return min
}

/** 날짜별로 모아 만든 목록 (날짜 내림차순) */
export function groupByDate(txs: Tx[]): { date: string; items: Tx[]; income: number; expense: number }[] {
  const map = new Map<string, Tx[]>()
  for (const t of txs) {
    const list = map.get(t.date)
    if (list) list.push(t)
    else map.set(t.date, [t])
  }
  return [...map.entries()]
    .sort((a, b) => (a[0] < b[0] ? 1 : -1))
    .map(([date, items]) => ({
      date,
      items,
      income: items.reduce((s, t) => s + (t.kind === 'income' ? t.amount : 0), 0),
      expense: items.reduce((s, t) => s + (t.kind === 'expense' ? t.amount : 0), 0),
    }))
}

export interface AssetSummary {
  /** 저축 잔액 합계 (시작 잔액 + 기록한 납입) */
  savingBalance: number
  /** 남은 대출 원금 합계 */
  loanRemaining: number
  /** 저축 - 대출 */
  net: number
  /** 이번 달에 나갈 대출 상환액 합계 (남은 회차가 있는 대출만) */
  loanDue: number
}

/** 홈에 보여줄 자산 현황 */
export function assetSummary(data: AppData): AssetSummary {
  let savingBalance = 0
  for (const sv of data.savings) savingBalance += savingState(sv, depositedFor(data.txs, sv.id)).balance

  let loanRemaining = 0
  let loanDue = 0
  for (const l of data.loans) {
    const s = loanState(l)
    loanRemaining += s.remainingBalance
    if (s.nextRound) loanDue += s.nextRound.payment
  }

  return { savingBalance, loanRemaining, net: savingBalance - loanRemaining, loanDue }
}
