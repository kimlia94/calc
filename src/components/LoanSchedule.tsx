import { useMemo, useState } from 'react'
import { fromISO, todayISO } from '../lib/date'
import { loanState, markPaidUpTo, METHOD_LABEL, togglePayment } from '../lib/finance'
import type { ScheduleRow } from '../lib/finance'
import { pct, won, wonCompact } from '../lib/money'
import { useStore } from '../lib/store'
import type { Loan } from '../types'
import { Meter } from './Meter'
import { Sheet } from './Sheet'

function shortDate(iso: string): string {
  const d = fromISO(iso)
  return `${d.getFullYear() % 100}.${d.getMonth() + 1}.${d.getDate()}`
}

type Filter = 'all' | 'unpaid' | 'paid'

/**
 * 회차별 상환 내역. 낸 회차를 눌러 표시하면 진행률과 남은 원금이 그 기록을 따라간다.
 * 만기일시 대출은 회차마다 이자만 잡히므로, 이자를 냈는지 확인하는 화면이 된다.
 */
export function LoanSchedule({ loan, onClose }: { loan: Loan; onClose: () => void }) {
  const { updateLoan } = useStore()
  const [filter, setFilter] = useState<Filter>('all')
  const today = todayISO()

  const state = useMemo(() => loanState(loan, today), [loan, today])
  const lump = loan.method === 'maturityLump'
  const paidRounds = useMemo(() => new Set(loan.payments.map((p) => p.round)), [loan.payments])
  const paidByRound = useMemo(() => new Map(loan.payments.map((p) => [p.round, p])), [loan.payments])
  const overdue = useMemo(() => new Set(state.overdueRounds), [state.overdueRounds])

  const rows = state.schedule.filter((row) =>
    filter === 'all' ? true : filter === 'paid' ? paidRounds.has(row.round) : !paidRounds.has(row.round),
  )

  function toggle(row: ScheduleRow) {
    updateLoan({ ...loan, payments: togglePayment(loan.payments, row, today) })
  }

  function catchUp() {
    const upTo = state.dueCount
    if (upTo <= 0) return
    if (!confirm(`1회차부터 ${upTo}회차까지 모두 납입 완료로 표시합니다. 계속할까요?`)) return
    updateLoan({ ...loan, payments: markPaidUpTo(loan.payments, state.schedule, upTo) })
  }

  return (
    <Sheet
      title={`${loan.name} 상환 내역`}
      onClose={onClose}
      footer={
        state.overdueRounds.length > 0 ? (
          <button className="btn btn--primary" onClick={catchUp}>
            예정된 {state.dueCount}회차까지 완료로 표시
          </button>
        ) : (
          <button className="btn btn--ghost" onClick={onClose}>
            닫기
          </button>
        )
      }
    >
      <div className="card" style={{ marginBottom: 14 }}>
        {/* 만기일시는 원금 기준 진행률이 마지막 회차까지 0% 라서 회차 기준으로 보여준다 */}
        <Meter
          ratio={state.displayProgress}
          label={lump ? `${loan.name} 이자 납입 진행률` : `${loan.name} 상환 진행률`}
          left={lump ? `낸 이자 ${wonCompact(state.paidInterest)}원` : `갚은 원금 ${wonCompact(state.paidPrincipal)}원`}
          right={`${state.paidCount} / ${loan.termMonths}회 · ${pct(state.displayProgress)}%`}
        />
        <div className="facts" style={{ marginTop: 12 }}>
          <div className="fact">
            <span className="fact__k">남은 원금</span>
            <span className="fact__v">{won(state.remainingBalance)}원</span>
          </div>
          <div className="fact">
            <span className="fact__k">상환 방식</span>
            <span className="fact__v">{METHOD_LABEL[loan.method]}</span>
          </div>
          <div className="fact">
            <span className="fact__k">{lump ? '낸 이자 합계' : '실제 납입 합계'}</span>
            <span className="fact__v">{won(lump ? state.paidInterest : state.paidAmount)}원</span>
          </div>
          <div className="fact">
            <span className="fact__k">자동이체</span>
            <span className="fact__v">{loan.autoDebit ? '사용 중' : '직접 납입'}</span>
          </div>
        </div>

        {lump && (
          <p className="card__note" style={{ display: 'block', marginTop: 10 }}>
            만기일시 대출입니다. 매달 이자만 내고 마지막 {loan.termMonths}회차에 원금{' '}
            {wonCompact(loan.principal)}원을 한 번에 갚습니다.
          </p>
        )}

        {state.overdueRounds.length > 0 && (
          <div className="notice notice--warn" style={{ marginTop: 12 }}>
            <span className="notice__icon">⚠</span>
            <span>
              상환일이 지났는데 기록이 없는 회차가 <b>{state.overdueRounds.length}건</b> 있습니다 (
              {state.overdueRounds.slice(0, 6).join(', ')}
              {state.overdueRounds.length > 6 ? ' …' : ''}회차).
              {loan.autoDebit
                ? ' 자동이체 대출이라면 아래 버튼으로 한 번에 표시하세요.'
                : ' 냈다면 해당 회차를 눌러 표시해 주세요.'}
            </span>
          </div>
        )}
      </div>

      <div className="chips" style={{ marginBottom: 12 }}>
        {(
          [
            ['all', `전체 ${state.schedule.length}`],
            ['unpaid', `미납 ${state.schedule.length - state.paidCount}`],
            ['paid', `납입 ${state.paidCount}`],
          ] as [Filter, string][]
        ).map(([key, label]) => (
          <button key={key} className="chip" aria-pressed={filter === key} onClick={() => setFilter(key)}>
            {label}
          </button>
        ))}
      </div>

      {rows.length === 0 ? (
        <p className="empty">해당하는 회차가 없습니다.</p>
      ) : (
        <div className="schedule">
          {rows.map((row) => {
            const paid = paidRounds.has(row.round)
            const isOverdue = overdue.has(row.round)
            const record = paidByRound.get(row.round)
            const cls = `round${paid ? ' round--paid' : ''}${isOverdue ? ' round--overdue' : ''}`
            return (
              <button
                key={row.round}
                className={cls}
                onClick={() => toggle(row)}
                aria-pressed={paid}
                aria-label={`${row.round}회차 ${paid ? '납입 완료 취소' : '납입 완료로 표시'}`}
              >
                <span className="round__check" aria-hidden="true">
                  ✓
                </span>
                <span className="round__main">
                  <span className="round__top">
                    <span className="round__no">{row.round}회차</span>
                    <span className="round__date">{shortDate(row.dueDate)} 예정</span>
                  </span>
                  <span className="round__split">
                    원금 {won(row.principal)} · 이자 {won(row.interest)} · 잔액 {wonCompact(row.balanceAfter)}
                  </span>
                </span>
                <span className="round__amount">
                  {won(row.payment)}
                  <span className="round__state">
                    {paid
                      ? record && record.date !== row.dueDate
                        ? `${shortDate(record.date)} 납입`
                        : '납입 완료'
                      : isOverdue
                        ? '미납'
                        : '예정'}
                  </span>
                </span>
              </button>
            )
          })}
        </div>
      )}

      <p className="card__note" style={{ display: 'block', marginTop: 14 }}>
        회차를 누르면 납입 여부가 바뀝니다. 진행률과 남은 원금은 여기서 표시한 기록을 따라갑니다.
      </p>
    </Sheet>
  )
}
