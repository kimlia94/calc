import { CategoryBars } from '../components/CategoryBars'
import { IconCalendar, IconCheck, IconIncoming, IconOutgoing } from '../components/icons'
import { Meter } from '../components/Meter'
import { addMonths, dayLabel, monthLabel } from '../lib/date'
import { loanState, savingState } from '../lib/finance'
import { won, wonCompact, wonSigned } from '../lib/money'
import { assetSummary, categoryBreakdown, depositedFor, monthTotals, txsInMonth } from '../lib/stats'
import { useStore } from '../lib/store'
import { ddayLabel, upcomingItems, upcomingTotals } from '../lib/upcoming'
import type { Tx } from '../types'

/** 예정에서 '기록'을 눌렀을 때 거래 입력에 미리 채워 줄 값 */
export type TxPrefill = Partial<Pick<Tx, 'date' | 'kind' | 'amount' | 'categoryId' | 'memo' | 'planId' | 'loanId'>>

interface Props {
  month: string
  onEditTx: (tx: Tx) => void
  onNewTx: (prefill: TxPrefill) => void
  onGoTo: (tab: 'list' | 'stats' | 'assets') => void
}

export function Home({ month, onEditTx, onNewTx, onGoTo }: Props) {
  const { data } = useStore()
  const now = monthTotals(data.txs, month)
  const prev = monthTotals(data.txs, addMonths(month, -1))
  const slices = categoryBreakdown(data.txs, data.categories, month, 'expense', 6)
  const recent = txsInMonth(data.txs, month).slice(0, 5)
  const catName = new Map(data.categories.map((c) => [c.id, c.name]))

  const upcoming = upcomingItems(data)
  const soon = upcomingTotals(upcoming)
  const assets = assetSummary(data)
  const hasAssets = data.loans.length > 0 || data.savings.length > 0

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

      {/* 다가오는 돈 — 월급 들어올 날, 카드값 빠질 날 */}
      <section className="card">
        <div className="card__head">
          <h2 className="card__title">
            <IconCalendar size={17} className="card__icon" />
            다가오는 일정
          </h2>
          <button className="linkbtn" onClick={() => onGoTo('assets')}>
            예정 관리
          </button>
        </div>

        {upcoming.length === 0 ? (
          <p className="empty">
            월급날과 카드값 결제일을 넣어 두면
            <br />
            며칠 남았는지 여기서 미리 알려 드립니다.
            <br />
            <button className="linkbtn" style={{ marginTop: 10 }} onClick={() => onGoTo('assets')}>
              예정 추가하기
            </button>
          </p>
        ) : (
          <>
            <div className="kpis" style={{ marginBottom: 14 }}>
              <div className="tile">
                <span className="tile__label">
                  <IconIncoming size={14} /> 들어올 돈
                </span>
                <span className="tile__value">{won(soon.income)}</span>
                <span className="tile__delta">앞으로 한 달</span>
              </div>
              <div className="tile">
                <span className="tile__label">
                  <IconOutgoing size={14} /> 나갈 돈
                </span>
                <span className="tile__value">{won(soon.expense)}</span>
                <span className="tile__delta">예정과 대출 상환</span>
              </div>
            </div>

            <div>
              {upcoming.map((x) => {
                const over = x.daysLeft < 0 && !x.done
                const today = x.daysLeft === 0 && !x.done
                return (
                  <button
                    key={x.key}
                    className="planrow"
                    onClick={() =>
                      x.source === 'loan'
                        ? onGoTo('assets')
                        : onNewTx({
                            date: x.date,
                            kind: x.kind,
                            amount: x.amount,
                            categoryId: x.categoryId,
                            memo: x.name,
                            planId: x.planId,
                          })
                    }
                  >
                    <span
                      className={
                        'dday' + (x.done ? ' dday--done' : over ? ' dday--over' : today ? ' dday--today' : '')
                      }
                    >
                      {x.done ? <IconCheck size={14} /> : ddayLabel(x.daysLeft)}
                    </span>
                    <span className="planrow__body">
                      <span className="planrow__name">{x.name}</span>
                      <span className="planrow__meta">
                        {dayLabel(x.date)} · {x.note}
                      </span>
                    </span>
                    <span className="planrow__right">
                      <span className={x.kind === 'income' ? 'planrow__amount is-good' : 'planrow__amount'}>
                        {x.kind === 'income' ? '+' : '−'}
                        {won(x.amount)}
                      </span>
                      <span className="planrow__action">
                        {x.done ? '기록됨' : x.source === 'loan' ? '자산에서' : '기록하기'}
                      </span>
                    </span>
                  </button>
                )
              })}
            </div>

            {upcoming.some((x) => x.daysLeft < 0 && !x.done) && (
              <div className="notice notice--warn" style={{ marginTop: 12 }}>
                <span className="notice__icon">⚠</span>
                <span>
                  날짜가 지났는데 기록이 없는 항목이 있습니다. 자동이체라면 눌러서 기록만 남겨 두세요.
                </span>
              </div>
            )}
          </>
        )}
      </section>

      {/* 지금 내 자산 */}
      {hasAssets && (
        <section className="card">
          <div className="card__head">
            <h2 className="card__title">자산 현황</h2>
            <button className="linkbtn" onClick={() => onGoTo('assets')}>
              자세히
            </button>
          </div>

          <div className="kpis kpis--three">
            <div className="tile">
              <span className="tile__label">모은 돈</span>
              <span className="tile__value">{wonCompact(assets.savingBalance)}</span>
              <span className="tile__delta">저축 {data.savings.length}건</span>
            </div>
            <div className="tile">
              <span className="tile__label">남은 대출</span>
              <span className="tile__value">{wonCompact(assets.loanRemaining)}</span>
              <span className="tile__delta">
                {assets.loanDue > 0 ? `이번 회차 ${wonCompact(assets.loanDue)}원` : `대출 ${data.loans.length}건`}
              </span>
            </div>
            <div className="tile">
              <span className="tile__label">순자산</span>
              <span className={'tile__value' + (assets.net >= 0 ? ' is-good' : ' is-bad')}>
                {wonCompact(assets.net)}
              </span>
              <span className="tile__delta">모은 돈 − 남은 대출</span>
            </div>
          </div>

          <div style={{ display: 'grid', gap: 16, marginTop: 16 }}>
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
