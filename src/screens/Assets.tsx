import { useState } from 'react'
import { LoanEditor, SavingEditor } from '../components/AssetEditors'
import { LoanSchedule } from '../components/LoanSchedule'
import { Meter } from '../components/Meter'
import { PlanEditor } from '../components/PlanEditor'
import { fromISO, thisMonth, todayISO } from '../lib/date'
import { loanState, METHOD_LABEL, savingState } from '../lib/finance'
import { won, wonCompact } from '../lib/money'
import { depositedFor, repaidFor } from '../lib/stats'
import { useStore } from '../lib/store'
import { dateInMonth, daysBetween, ddayLabel } from '../lib/upcoming'
import type { Loan, Plan, Saving, TxKind } from '../types'

function ymd(iso: string | null): string {
  if (!iso) return '-'
  const d = fromISO(iso)
  return `${d.getFullYear()}.${d.getMonth() + 1}.${d.getDate()}`
}

/** 월급·카드값처럼 자주 쓰는 예정의 기본값 */
const PRESETS: { key: string; label: string; name: string; kind: TxKind; day: number; auto: boolean }[] = [
  { key: 'pay', label: '+ 월급', name: '월급', kind: 'income', day: 25, auto: true },
  { key: 'card', label: '+ 카드값', name: '카드값', kind: 'expense', day: 14, auto: true },
]

export function Assets() {
  const { data } = useStore()
  const [planSheet, setPlanSheet] = useState<{
    open: boolean
    plan: Plan | null
    preset?: { name: string; kind: TxKind; day: number; auto: boolean }
  }>({ open: false, plan: null })
  const [loanSheet, setLoanSheet] = useState<{ open: boolean; loan: Loan | null }>({ open: false, loan: null })
  const [savingSheet, setSavingSheet] = useState<{ open: boolean; saving: Saving | null }>({
    open: false,
    saving: null,
  })
  const [scheduleLoanId, setScheduleLoanId] = useState<string | null>(null)
  // 납입을 표시하면 store 가 갱신되므로, 시트에는 항상 최신 대출을 넘긴다
  const scheduleLoan = data.loans.find((l) => l.id === scheduleLoanId) ?? null
  const setScheduleLoan = (l: Loan | null) => setScheduleLoanId(l?.id ?? null)

  const today = todayISO()
  const catName = new Map(data.categories.map((c) => [c.id, c.name]))
  // 이번 달 몫을 이미 기록한 예정
  const month = thisMonth()
  const recordedThisMonth = new Set(
    data.txs.filter((t) => t.planId && t.date.slice(0, 7) === month).map((t) => t.planId as string),
  )

  return (
    <>
      {/* 매달 반복되는 돈 — 홈의 '다가오는 일정' 이 여기서 나온다 */}
      <section>
        <div className="card__head" style={{ padding: '0 2px' }}>
          <h2 className="card__title">매달 예정</h2>
          <button className="linkbtn" onClick={() => setPlanSheet({ open: true, plan: null })}>
            + 예정 추가
          </button>
        </div>

        {data.plans.length === 0 ? (
          <div className="card">
            <p className="empty">
              월급날과 카드값 결제일을 넣어 두면
              <br />
              홈에서 며칠 남았는지 알려 드립니다.
            </p>
            <div className="btnrow">
              {PRESETS.map((p) => (
                <button
                  key={p.key}
                  className="btn btn--ghost"
                  onClick={() =>
                    setPlanSheet({
                      open: true,
                      plan: null,
                      preset: { name: p.name, kind: p.kind, day: p.day, auto: p.auto },
                    })
                  }
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="rowlist">
            {data.plans.map((p) => {
              const date = dateInMonth(thisMonth(), p.day)
              const left = daysBetween(today, date)
              return (
                <button key={p.id} className="itemcard itemcard--tap" onClick={() => setPlanSheet({ open: true, plan: p })}>
                  <div className="itemcard__head">
                    <div style={{ minWidth: 0 }}>
                      <div className="itemcard__name">
                        <i className={p.kind === 'income' ? 'dot dot--income' : 'dot dot--expense'} /> {p.name}
                      </div>
                      <div className="itemcard__sub">
                        매달 {p.day}일 · {catName.get(p.categoryId) ?? '카테고리 없음'}
                      </div>
                      <div className="badges">
                        <span className={p.auto ? 'badge badge--auto' : 'badge'}>
                          {p.auto ? (p.kind === 'income' ? '자동입금' : '자동이체') : '직접 기록'}
                        </span>
                        {!p.active && <span className="badge">사용 안 함</span>}
                        {p.active &&
                          (recordedThisMonth.has(p.id) ? (
                            <span className="badge badge--auto">이번 달 기록됨</span>
                          ) : (
                            <span className="badge">이번 달 {ddayLabel(left)}</span>
                          ))}
                      </div>
                    </div>
                    <div style={{ textAlign: 'right', flex: 'none' }}>
                      <div className="itemcard__name">
                        {p.kind === 'income' ? '+' : '−'}
                        {won(p.amount)}원
                      </div>
                    </div>
                  </div>
                </button>
              )
            })}
            <div className="btnrow">
              {PRESETS.map((p) => (
                <button
                  key={p.key}
                  className="btn btn--ghost"
                  onClick={() =>
                    setPlanSheet({
                      open: true,
                      plan: null,
                      preset: { name: p.name, kind: p.kind, day: p.day, auto: p.auto },
                    })
                  }
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>
        )}
      </section>

      <section>
        <div className="card__head" style={{ padding: '0 2px', marginTop: 6 }}>
          <h2 className="card__title">대출</h2>
          <button className="linkbtn" onClick={() => setLoanSheet({ open: true, loan: null })}>
            + 대출 추가
          </button>
        </div>

        {data.loans.length === 0 ? (
          <div className="card">
            <p className="empty">
              등록한 대출이 없습니다.
              <br />
              원금·금리·기간만 넣으면 월 상환액과 남은 잔액을 계산해 드립니다.
            </p>
          </div>
        ) : (
          <div className="rowlist">
            {data.loans.map((l) => {
              const s = loanState(l)
              const repaid = repaidFor(data.txs, l.id)
              const next = s.nextRound
              return (
                <div className="itemcard" key={l.id}>
                  <div className="itemcard__head">
                    <div style={{ minWidth: 0 }}>
                      <div className="itemcard__name">{l.name}</div>
                      <div className="itemcard__sub">
                        {wonCompact(l.principal)}원 · 연 {l.annualRate}% · {l.termMonths}개월
                      </div>
                      <div className="badges">
                        <span className="badge">{METHOD_LABEL[l.method]}</span>
                        <span className={l.autoDebit ? 'badge badge--auto' : 'badge'}>
                          {l.autoDebit ? '자동이체' : '직접 납입'}
                        </span>
                        {s.overdueRounds.length > 0 && (
                          <span className="badge badge--overdue">미납 {s.overdueRounds.length}건</span>
                        )}
                        {s.done && <span className="badge badge--auto">상환 완료</span>}
                      </div>
                    </div>
                    <button className="linkbtn" onClick={() => setLoanSheet({ open: true, loan: l })}>
                      수정
                    </button>
                  </div>

                  {/* 만기일시는 마지막 회차까지 원금이 그대로라, 이자를 몇 회 냈는지가 진행 상황이 된다 */}
                  <Meter
                    ratio={s.displayProgress}
                    label={l.method === 'maturityLump' ? `${l.name} 이자 납입 진행률` : `${l.name} 상환 진행률`}
                    left={
                      l.method === 'maturityLump'
                        ? `낸 이자 ${wonCompact(s.paidInterest)}원`
                        : `갚은 원금 ${wonCompact(s.paidPrincipal)}원`
                    }
                    right={s.done ? '상환 완료' : `${s.paidCount} / ${l.termMonths}회 납입`}
                  />

                  <div className="facts">
                    <div className="fact">
                      <span className="fact__k">남은 원금</span>
                      <span className="fact__v">{won(s.remainingBalance)}원</span>
                    </div>
                    <div className="fact">
                      <span className="fact__k">
                        {l.method === 'equalPrincipal' ? '이번 회차 상환액' : '월 상환액'}
                      </span>
                      <span className="fact__v">{won(next?.payment ?? 0)}원</span>
                    </div>
                    <div className="fact">
                      <span className="fact__k">다음 회차 원금</span>
                      <span className="fact__v">{won(next?.principal ?? 0)}원</span>
                    </div>
                    <div className="fact">
                      <span className="fact__k">다음 회차 이자</span>
                      <span className="fact__v">{won(next?.interest ?? 0)}원</span>
                    </div>
                    <div className="fact">
                      <span className="fact__k">다음 상환일</span>
                      <span className="fact__v">
                        {next ? `${ymd(next.dueDate)} (${next.round}회차)` : '-'}
                      </span>
                    </div>
                    <div className="fact">
                      <span className="fact__k">남은 회차</span>
                      <span className="fact__v">{l.termMonths - s.paidCount}회</span>
                    </div>
                    <div className="fact">
                      <span className="fact__k">전체 기간 이자</span>
                      <span className="fact__v">{won(s.totalInterest)}원</span>
                    </div>
                    <div className="fact">
                      <span className="fact__k">거래로 기록한 상환</span>
                      <span className="fact__v">{won(repaid)}원</span>
                    </div>
                  </div>

                  {s.overdueRounds.length > 0 && (
                    <div className="notice notice--warn">
                      <span className="notice__icon">⚠</span>
                      <span>
                        상환일이 지난 <b>{s.overdueRounds.length}개 회차</b>에 납입 기록이 없습니다.
                        {l.autoDebit ? ' 자동이체라면' : ' 냈다면'} 상환 내역에서 표시해 주세요.
                      </span>
                    </div>
                  )}

                  <button className="btn btn--ghost" onClick={() => setScheduleLoan(l)}>
                    상환 내역 {s.paidCount}/{l.termMonths}회 보기
                  </button>

                  <p className="card__note">
                    진행률과 남은 원금은 상환 내역에서 표시한 <b>납입 기록</b>을 따릅니다. 회차별 원금과
                    이자는 계약 조건으로 계산합니다.
                  </p>
                </div>
              )
            })}
          </div>
        )}
      </section>

      <section>
        <div className="card__head" style={{ padding: '0 2px', marginTop: 6 }}>
          <h2 className="card__title">저축</h2>
          <button className="linkbtn" onClick={() => setSavingSheet({ open: true, saving: null })}>
            + 저축 목표 추가
          </button>
        </div>

        {data.savings.length === 0 ? (
          <div className="card">
            <p className="empty">
              등록한 저축 목표가 없습니다.
              <br />
              목표 금액과 월 납입액을 넣으면 진행률과 만기 예상액을 계산해 드립니다.
            </p>
          </div>
        ) : (
          <div className="rowlist">
            {data.savings.map((sv) => {
              const deposited = depositedFor(data.txs, sv.id)
              const s = savingState(sv, deposited)
              const shortAtTarget = sv.targetDate ? Math.max(0, sv.target - s.expectedTotal) : 0
              return (
                <div className="itemcard" key={sv.id}>
                  <div className="itemcard__head">
                    <div>
                      <div className="itemcard__name">{sv.name}</div>
                      <div className="itemcard__sub">
                        목표 {wonCompact(sv.target)}원
                        {sv.monthlyDeposit > 0 && <> · 매월 {wonCompact(sv.monthlyDeposit)}원</>}
                        {sv.annualRate > 0 && <> · 연 {sv.annualRate}%</>}
                      </div>
                    </div>
                    <button className="linkbtn" onClick={() => setSavingSheet({ open: true, saving: sv })}>
                      수정
                    </button>
                  </div>

                  <Meter
                    ratio={s.progress}
                    label={`${sv.name} 저축 진행률`}
                    left={`모은 돈 ${wonCompact(s.balance)}원`}
                    right={s.reached ? '목표 달성' : `${wonCompact(s.shortfall)}원 남음`}
                  />

                  <div className="facts">
                    <div className="fact">
                      <span className="fact__k">현재 잔액</span>
                      <span className="fact__v">{won(s.balance)}원</span>
                    </div>
                    <div className="fact">
                      <span className="fact__k">앱에 기록한 납입</span>
                      <span className="fact__v">{won(deposited)}원</span>
                    </div>
                    <div className="fact">
                      <span className="fact__k">목표까지</span>
                      <span className="fact__v">
                        {s.reached ? '달성' : s.monthsToGoal !== null ? `${s.monthsToGoal}개월` : '납입액 필요'}
                      </span>
                    </div>
                    <div className="fact">
                      <span className="fact__k">도달 예상</span>
                      <span className="fact__v">{s.reached ? '-' : ymd(s.goalDate)}</span>
                    </div>
                    <div className="fact">
                      <span className="fact__k">
                        {sv.targetDate ? '목표일 예상액' : '도달 시점 예상액'}
                      </span>
                      <span className="fact__v">{won(s.expectedTotal)}원</span>
                    </div>
                    <div className="fact">
                      <span className="fact__k">그중 이자 (세전)</span>
                      <span className="fact__v">{won(s.interest)}원</span>
                    </div>
                  </div>

                  {shortAtTarget > 0 && (
                    <div className="notice notice--warn">
                      <span className="notice__icon">⚠</span>
                      <span>
                        지금 납입액으로는 목표일까지 <b>{won(shortAtTarget)}원</b> 모자랍니다. 월 납입액을
                        약 {won(Math.ceil(shortAtTarget / Math.max(1, s.horizonMonths)))}원 늘리면 맞출 수
                        있습니다.
                      </span>
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        )}
      </section>

      {planSheet.open && (
        <PlanEditor
          plan={planSheet.plan}
          preset={planSheet.preset}
          onClose={() => setPlanSheet({ open: false, plan: null })}
        />
      )}

      {loanSheet.open && (
        <LoanEditor loan={loanSheet.loan} onClose={() => setLoanSheet({ open: false, loan: null })} />
      )}
      {scheduleLoan && <LoanSchedule loan={scheduleLoan} onClose={() => setScheduleLoanId(null)} />}

      {savingSheet.open && (
        <SavingEditor
          saving={savingSheet.saving}
          onClose={() => setSavingSheet({ open: false, saving: null })}
        />
      )}
    </>
  )
}
