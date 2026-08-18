import type { Loan, Saving } from '../types'
import { fromISO, monthsElapsed, toISO, todayISO } from './date'

/* ---------------------------------- 대출 ---------------------------------- */

export interface LoanState {
  /** 원리금균등 월 상환액 */
  monthlyPayment: number
  /** 계약 기준으로 오늘까지 지난 회차 */
  paidCount: number
  remainingCount: number
  /** 남은 원금 */
  remainingBalance: number
  paidPrincipal: number
  /** 상환 진행률 0..1 (상환한 원금 / 총 원금) */
  progress: number
  /** 다음 회차의 원금·이자 분리 */
  nextPrincipal: number
  nextInterest: number
  /** 전 기간 총 이자와 총 상환액 */
  totalInterest: number
  totalPayment: number
  nextDueDate: string | null
  done: boolean
}

/** 원리금균등상환 월 상환액 */
export function monthlyPayment(principal: number, annualRate: number, termMonths: number): number {
  if (termMonths <= 0 || principal <= 0) return 0
  const r = annualRate / 100 / 12
  if (r <= 0) return principal / termMonths
  const f = Math.pow(1 + r, termMonths)
  return (principal * r * f) / (f - 1)
}

/** k회차 상환 직후 남은 원금 */
export function balanceAfter(principal: number, annualRate: number, termMonths: number, k: number): number {
  if (k <= 0) return principal
  if (k >= termMonths) return 0
  const r = annualRate / 100 / 12
  const m = monthlyPayment(principal, annualRate, termMonths)
  if (r <= 0) return Math.max(0, principal - m * k)
  const f = Math.pow(1 + r, k)
  return Math.max(0, principal * f - m * ((f - 1) / r))
}

/** 첫 상환일이 startDate 일 때 오늘까지 납입이 끝난 회차 수 */
function paymentsMade(startDate: string, today: string): number {
  const s = fromISO(startDate)
  const t = fromISO(today)
  if (t < s) return 0
  return monthsElapsed(startDate, today) + 1
}

/** n회차 상환 예정일 (1-based) */
function dueDate(startDate: string, n: number): string {
  const s = fromISO(startDate)
  const d = new Date(s.getFullYear(), s.getMonth() + (n - 1), 1)
  // 31일 시작인데 그 달에 31일이 없으면 말일로 맞춘다
  const last = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate()
  d.setDate(Math.min(s.getDate(), last))
  return toISO(d)
}

export function loanState(loan: Loan, today = todayISO()): LoanState {
  const { principal, annualRate, termMonths } = loan
  const m = monthlyPayment(principal, annualRate, termMonths)
  const paidCount = Math.min(paymentsMade(loan.startDate, today), termMonths)
  const remainingCount = Math.max(0, termMonths - paidCount)
  const remainingBalance = balanceAfter(principal, annualRate, termMonths, paidCount)
  const paidPrincipal = Math.max(0, principal - remainingBalance)
  const r = annualRate / 100 / 12
  const nextInterest = remainingCount > 0 ? remainingBalance * r : 0
  // 마지막 회차는 남은 원금을 그대로 털어낸다
  const nextPrincipal = remainingCount > 1 ? m - nextInterest : remainingBalance
  const totalPayment = termMonths > 0 ? m * termMonths : 0
  return {
    monthlyPayment: m,
    paidCount,
    remainingCount,
    remainingBalance,
    paidPrincipal,
    progress: principal > 0 ? paidPrincipal / principal : 0,
    nextPrincipal: Math.max(0, nextPrincipal),
    nextInterest,
    totalInterest: Math.max(0, totalPayment - principal),
    totalPayment,
    nextDueDate: remainingCount > 0 ? dueDate(loan.startDate, paidCount + 1) : null,
    done: remainingCount === 0,
  }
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
