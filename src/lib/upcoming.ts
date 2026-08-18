import type { AppData, Plan, TxKind } from '../types'
import { addMonths, fromISO, monthOf, toISO, todayISO } from './date'
import { loanState } from './finance'

/** 다가오거나 이미 지난 한 건 */
export interface UpcomingItem {
  key: string
  kind: TxKind
  source: 'plan' | 'loan'
  name: string
  /** 배지에 넣을 짧은 설명 — '자동이체', '3회차' 등 */
  note: string
  amount: number
  date: string
  /** 오늘 기준 남은 날 수. 음수면 지난 것 */
  daysLeft: number
  /** 이 달 몫을 이미 기록했는지 */
  done: boolean
  planId?: string
  loanId?: string
  categoryId?: string
}

/** 'YYYY-MM' 의 day 일. 그 달에 없는 날짜는 말일로 당긴다 (31일 → 2월 28일) */
export function dateInMonth(month: string, day: number): string {
  const [y, m] = month.split('-').map(Number)
  const last = new Date(y, m, 0).getDate()
  return toISO(new Date(y, m - 1, Math.min(day, last)))
}

export function daysBetween(fromIso: string, toIso: string): number {
  const ms = fromISO(toIso).getTime() - fromISO(fromIso).getTime()
  return Math.round(ms / 86_400_000)
}

/** 'D-3' / '오늘' / '3일 지남' */
export function ddayLabel(daysLeft: number): string {
  if (daysLeft === 0) return '오늘'
  if (daysLeft > 0) return `D-${daysLeft}`
  return `${-daysLeft}일 지남`
}

/**
 * 예정 한 건의 다음 차례.
 * 이 달 몫을 이미 기록했고 날짜도 지났으면 다음 달로 넘긴다.
 * 지났는데 기록이 없으면 그 자리에 그대로 두어 밀린 것을 보이게 한다.
 */
function planOccurrence(plan: Plan, recordedMonths: Set<string>, today: string): { date: string; done: boolean } {
  const months = [monthOf(today), addMonths(monthOf(today), 1)]
  for (const month of months) {
    const date = dateInMonth(month, plan.day)
    const done = recordedMonths.has(month)
    if (done && date <= today) continue
    return { date, done }
  }
  const month = months[1]
  return { date: dateInMonth(month, plan.day), done: recordedMonths.has(month) }
}

/**
 * 홈에 보여줄 예정 목록.
 * 예정(월급·카드값)과 대출 상환 회차를 한 줄로 모아 날짜순으로 돌려준다.
 * 지난 것은 기간 제한 없이 모두, 앞으로 오는 것은 withinDays 안쪽만 담는다.
 */
export function upcomingItems(data: AppData, today = todayISO(), withinDays = 31): UpcomingItem[] {
  const out: UpcomingItem[] = []

  // 예정별로 '어느 달을 기록했는지' 를 미리 모아 둔다
  const recorded = new Map<string, Set<string>>()
  for (const t of data.txs) {
    if (!t.planId) continue
    const set = recorded.get(t.planId) ?? new Set<string>()
    set.add(monthOf(t.date))
    recorded.set(t.planId, set)
  }

  for (const plan of data.plans) {
    if (!plan.active) continue
    const { date, done } = planOccurrence(plan, recorded.get(plan.id) ?? new Set(), today)
    out.push({
      key: `plan:${plan.id}:${date}`,
      kind: plan.kind,
      source: 'plan',
      name: plan.name,
      note: plan.auto ? (plan.kind === 'income' ? '자동입금' : '자동이체') : '직접 기록',
      amount: plan.amount,
      date,
      daysLeft: daysBetween(today, date),
      done,
      planId: plan.id,
      categoryId: plan.categoryId,
    })
  }

  for (const loan of data.loans) {
    const s = loanState(loan, today)
    const next = s.nextRound
    if (!next) continue
    out.push({
      key: `loan:${loan.id}:${next.round}`,
      kind: 'expense',
      source: 'loan',
      name: `${loan.name} 상환`,
      note: `${next.round}회차 · ${loan.autoDebit ? '자동이체' : '직접 납입'}`,
      amount: next.payment,
      date: next.dueDate,
      daysLeft: daysBetween(today, next.dueDate),
      done: false,
      loanId: loan.id,
    })
  }

  return out
    .filter((x) => x.daysLeft <= withinDays)
    .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : a.kind === 'income' ? -1 : 1))
}

/** 앞으로 30일 안에 들어올 돈과 나갈 돈 (지난 것은 빼고 센다) */
export function upcomingTotals(items: UpcomingItem[]): { income: number; expense: number } {
  let income = 0
  let expense = 0
  for (const x of items) {
    if (x.done) continue
    if (x.kind === 'income') income += x.amount
    else expense += x.amount
  }
  return { income, expense }
}
