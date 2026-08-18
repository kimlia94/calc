import type { AppData, Category } from '../types'

export const DATA_VERSION = 2

/** 저축 납입·대출 상환 거래가 자동으로 쓰는 고정 카테고리 id */
export const CAT_SAVING = 'sys-saving'
export const CAT_LOAN = 'sys-loan'

const EXPENSE_NAMES = [
  '식비',
  '카페/간식',
  '교통',
  '주거/통신',
  '생활용품',
  '의료/건강',
  '문화/여가',
  '교육',
  '의류/미용',
  '경조사',
  '기타',
]

const INCOME_NAMES = ['급여', '상여', '부수입', '금융소득', '용돈', '기타']

export function defaultCategories(): Category[] {
  const out: Category[] = [
    { id: CAT_SAVING, name: '저축', kind: 'expense', builtin: true },
    { id: CAT_LOAN, name: '대출상환', kind: 'expense', builtin: true },
  ]
  EXPENSE_NAMES.forEach((name, i) => out.push({ id: `e${i}`, name, kind: 'expense', builtin: true }))
  INCOME_NAMES.forEach((name, i) => out.push({ id: `i${i}`, name, kind: 'income', builtin: true }))
  return out
}

export function emptyData(): AppData {
  return {
    version: DATA_VERSION,
    txs: [],
    categories: defaultCategories(),
    loans: [],
    savings: [],
    plans: [],
  }
}
