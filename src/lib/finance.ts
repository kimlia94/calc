import type { Loan, LoanPayment, RepaymentMethod, Saving } from '../types'
import { fromISO, monthsElapsed, toISO, todayISO } from './date'

/* ---------------------------------- 대출 ---------------------------------- */

export const METHOD_LABEL: Record<RepaymentMethod, string> = {
  equalPayment: '원리금균등',
  equalPrincipal: '원금균등',
  maturityLump: '만기일시',
}

export const METHOD_HINT: Record<RepaymentMethod, string> = {
  equalPayment: '매달 같은 금액을 냅니다. 처음엔 이자 비중이 크고 점점 원금이 늘어납니다.',
  equalPrincipal: '매달 같은 원금을 갚습니다. 상환액이 조금씩 줄어듭니다.',
  maturityLump: '매달 이자만 내고, 마지막 회차에 원금을 한 번에 갚습니다.',
}

/** 원리금균등상환 월 상환액 */
export function monthlyPayment(principal: number, annualRate: number, termMonths: number): number {
  if (termMonths <= 0 || principal <= 0) return 0
  const r = annualRate / 100 / 12
  if (r <= 0) return principal / termMonths
  const f = Math.pow(1 + r, termMonths)
  return (principal * r * f) / (f - 1)
}

/** n회차 상환 예정일 (1부터). 그 달에 없는 날짜는 말일로 당긴다. */
export function dueDate(startDate: string, n: number): string {
  const s = fromISO(startDate)
  const d = new Date(s.getFullYear(), s.getMonth() + (n - 1), 1)
  const last = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate()
  d.setDate(Math.min(s.getDate(), last))
  return toISO(d)
}

export interface ScheduleRow {
  /** 회차 번호 (1부터) */
  round: number
  dueDate: string
  /** 그 회차에 낼 총액 */
  payment: number
  principal: number
  interest: number
  /** 이 회차까지 정상 납입했을 때 남는 원금 */
  balanceAfter: number
}

/**
 * 회차별 상환 스케줄. 원 단위 정수로 떨어지게 만들고,
 * 반올림에서 남는 금액은 마지막 회차가 흡수해 원금 합계가 정확히 맞는다.
 */
export function loanSchedule(loan: Loan): ScheduleRow[] {
  const { principal, annualRate, termMonths, method, startDate } = loan
  if (principal <= 0 || termMonths <= 0) return []

  const r = annualRate / 100 / 12
  const rows: ScheduleRow[] = []
  let balance = principal

  const flatPayment = method === 'equalPayment' ? monthlyPayment(principal, annualRate, termMonths) : 0
  const flatPrincipal = method === 'equalPrincipal' ? principal / termMonths : 0

  for (let n = 1; n <= termMonths; n++) {
    const last = n === termMonths
    const interest = Math.round(balance * r)
    let principalPart: number

    if (last) {
      // 마지막 회차는 남은 원금을 그대로 털어낸다 (반올림 잔차 흡수)
      principalPart = balance
    } else if (method === 'equalPayment') {
      principalPart = Math.max(0, Math.round(flatPayment) - interest)
    } else if (method === 'equalPrincipal') {
      principalPart = Math.round(flatPrincipal)
    } else {
      principalPart = 0
    }

    principalPart = Math.min(principalPart, balance)
    balance -= principalPart

    rows.push({
      round: n,
      dueDate: dueDate(startDate, n),
      payment: principalPart + interest,
      principal: principalPart,
      interest,
      balanceAfter: balance,
    })
  }
  return rows
}

export interface LoanState {
  schedule: ScheduleRow[]
  /** 대표 월 상환액. 원금균등은 첫 회차 기준이라 회차마다 줄어든다. */
  monthlyPayment: number
  /** 오늘까지 예정일이 지난 회차 수 */
  dueCount: number
  /** 납입 기록이 있는 회차 수 */
  paidCount: number
  /** 예정일이 지났는데 기록이 없는 회차 번호들 */
  overdueRounds: number[]
  /** 기록한 납입을 기준으로 남은 원금 */
  remainingBalance: number
  paidPrincipal: number
  /** 납입한 회차의 이자 합계 */
  paidInterest: number
  /** 상환 진행률 0..1 (갚은 원금 / 총 원금) */
  progress: number
  /** 회차 진행률 0..1 (납입한 회차 / 총 회차) */
  roundProgress: number
  /**
   * 화면에 보여줄 진행률.
   * 만기일시는 마지막 회차까지 원금이 그대로라 원금 기준이 늘 0% 이므로,
   * 이자를 몇 회 냈는지가 곧 진행 상황이 된다.
   */
  displayProgress: number
  /** 다음에 내야 할 회차 (없으면 null) */
  nextRound: ScheduleRow | null
  /** 전 기간 이자와 총 상환액 */
  totalInterest: number
  totalPayment: number
  /** 실제로 기록한 납입액 합계 */
  paidAmount: number
  /** 모든 회차 납입 완료 */
  done: boolean
}

export function loanState(loan: Loan, today = todayISO()): LoanState {
  const schedule = loanSchedule(loan)
  const byRound = new Map(schedule.map((row) => [row.round, row]))
  const paidRounds = new Set(loan.payments.map((p) => p.round))

  let paidPrincipal = 0
  let paidInterest = 0
  for (const round of paidRounds) {
    const row = byRound.get(round)
    if (!row) continue
    paidPrincipal += row.principal
    paidInterest += row.interest
  }

  const dueRows = schedule.filter((row) => row.dueDate <= today)
  const overdueRounds = dueRows.filter((row) => !paidRounds.has(row.round)).map((row) => row.round)
  const nextRound = schedule.find((row) => !paidRounds.has(row.round)) ?? null

  const totalInterest = schedule.reduce((s, row) => s + row.interest, 0)
  const totalPayment = schedule.reduce((s, row) => s + row.payment, 0)

  const progress = loan.principal > 0 ? Math.min(1, paidPrincipal / loan.principal) : 0
  const roundProgress = schedule.length > 0 ? Math.min(1, paidRounds.size / schedule.length) : 0

  return {
    schedule,
    monthlyPayment: schedule[0]?.payment ?? 0,
    dueCount: dueRows.length,
    paidCount: paidRounds.size,
    overdueRounds,
    remainingBalance: Math.max(0, loan.principal - paidPrincipal),
    paidPrincipal,
    paidInterest,
    progress,
    roundProgress,
    displayProgress: loan.method === 'maturityLump' ? roundProgress : progress,
    nextRound,
    totalInterest,
    totalPayment,
    paidAmount: loan.payments.reduce((s, p) => s + p.amount, 0),
    done: schedule.length > 0 && paidRounds.size >= schedule.length,
  }
}

/** 이 회차의 납입 기록을 넣거나 뺀 새 payments 배열 */
export function togglePayment(payments: LoanPayment[], row: ScheduleRow, today = todayISO()): LoanPayment[] {
  const exists = payments.some((p) => p.round === row.round)
  if (exists) return payments.filter((p) => p.round !== row.round)
  const next = [...payments, { round: row.round, date: today, amount: row.payment }]
  return next.sort((a, b) => a.round - b.round)
}

/** 1회차부터 지정 회차까지 한 번에 납입 완료로 표시 (이미 있는 기록은 건드리지 않는다) */
export function markPaidUpTo(payments: LoanPayment[], schedule: ScheduleRow[], upTo: number): LoanPayment[] {
  const have = new Map(payments.map((p) => [p.round, p]))
  for (const row of schedule) {
    if (row.round > upTo) break
    if (!have.has(row.round)) {
      have.set(row.round, { round: row.round, date: row.dueDate, amount: row.payment })
    }
  }
  return [...have.values()].sort((a, b) => a.round - b.round)
}

/* ---------------------------------- 저축 ---------------------------------- */

export interface SavingState {
  /** 시작 잔액 + 앱에 기록된 납입액 */
  balance: number
  /** 목표까지 남은 금액 */
  shortfall: number
  progress: number
  /** 월 납입액으로 목표에 닿기까지 남은 개월 (납입액이 없으면 null) */
  monthsToGoal: number | null
  /** 목표 달성 예상 시점 'YYYY-MM-DD' */
  goalDate: string | null
  /** 만기(또는 목표 도달)까지의 개월 수 — 예상액 계산에 쓴 기간 */
  horizonMonths: number
  /** 세전 단리 이자 */
  interest: number
  /** 원금 + 이자 */
  expectedTotal: number
  reached: boolean
}

/**
 * 적금식 세전 단리 이자.
 * 기존 잔액은 기간 전체에 대해, 매월 납입액은 예치 개월 수에 비례해 붙는다.
 */
export function simpleInterest(balance: number, monthly: number, annualRate: number, months: number): number {
  if (annualRate <= 0 || months <= 0) return 0
  const r = annualRate / 100
  const onBalance = balance * r * (months / 12)
  const onDeposits = monthly * (r / 12) * ((months * (months + 1)) / 2)
  return onBalance + onDeposits
}

export function savingState(saving: Saving, deposited: number, today = todayISO()): SavingState {
  const balance = saving.openingBalance + deposited
  const shortfall = Math.max(0, saving.target - balance)
  const reached = shortfall === 0
  const monthsToGoal =
    reached ? 0 : saving.monthlyDeposit > 0 ? Math.ceil(shortfall / saving.monthlyDeposit) : null

  let goalDate: string | null = null
  if (monthsToGoal !== null) {
    const t = fromISO(today)
    goalDate = toISO(new Date(t.getFullYear(), t.getMonth() + monthsToGoal, t.getDate()))
  }

  // 목표일을 정했으면 그 날까지, 아니면 목표 도달 예상 시점까지를 계산 기간으로 쓴다
  const horizonMonths = saving.targetDate
    ? Math.max(0, monthsElapsed(today, saving.targetDate))
    : (monthsToGoal ?? 0)

  const principalAtEnd = balance + saving.monthlyDeposit * horizonMonths
  const interest = simpleInterest(balance, saving.monthlyDeposit, saving.annualRate, horizonMonths)
  return {
    balance,
    shortfall,
    progress: saving.target > 0 ? Math.min(1, balance / saving.target) : 0,
    monthsToGoal,
    goalDate,
    horizonMonths,
    interest,
    expectedTotal: principalAtEnd + interest,
    reached,
  }
}
