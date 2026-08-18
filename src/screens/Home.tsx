import { CategoryBars } from '../components/CategoryBars'
import { Meter } from '../components/Meter'
import { addMonths, dayLabel, monthLabel } from '../lib/date'
import { loanState, savingState } from '../lib/finance'
import { won, wonCompact, wonSigned } from '../lib/money'
import { categoryBreakdown, depositedFor, monthTotals, txsInMonth } from '../lib/stats'
import { useStore } from '../lib/store'
import type { Tx } from '../types'

interface Props {
  month: string
  onEditTx: (tx: Tx) => void
  onGoTo: (tab: 'list' | 'stats' | 'assets') => void
}

export function Home({ month, onEditTx, onGoTo }: Props) {
  const { data } = useStore()
  const now = monthTotals(data.txs, month)
  const prev = monthTotals(data.txs, addMonths(month, -1))
  const slices = categoryBreakdown(data.txs, data.categories, month, 'expense', 6)
  const recent = txsInMonth(data.txs, month).slice(0, 5)
  const catName = new Map(data.categories.map((c) => [c.id, c.name]))

  const delta = (cur: number, before: number) => {
    if (before === 0) return cur === 0 ? '' : '지난달 기록 없음'
    return `지난달 대비 ${wonSigned(cur - before)}원`
  }

  return (
    <>
      {/* 이 화면이 이끄는 단 하나의 숫자 */}
      <section className="card">
        <div className="hero">
          <span className="hero__label">{monthLabel(month)} 남은 돈</span>
          <span className={'hero__value' + (now.net > 0 ? ' is-good' : now.net < 0 ? ' is-bad' : '')}>
            {wonSigned(now.net)}
            <span className="hero__unit">원</span>
          </span>
        </div>

        <div className="kpis" style={{ marginTop: 16 }}>
          <div className="tile">
            <span className="tile__label">
              <i className="dot dot--income" /> 수입
            </span>
            <span className="tile__value">{won(now.income)}</span>
            <span className="tile__delta">{delta(now.income, prev.income)}</span>
          </div>
          <div className="tile">
            <span className="tile__label">
              <i className="dot dot--expense" /> 지출
            </span>
            <span className="tile__value">{won(now.expense)}</span>
            <span className="tile__delta">{delta(now.expense, prev.expense)}</span>
          </div>
        </div>

        {(now.savingOut > 0 || now.loanOut > 0) && (
          <div className="notice" style={{ marginTop: 12 }}>
            <span className="notice__icon">ℹ</span>
            <span>
              지출 {won(now.expense)}원 가운데 저축 {won(now.savingOut)}원, 대출상환 {won(now.loanOut)}원.
              순수 소비는 <b>{won(now.spending)}원</b>입니다.
            </span>
          </div>
        )}
      </section>

      <section className="card">
        <div className="card__head">
          <h2 className="card__title">카테고리별 지출</h2>
          {slices.length > 0 && (
            <button className="linkbtn" onClick={() => onGoTo('stats')}>
              통계 보기
            </button>
          )}
        </div>
        {slices.length > 0 ? (
          <CategoryBars slices={slices} />
        ) : (
          <p className="empty">이 달에 기록한 지출이 없습니다.</p>
        )}
      </section>

      {(data.loans.length > 0 || data.savings.length > 0) && (
        <section className="card">
          <div className="card__head">
            <h2 className="card__title">대출과 저축</h2>
            <button className="linkbtn" onClick={() => onGoTo('assets')}>
              자세히
            </button>
          </div>
          <div style={{ display: 'grid', gap: 16 }}>
            {data.loans.slice(0, 2).map((l) => {
              const s = loanState(l)
              return (
                <Meter
                  key={l.id}
                  ratio={s.displayProgress}
                  label={`${l.name} 상환 진행률`}
                  left={`${l.name} · 남은 원금 ${wonCompact(s.remainingBalance)}원`}
                  right={
                    s.done
                      ? '상환 완료'
                      : s.overdueRounds.length > 0
                        ? `미납 ${s.overdueRounds.length}건`
                        : `${s.paidCount}/${l.termMonths}회`
                  }
                />
              )
            })}
            {data.savings.slice(0, 2).map((sv) => {
              const s = savingState(sv, depositedFor(data.txs, sv.id))
              return (
                <Meter
                  key={sv.id}
                  ratio={s.progress}
                  label={`${sv.name} 저축 진행률`}
                  left={`${sv.name} · ${wonCompact(s.balance)}원`}
                  right={s.reached ? '목표 달성' : `목표 ${wonCompact(sv.target)}원`}
                />
              )
            })}
          </div>
        </section>
      )}

      <section className="card">
        <div className="card__head">
          <h2 className="card__title">최근 기록</h2>
          {now.count > recent.length && (
            <button className="linkbtn" onClick={() => onGoTo('list')}>
              전체 {now.count}건
            </button>
          )}
        </div>
        {recent.length > 0 ? (
          <div>
            {recent.map((t) => (
              <button key={t.id} className="txrow" onClick={() => onEditTx(t)}>
                <i className={t.kind === 'income' ? 'dot dot--income' : 'dot dot--expense'} />
                <span className="txrow__body">
                  <span className="txrow__cat">{catName.get(t.categoryId) ?? '삭제된 카테고리'}</span>
                  <span className="txrow__memo">
                    {dayLabel(t.date)}
                    {t.memo ? ` · ${t.memo}` : ''}
                  </span>
                </span>
                <span className="txrow__amount">{t.kind === 'income' ? '+' : '−'}{won(t.amount)}</span>
              </button>
            ))}
          </div>
        ) : (
          <p className="empty">
            아직 기록이 없습니다.
            <br />
            오른쪽 아래 + 버튼으로 첫 거래를 넣어보세요.
          </p>
        )}
      </section>
    </>
  )
}
