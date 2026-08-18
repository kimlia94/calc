export type TxKind = 'income' | 'expense'

/** 거래 한 건. amount 는 항상 양수(원 단위 정수), 부호는 kind 가 결정한다. */
export interface Tx {
  id: string
  date: string // YYYY-MM-DD
  kind: TxKind
  amount: number
  categoryId: string
  memo: string
  /** 이 지출이 특정 대출의 상환이면 해당 대출 id */
  loanId?: string
  /** 이 지출이 특정 저축의 납입이면 해당 저축 id */
  savingId?: string
  /** 예정(월급·카드값 등)에서 기록한 거래면 해당 예정 id */
  planId?: string
}

export interface Category {
  id: string
  name: string
  kind: TxKind
  /** 기본 제공 카테고리는 삭제 대신 숨김만 가능 */
  builtin?: boolean
  hidden?: boolean
}

/**
 * 상환 방식.
 * - equalPayment    원리금균등: 매달 같은 금액을 내고, 그 안에서 이자 비중이 줄어든다
 * - equalPrincipal  원금균등: 매달 같은 원금을 갚아 상환액이 조금씩 줄어든다
 * - maturityLump    만기일시: 매달 이자만 내고 마지막에 원금을 한 번에 갚는다
 */
export type RepaymentMethod = 'equalPayment' | 'equalPrincipal' | 'maturityLump'

/** 실제로 납입한 회차 기록 */
export interface LoanPayment {
  /** 회차 번호 (1부터) */
  round: number
  /** 실제 납입일 YYYY-MM-DD */
  date: string
  /** 실제 납입액 */
  amount: number
}

export interface Loan {
  id: string
  name: string
  /** 대출 원금 */
  principal: number
  /** 연이율 (%). 소수점 세 자리까지 (예: 3.475) */
  annualRate: number
  /** 총 상환 기간 (개월) */
  termMonths: number
  /** 첫 상환일 YYYY-MM-DD */
  startDate: string
  /** 상환 방식 */
  method: RepaymentMethod
  /** 자동이체로 빠져나가는지 */
  autoDebit: boolean
  /** 회차별 납입 기록 */
  payments: LoanPayment[]
}

export interface Saving {
  id: string
  name: string
  /** 목표 금액 */
  target: number
  /** 앱에 기록하기 전까지 이미 모아둔 금액 */
  openingBalance: number
  /** 월 납입액 */
  monthlyDeposit: number
  /** 연이율 (%), 세전 단리 기준. 소수점 세 자리까지 */
  annualRate: number
  /** 목표일 YYYY-MM-DD (비우면 월 납입액으로 도달 시점을 추정) */
  targetDate?: string
}

export interface AppData {
  version: number
  txs: Tx[]
  categories: Category[]
  loans: Loan[]
  savings: Saving[]
  plans: Plan[]
}

/**
 * 매달 반복되는 예정 — 월급, 카드값처럼 날짜와 금액이 정해진 돈.
 * 실제 거래는 예정에서 '기록'을 누를 때 만들어지고, 그 거래에 planId 가 붙는다.
 */
export interface Plan {
  id: string
  name: string
  kind: TxKind
  /** 예상 금액 */
  amount: number
  /** 매달 며칠 (1~31). 그 달에 없는 날짜는 말일로 당긴다 */
  day: number
  categoryId: string
  /** 자동이체·자동입금이면 true (직접 옮기지 않아도 빠지거나 들어온다) */
  auto: boolean
  /** 잠시 끄고 싶을 때 false */
  active: boolean
}
