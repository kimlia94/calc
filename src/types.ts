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
}

export interface Category {
  id: string
  name: string
  kind: TxKind
  /** 기본 제공 카테고리는 삭제 대신 숨김만 가능 */
  builtin?: boolean
  hidden?: boolean
}

export interface Loan {
  id: string
  name: string
  /** 대출 원금 */
  principal: number
  /** 연이율 (%) */
  annualRate: number
  /** 총 상환 기간 (개월) */
  termMonths: number
  /** 첫 상환일 YYYY-MM-DD */
  startDate: string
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
  /** 연이율 (%), 세전 단리 기준 */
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
}
