import { useState } from 'react'
import { LoanEditor, SavingEditor } from '../components/AssetEditors'
import { Meter } from '../components/Meter'
import { fromISO } from '../lib/date'
import { loanState, savingState } from '../lib/finance'
import { won, wonCompact } from '../lib/money'
import { depositedFor, repaidFor } from '../lib/stats'
import { useStore } from '../lib/store'
import type { Loan, Saving } from '../types'

function ymd(iso: string | null): string {
  if (!iso) return '-'
  const d = fromISO(iso)
  return `${d.getFullYear()}.${d.getMonth() + 1}.${d.getDate()}`
}

export function Assets() {
  const { data } = useStore()
  const [loanSheet, setLoanSheet] = useState<{ open: boolean; loan: Loan | null }>({ open: false, loan: null })
  const [savingSheet, setSavingSheet] = useState<{ open: boolean; saving: Saving | null }>({
    open: false,
    saving: null,
  })

  return (
    <>
      <section>
        <div className="card__head" style={{ padding: '0 2px' }}>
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
              return (
                <div className="itemcard" key={l.id}>
                  <div className="itemcard__head">
                    <div>
                      <div className="itemcard__name">{l.name}</div>
                      <div className="itemcard__sub">
                        {wonCompact(l.principal)}원 · 연 {l.annualRate}% · {l.termMonths}개월 · 원리금균등
                      </div>
                    </div>
                    <button className="linkbtn" onClick={() => setLoanSheet({ open: true, loan: l })}>
                      수정
                    </button>
                  </div>

                  <Meter
                    ratio={s.progress}
                    label={`${l.name} 상환 진행률`}
                    left={`갚은 원금 ${wonCompact(s.paidPrincipal)}원`}
                    right={s.done ? '상환 완료' : `${s.paidCount} / ${l.termMonths}회`}
                  />

                  <div className="facts">
                    <div className="fact">
                      <span className="fact__k">남은 원금</span>
                      <span className="fact__v">{won(s.remainingBalance)}원</span>
                    </div>
                    <div className="fact">
                      <span className="fact__k">월 상환액</span>
                      <span className="fact__v">{won(s.monthlyPayment)}원</span>
                    </div>
                    <div className="fact">
                      <span className="fact__k">다음 회차 원금</span>
                      <span className="fact__v">{won(s.nextPrincipal)}원</span>
                    </div>
                    <div className="fact">
                      <span className="fact__k">다음 회차 이자</span>
                      <span className="fact__v">{won(s.nextInterest)}원</span>
                    </div>
                    <div className="fact">
                      <span className="fact__k">남은 회차</span>
                      <span className="fact__v">{s.remainingCount}회</span>
                    </div>
                    <div className="fact">
                      <span className="fact__k">다음 상환일</span>
                      <span className="fact__v">{ymd(s.nextDueDate)}</span>
                    </div>
                    <div className="fact">
                      <span className="fact__k">전체 기간 이자</span>
                      <span className="fact__v">{won(s.totalInterest)}원</span>
                    </div>
                    <div className="fact">
                      <span className="fact__k">앱에 기록한 상환</span>
                      <span className="fact__v">{won(repaid)}원</span>
                    </div>
                  </div>

                  <p className="card__note">
                    진행률과 잔액은 계약 조건(원리금균등)에 따른 예정 기준입니다. 실제 납입 기록은 거래에서
                    이 대출에 연결하면 위 마지막 칸에 쌓입니다.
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

      {loanSheet.open && (
        <LoanEditor loan={loanSheet.loan} onClose={() => setLoanSheet({ open: false, loan: null })} />
      )}
      {savingSheet.open && (
        <SavingEditor
          saving={savingSheet.saving}
          onClose={() => setSavingSheet({ open: false, saving: null })}
        />
      )}
    </>
  )
}
