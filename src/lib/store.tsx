import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import type { AppData, Category, Loan, LoanPayment, Plan, RepaymentMethod, Saving, Tx } from '../types'
import { DATA_VERSION, emptyData } from './defaults'
import { clearRaw, loadRaw, saveRaw } from './storage'

export function newId(): string {
  try {
    return crypto.randomUUID()
  } catch {
    return 'id-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8)
  }
}

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/

/** 저장된 JSON 을 신뢰하지 않고 형태를 검사해 정상화한다. */
export function normalize(raw: unknown): AppData {
  const base = emptyData()
  if (!raw || typeof raw !== 'object') return base
  const o = raw as Partial<AppData>
  const num = (v: unknown, fallback = 0) => (typeof v === 'number' && isFinite(v) ? v : fallback)
  const str = (v: unknown, fallback = '') => (typeof v === 'string' ? v : fallback)

  const categories: Category[] = Array.isArray(o.categories)
    ? o.categories
        .filter((c) => !!c && typeof c === 'object' && typeof c.id === 'string')
        .map((c) => ({
          id: c.id,
          name: str(c.name, '이름 없음'),
          kind: c.kind === 'income' ? ('income' as const) : ('expense' as const),
          builtin: c.builtin === true,
          hidden: c.hidden === true,
        }))
    : base.categories
  if (categories.length === 0) categories.push(...base.categories)

  const catIds = new Set(categories.map((c) => c.id))
  const fallbackExpense = categories.find((c) => c.kind === 'expense')?.id ?? categories[0].id
  const fallbackIncome = categories.find((c) => c.kind === 'income')?.id ?? categories[0].id

  const loans: Loan[] = Array.isArray(o.loans)
    ? o.loans
        .filter((l) => !!l && typeof l === 'object' && typeof l.id === 'string')
        .map((l) => {
          const termMonths = Math.max(1, Math.round(num(l.termMonths, 1)))
          // 상환 방식이 없던 시절에 넣은 대출은 원리금균등으로 본다
          const method: RepaymentMethod =
            l.method === 'equalPrincipal' || l.method === 'maturityLump' ? l.method : 'equalPayment'
          const payments: LoanPayment[] = Array.isArray(l.payments)
            ? l.payments
                .filter((p): p is LoanPayment => !!p && typeof p === 'object')
                .map((p) => ({
                  round: Math.round(num(p.round)),
                  date: ISO_DATE.test(str(p.date)) ? p.date : '2020-01-01',
                  amount: Math.max(0, Math.round(num(p.amount))),
                }))
                .filter((p) => p.round >= 1 && p.round <= termMonths)
                // 같은 회차가 두 번 들어가면 앞의 것만 남긴다
                .filter((p, i, arr) => arr.findIndex((q) => q.round === p.round) === i)
                .sort((a, b) => a.round - b.round)
            : []
          return {
            id: l.id,
            name: str(l.name, '대출'),
            principal: Math.max(0, num(l.principal)),
            // 금리는 소수점 세 자리까지만 남긴다
            annualRate: Math.max(0, Math.round(num(l.annualRate) * 1000) / 1000),
            termMonths,
            startDate: ISO_DATE.test(str(l.startDate)) ? l.startDate : '2020-01-01',
            method,
            autoDebit: l.autoDebit === true,
            payments,
          }
        })
    : []

  const savings: Saving[] = Array.isArray(o.savings)
    ? o.savings
        .filter((s) => !!s && typeof s === 'object' && typeof s.id === 'string')
        .map((s) => ({
          id: s.id,
          name: str(s.name, '저축'),
          target: Math.max(0, num(s.target)),
          openingBalance: Math.max(0, num(s.openingBalance)),
          monthlyDeposit: Math.max(0, num(s.monthlyDeposit)),
          annualRate: Math.max(0, Math.round(num(s.annualRate) * 1000) / 1000),
          targetDate: ISO_DATE.test(str(s.targetDate)) ? s.targetDate : undefined,
        }))
    : []

  const plans: Plan[] = Array.isArray(o.plans)
    ? o.plans
        .filter((p) => !!p && typeof p === 'object' && typeof p.id === 'string')
        .map((p) => {
          const kind = p.kind === 'income' ? ('income' as const) : ('expense' as const)
          return {
            id: p.id,
            name: str(p.name, '예정'),
            kind,
            amount: Math.max(0, Math.round(num(p.amount))),
            // 1~31 밖의 값은 계산이 무너지므로 가둔다
            day: Math.min(31, Math.max(1, Math.round(num(p.day, 1)))),
            categoryId: catIds.has(str(p.categoryId))
              ? p.categoryId
              : kind === 'income'
                ? fallbackIncome
                : fallbackExpense,
            auto: p.auto === true,
            active: p.active !== false,
          }
        })
    : []

  const loanIds = new Set(loans.map((l) => l.id))
  const savingIds = new Set(savings.map((s) => s.id))
  const planIds = new Set(plans.map((p) => p.id))

  const txs: Tx[] = Array.isArray(o.txs)
    ? o.txs
        .filter((t) => !!t && typeof t === 'object' && typeof t.id === 'string')
        .map((t) => {
          const kind = t.kind === 'income' ? ('income' as const) : ('expense' as const)
          return {
            id: t.id,
            date: ISO_DATE.test(str(t.date)) ? t.date : '2020-01-01',
            kind,
            amount: Math.max(0, Math.round(num(t.amount))),
            categoryId: catIds.has(str(t.categoryId))
              ? t.categoryId
              : kind === 'income'
                ? fallbackIncome
                : fallbackExpense,
            memo: str(t.memo),
            loanId: t.loanId && loanIds.has(t.loanId) ? t.loanId : undefined,
            savingId: t.savingId && savingIds.has(t.savingId) ? t.savingId : undefined,
            planId: t.planId && planIds.has(t.planId) ? t.planId : undefined,
          }
        })
    : []

  return { version: DATA_VERSION, txs: sortTxs(txs), categories, loans, savings, plans }
}

/** 날짜 내림차순, 같은 날은 나중에 넣은 것이 위로 */
function sortTxs(txs: Tx[]): Tx[] {
  return [...txs].sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : a.id < b.id ? 1 : -1))
}

interface Store {
  data: AppData
  ready: boolean
  addTx: (tx: Omit<Tx, 'id'>) => void
  updateTx: (tx: Tx) => void
  removeTx: (id: string) => void
  /** 새 카테고리를 만들고 그 id 를 돌려준다 */
  addCategory: (name: string, kind: Tx['kind']) => string
  updateCategory: (cat: Category) => void
  removeCategory: (id: string) => void
  addLoan: (loan: Omit<Loan, 'id'>) => void
  updateLoan: (loan: Loan) => void
  removeLoan: (id: string) => void
  addSaving: (saving: Omit<Saving, 'id'>) => void
  updateSaving: (saving: Saving) => void
  removeSaving: (id: string) => void
  addPlan: (plan: Omit<Plan, 'id'>) => void
  updatePlan: (plan: Plan) => void
  removePlan: (id: string) => void
  replaceAll: (data: AppData) => void
  resetAll: () => void
}

const StoreContext = createContext<Store | null>(null)

export function StoreProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<AppData>(emptyData)
  const [ready, setReady] = useState(false)
  const saveTimer = useRef<number | undefined>(undefined)
  const dirty = useRef(false)
  const latest = useRef(data)
  latest.current = data

  useEffect(() => {
    let alive = true
    void (async () => {
      const raw = await loadRaw()
      if (!alive) return
      if (raw) {
        try {
          setData(normalize(JSON.parse(raw)))
        } catch {
          setData(emptyData())
        }
      }
      setReady(true)
    })()
    return () => {
      alive = false
    }
  }, [])

  // 변경분을 모아 저장 (입력 중 매 글자마다 쓰지 않는다)
  useEffect(() => {
    if (!ready || !dirty.current) return
    window.clearTimeout(saveTimer.current)
    const json = JSON.stringify(data)
    saveTimer.current = window.setTimeout(() => void saveRaw(json), 250)
    return () => window.clearTimeout(saveTimer.current)
  }, [data, ready])

  // 앱이 백그라운드로 갈 때는 지연 없이 바로 쓴다
  useEffect(() => {
    const flush = () => {
      if (dirty.current) void saveRaw(JSON.stringify(latest.current))
    }
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') flush()
    }
    document.addEventListener('visibilitychange', onVisibility)
    window.addEventListener('pagehide', flush)
    return () => {
      document.removeEventListener('visibilitychange', onVisibility)
      window.removeEventListener('pagehide', flush)
    }
  }, [])

  const mutate = useCallback((fn: (d: AppData) => AppData) => {
    dirty.current = true
    setData(fn)
  }, [])

  const store = useMemo<Store>(
    () => ({
      data,
      ready,
      addTx: (tx) => mutate((d) => ({ ...d, txs: sortTxs([...d.txs, { ...tx, id: newId() }]) })),
      updateTx: (tx) => mutate((d) => ({ ...d, txs: sortTxs(d.txs.map((t) => (t.id === tx.id ? tx : t))) })),
      removeTx: (id) => mutate((d) => ({ ...d, txs: d.txs.filter((t) => t.id !== id) })),

      addCategory: (name, kind) => {
        const id = newId()
        mutate((d) => ({ ...d, categories: [...d.categories, { id, name, kind }] }))
        return id
      },
      updateCategory: (cat) =>
        mutate((d) => ({ ...d, categories: d.categories.map((c) => (c.id === cat.id ? cat : c)) })),
      removeCategory: (id) =>
        mutate((d) => {
          const cat = d.categories.find((c) => c.id === id)
          if (!cat) return d
          // 기본 카테고리와 이미 쓰인 카테고리는 지우지 않고 숨긴다 (지난 기록이 깨지지 않도록)
          const inUse = d.txs.some((t) => t.categoryId === id)
          if (cat.builtin || inUse) {
            return { ...d, categories: d.categories.map((c) => (c.id === id ? { ...c, hidden: true } : c)) }
          }
          return { ...d, categories: d.categories.filter((c) => c.id !== id) }
        }),

      addLoan: (loan) => mutate((d) => ({ ...d, loans: [...d.loans, { ...loan, id: newId() }] })),
      updateLoan: (loan) => mutate((d) => ({ ...d, loans: d.loans.map((l) => (l.id === loan.id ? loan : l)) })),
      removeLoan: (id) =>
        mutate((d) => ({
          ...d,
          loans: d.loans.filter((l) => l.id !== id),
          // 연결이 끊긴 거래는 기록으로 남기고 연결만 해제한다
          txs: d.txs.map((t) => (t.loanId === id ? { ...t, loanId: undefined } : t)),
        })),

      addSaving: (saving) => mutate((d) => ({ ...d, savings: [...d.savings, { ...saving, id: newId() }] })),
      updateSaving: (saving) =>
        mutate((d) => ({ ...d, savings: d.savings.map((s) => (s.id === saving.id ? saving : s)) })),
      removeSaving: (id) =>
        mutate((d) => ({
          ...d,
          savings: d.savings.filter((s) => s.id !== id),
          txs: d.txs.map((t) => (t.savingId === id ? { ...t, savingId: undefined } : t)),
        })),

      addPlan: (plan) => mutate((d) => ({ ...d, plans: [...d.plans, { ...plan, id: newId() }] })),
      updatePlan: (plan) => mutate((d) => ({ ...d, plans: d.plans.map((p) => (p.id === plan.id ? plan : p)) })),
      removePlan: (id) =>
        mutate((d) => ({
          ...d,
          plans: d.plans.filter((p) => p.id !== id),
          txs: d.txs.map((t) => (t.planId === id ? { ...t, planId: undefined } : t)),
        })),

      replaceAll: (next) => mutate(() => normalize(next)),
      resetAll: () => {
        dirty.current = false
        void clearRaw()
        setData(emptyData())
      },
    }),
    [data, ready, mutate],
  )

  return <StoreContext.Provider value={store}>{children}</StoreContext.Provider>
}

export function useStore(): Store {
  const s = useContext(StoreContext)
  if (!s) throw new Error('StoreProvider 안에서만 쓸 수 있습니다')
  return s
}
