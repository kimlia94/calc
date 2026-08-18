import { useMemo, useState } from 'react'
import { CAT_LOAN, CAT_SAVING } from '../lib/defaults'
import { dateInMonth } from '../lib/upcoming'
import { dayLabel, thisMonth } from '../lib/date'
import { useStore } from '../lib/store'
import type { Plan, TxKind } from '../types'
import { AmountInput, Field, Toggle } from './fields'
import { Sheet } from './Sheet'

interface Props {
  plan: Plan | null
  /** 새로 만들 때 미리 채워 둘 값 (월급·카드값 빠른 추가) */
  preset?: { name: string; kind: TxKind; day: number; auto: boolean }
  onClose: () => void
}

export function PlanEditor({ plan, preset, onClose }: Props) {
  const { data, addPlan, updatePlan, removePlan } = useStore()
  const [name, setName] = useState(plan?.name ?? preset?.name ?? '')
  const [kind, setKind] = useState<TxKind>(plan?.kind ?? preset?.kind ?? 'expense')
  const [amount, setAmount] = useState(plan?.amount ?? 0)
  const [day, setDay] = useState(plan?.day ?? preset?.day ?? 25)
  const [auto, setAuto] = useState(plan?.auto ?? preset?.auto ?? true)
  const [active, setActive] = useState(plan?.active ?? true)
  const [categoryId, setCategoryId] = useState(plan?.categoryId ?? '')

  const cats = useMemo(
    () =>
      data.categories.filter(
        (c) => c.kind === kind && c.id !== CAT_SAVING && c.id !== CAT_LOAN && (!c.hidden || c.id === categoryId),
      ),
    [data.categories, kind, categoryId],
  )

  // 카테고리를 아직 안 골랐으면 급여/기타를 기본으로 잡아 준다
  const fallback = cats.find((c) => (kind === 'income' ? c.name === '급여' : c.name === '주거/통신')) ?? cats[0]
  const effectiveCat = categoryId || fallback?.id || ''
  const canSave = name.trim().length > 0 && amount > 0 && !!effectiveCat

  function save() {
    if (!canSave) return
    const payload = { name: name.trim(), kind, amount, day, categoryId: effectiveCat, auto, active }
    if (plan) updatePlan({ ...payload, id: plan.id })
    else addPlan(payload)
    onClose()
  }

  return (
    <Sheet
      title={plan ? '예정 수정' : '예정 추가'}
      onClose={onClose}
      footer={
        <>
          {plan && (
            <button
              className="btn btn--danger"
              style={{ width: 'auto', flex: '0 0 92px' }}
              onClick={() => {
                removePlan(plan.id)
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
      <div className="segmented" style={{ marginBottom: 14 }}>
        <button
          aria-pressed={kind === 'expense'}
          onClick={() => {
            setKind('expense')
            setCategoryId('')
          }}
        >
          <i className="dot dot--expense" /> 나갈 돈
        </button>
        <button
          aria-pressed={kind === 'income'}
          onClick={() => {
            setKind('income')
            setCategoryId('')
          }}
        >
          <i className="dot dot--income" /> 들어올 돈
        </button>
      </div>

      <Field label="이름" hint="월급, 카드값, 관리비처럼 알아볼 이름">
        <input
          type="text"
          value={name}
          placeholder={kind === 'income' ? '월급' : '카드값'}
          onChange={(e) => setName(e.target.value.slice(0, 20))}
        />
      </Field>

      <Field label={kind === 'income' ? '예상 금액' : '예상 금액'} hint="달마다 다르면 평소 금액을 넣어 두세요">
        <AmountInput value={amount} onChange={setAmount} big />
      </Field>

      <Field label="매달 며칠" hint={`이번 달은 ${dayLabel(dateInMonth(thisMonth(), day))}입니다. 그 달에 없는 날짜는 말일로 당깁니다.`}>
        <select value={day} onChange={(e) => setDay(Number(e.target.value))}>
          {Array.from({ length: 31 }, (_, i) => i + 1).map((d) => (
            <option key={d} value={d}>
              {d}일
            </option>
          ))}
        </select>
      </Field>

      <div className="field">
        <span className="field__label">카테고리</span>
        <div className="chips">
          {cats.map((c) => (
            <button
              key={c.id}
              className="chip"
              aria-pressed={effectiveCat === c.id}
              onClick={() => setCategoryId(c.id)}
            >
              {c.name}
            </button>
          ))}
        </div>
      </div>

      <Toggle
        checked={auto}
        onChange={setAuto}
        label={kind === 'income' ? '자동으로 입금됨' : '자동이체로 빠져나감'}
        hint="자동이면 날짜만 알려 드리고, 아니면 직접 옮기라고 알려 드립니다."
      />

      <Toggle
        checked={active}
        onChange={setActive}
        label="사용 중"
        hint="끄면 홈의 예정 목록에서 빠집니다. 기록은 그대로 남습니다."
      />
    </Sheet>
  )
}
