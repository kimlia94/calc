import { useMemo, useState } from 'react'
import { dayLabel, monthLabel } from '../lib/date'
import { won } from '../lib/money'
import { groupByDate, monthTotals, txsInMonth } from '../lib/stats'
import { useStore } from '../lib/store'
import type { Tx, TxKind } from '../types'

interface Props {
  month: string
  onEditTx: (tx: Tx) => void
}

type Filter = 'all' | TxKind

export function Transactions({ month, onEditTx }: Props) {
  const { data } = useStore()
  const [filter, setFilter] = useState<Filter>('all')
  const catName = useMemo(() => new Map(data.categories.map((c) => [c.id, c.name])), [data.categories])

  const inMonth = txsInMonth(data.txs, month)
  const shown = filter === 'all' ? inMonth : inMonth.filter((t) => t.kind === filter)
  const groups = groupByDate(shown)
  const totals = monthTotals(data.txs, month)

  return (
    <>
      <section className="card">
        <div className="kpis">
          <div className="tile">
            <span className="tile__label">
              <i className="dot dot--income" /> 수입
            </span>
            <span className="tile__value">{won(totals.income)}</span>
          </div>
          <div className="tile">
            <span className="tile__label">
              <i className="dot dot--expense" /> 지출
            </span>
            <span className="tile__value">{won(totals.expense)}</span>
          </div>
        </div>
      </section>

      <div className="chips">
        {(
          [
            ['all', `전체 ${inMonth.length}`],
            ['expense', '지출만'],
            ['income', '수입만'],
          ] as [Filter, string][]
        ).map(([key, label]) => (
          <button key={key} className="chip" aria-pressed={filter === key} onClick={() => setFilter(key)}>
            {label}
          </button>
        ))}
      </div>

      <section className="card">
        {groups.length === 0 ? (
          <p className="empty">
            {monthLabel(month)}에 해당하는 기록이 없습니다.
            <br />
            오른쪽 아래 + 버튼으로 넣어보세요.
          </p>
        ) : (
          groups.map((g) => (
            <div className="daygroup" key={g.date}>
              <div className="daygroup__head">
                <span>{dayLabel(g.date)}</span>
                <span>
                  {g.income > 0 && <>수입 {won(g.income)} </>}
                  {g.expense > 0 && <>지출 {won(g.expense)}</>}
                </span>
              </div>
              {g.items.map((t) => (
                <button key={t.id} className="txrow" onClick={() => onEditTx(t)}>
                  <i className={t.kind === 'income' ? 'dot dot--income' : 'dot dot--expense'} />
                  <span className="txrow__body">
                    <span className="txrow__cat">{catName.get(t.categoryId) ?? '삭제된 카테고리'}</span>
                    {t.memo && <span className="txrow__memo">{t.memo}</span>}
                  </span>
                  <span className="txrow__amount">
                    {t.kind === 'income' ? '+' : '−'}
                    {won(t.amount)}
                  </span>
                </button>
              ))}
            </div>
          ))
        )}
      </section>
    </>
  )
}
