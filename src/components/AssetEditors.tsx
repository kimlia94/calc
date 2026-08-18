import { useState } from 'react'
import { todayISO } from '../lib/date'
import { loanSchedule, METHOD_HINT, METHOD_LABEL, simpleInterest } from '../lib/finance'
import { won } from '../lib/money'
import { useStore } from '../lib/store'
import type { Loan, RepaymentMethod, Saving } from '../types'
import { AmountInput, Choice, Field, MonthsInput, RateInput, Toggle } from './fields'
import { Sheet } from './Sheet'

/* ---------------------------------- 대출 ---------------------------------- */

const METHOD_OPTIONS: { value: RepaymentMethod; label: string }[] = [
  { value: 'equalPayment', label: METHOD_LABEL.equalPayment },
  { value: 'equalPrincipal', label: METHOD_LABEL.equalPrincipal },
  { value: 'maturityLump', label: METHOD_LABEL.maturityLump },
]

export function LoanEditor({ loan, onClose }: { loan: Loan | null; onClose: () => void }) {
  const { addLoan, updateLoan, removeLoan } = useStore()
  const [name, setName] = useState(loan?.name ?? '')
  const [principal, setPrincipal] = useState(loan?.principal ?? 0)
  const [rate, setRate] = useState(loan?.annualRate ?? 0)
  const [term, setTerm] = useState(loan?.termMonths ?? 0)
  const [start, setStart] = useState(loan?.startDate ?? todayISO())
  const [method, setMethod] = useState<RepaymentMethod>(loan?.method ?? 'equalPayment')
  const [autoDebit, setAutoDebit] = useState(loan?.autoDebit ?? false)

  const canSave = name.trim().length > 0 && principal > 0 && term > 0

  // 미리보기는 실제 스케줄에서 뽑는다. 화면에 보이는 숫자와 나중에 계산되는 숫자가 달라지지 않는다.
  const preview = canSave
    ? loanSchedule({
        id: loan?.id ?? 'preview',
        name: name.trim(),
        principal,
        annualRate: rate,
        termMonths: term,
        startDate: start,
        method,
        autoDebit,
        payments: [],
      })
    : []
  const first = preview[0]
  const last = preview[preview.length - 1]
  const totalInterest = preview.reduce((s, row) => s + row.interest, 0)

  function save() {
    if (!canSave) return
    const payload = {
      name: name.trim(),
      principal,
      annualRate: rate,
      termMonths: term,
      startDate: start,
      method,
      autoDebit,
    }
    // 상환 조건이 바뀌면 회차 수가 달라질 수 있어, 범위를 벗어난 납입 기록은 걸러낸다
    if (loan) {
      updateLoan({ ...payload, id: loan.id, payments: loan.payments.filter((p) => p.round <= term) })
    } else {
      addLoan({ ...payload, payments: [] })
    }
    onClose()
  }

  return (
    <Sheet
      title={loan ? '대출 수정' : '대출 추가'}
      onClose={onClose}
      footer={
        <>
          {loan && (
            <button
              className="btn btn--danger"
              style={{ width: 'auto', flex: '0 0 92px' }}
              onClick={() => {
                removeLoan(loan.id)
                onClose()
              }}
            >
              삭제
            </button>
          )}
          <button className="btn btn--primary" onClick={save} disabled={!canSave}>
            저장
          </button>
        </>
      }
    >
      <Field label="이름">
        <input
          type="text"
          value={name}
          placeholder="예: 전세자금대출"
          onChange={(e) => setName(e.target.value.slice(0, 20))}
        />
      </Field>

      <Field label="대출 원금 (원)">
        <AmountInput value={principal} onChange={setPrincipal} />
      </Field>

      <Field label="연이율 (%)" hint="소수점 세 자리까지 넣을 수 있습니다 (예: 3.475). 모르면 0 으로 두어도 됩니다.">
        <RateInput value={rate} onChange={setRate} />
      </Field>

      <div className="field">
        <span className="field__label">상환 방식</span>
        <Choice value={method} options={METHOD_OPTIONS} onChange={setMethod} />
        <span className="field__hint">{METHOD_HINT[method]}</span>
      </div>

      <Field label="상환 기간 (개월)" hint="30년이면 360 개월입니다.">
        <MonthsInput value={term} onChange={setTerm} />
      </Field>

      <Field label="첫 상환일" hint="이 날짜를 기준으로 회차별 상환일이 매겨집니다.">
        <input type="date" value={start} onChange={(e) => setStart(e.target.value || todayISO())} />
      </Field>

      <Toggle
        checked={autoDebit}
        onChange={setAutoDebit}
        label="자동이체로 빠져나감"
        hint={autoDebit ? '상환일에 자동으로 나갑니다' : '상환일에 직접 내야 하는 대출입니다'}
      />

      {canSave && first && last && (
        <div className="notice">
          <span className="notice__icon">📌</span>
          <span>
            {METHOD_LABEL[method]} 기준{' '}
            {method === 'equalPrincipal' ? (
              <>
                첫 회차 <b>{won(first.payment)}원</b> → 마지막 회차 <b>{won(last.payment)}원</b>
              </>
            ) : method === 'maturityLump' ? (
              <>
                매달 이자 <b>{won(first.payment)}원</b>, 마지막 회차에 원금까지{' '}
                <b>{won(last.payment)}원</b>
              </>
            ) : (
              <>
                월 상환액 <b>{won(first.payment)}원</b>
              </>
            )}
            . 전체 기간 이자 합계 <b>{won(totalInterest)}원</b>입니다.
          </span>
        </div>
      )}
    </Sheet>
  )
}

/* ---------------------------------- 저축 ---------------------------------- */

export function SavingEditor({ saving, onClose }: { saving: Saving | null; onClose: () => void }) {
  const { addSaving, updateSaving, removeSaving } = useStore()
  const [name, setName] = useState(saving?.name ?? '')
  const [target, setTarget] = useState(saving?.target ?? 0)
  const [opening, setOpening] = useState(saving?.openingBalance ?? 0)
  const [monthly, setMonthly] = useState(saving?.monthlyDeposit ?? 0)
  const [rate, setRate] = useState(saving?.annualRate ?? 0)
  const [targetDate, setTargetDate] = useState(saving?.targetDate ?? '')

  const canSave = name.trim().length > 0 && target > 0
  const months = monthly > 0 ? Math.ceil(Math.max(0, target - opening) / monthly) : 0
  const interest = simpleInterest(opening, monthly, rate, months)

  function save() {
    if (!canSave) return
    const payload = {
      name: name.trim(),
      target,
      openingBalance: opening,
      monthlyDeposit: monthly,
      annualRate: rate,
      targetDate: targetDate || undefined,
    }
    if (saving) updateSaving({ ...payload, id: saving.id })
    else addSaving(payload)
    onClose()
  }

  return (
    <Sheet
      title={saving ? '저축 목표 수정' : '저축 목표 추가'}
      onClose={onClose}
      footer={
        <>
          {saving && (
            <button
              className="btn btn--danger"
              style={{ width: 'auto', flex: '0 0 92px' }}
              onClick={() => {
                removeSaving(saving.id)
                onClose()
              }}
            >
              삭제
            </button>
          )}
          <button className="btn btn--primary" onClick={save} disabled={!canSave}>
            저장
          </button>
        </>
      }
    >
      <Field label="이름">
        <input
          type="text"
          value={name}
          placeholder="예: 비상금, 여행 자금"
          onChange={(e) => setName(e.target.value.slice(0, 20))}
        />
      </Field>

      <Field label="목표 금액 (원)">
        <AmountInput value={target} onChange={setTarget} />
      </Field>

      <Field label="이미 모은 금액 (원)" hint="앱에 기록하기 전까지 모아둔 금액입니다.">
        <AmountInput value={opening} onChange={setOpening} />
      </Field>

      <Field label="월 납입액 (원)" hint="목표 도달 시점을 여기서 계산합니다.">
        <AmountInput value={monthly} onChange={setMonthly} />
      </Field>

      <Field label="연이율 (%)" hint="세전 단리로 계산합니다. 모르면 0 으로 두세요.">
        <RateInput value={rate} onChange={setRate} />
      </Field>

      <Field label="목표일 (선택)" hint="비워두면 월 납입액으로 도달 시점을 추정합니다.">
        <input type="date" value={targetDate} onChange={(e) => setTargetDate(e.target.value)} />
      </Field>

      {canSave && monthly > 0 && (
        <div className="notice">
          <span className="notice__icon">📌</span>
          <span>
            지금 조건이면 약 <b>{months}개월</b> 뒤 목표에 닿습니다
            {rate > 0 && <> (그 사이 세전 이자 약 {won(interest)}원)</>}.
          </span>
        </div>
      )}
    </Sheet>
  )
}
