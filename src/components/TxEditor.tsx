import { useMemo, useState } from 'react'
import { CAT_LOAN, CAT_SAVING } from '../lib/defaults'
import { todayISO } from '../lib/date'
import { useStore } from '../lib/store'
import type { Tx, TxKind } from '../types'
import { Field, AmountInput } from './fields'
import { Sheet } from './Sheet'

/** 예정에서 넘어올 때 미리 채워 둘 값 */
export type TxPrefill = Partial<Pick<Tx, 'date' | 'kind' | 'amount' | 'categoryId' | 'memo' | 'planId' | 'loanId'>>

interface Props {
  /** 수정할 거래. 새로 넣을 때는 null */
  tx: Tx | null
  /** 새 거래의 기본 날짜 */
  defaultDate?: string
  /** 새 거래에 미리 채워 둘 값 (예정에서 기록할 때) */
  prefill?: TxPrefill
  onClose: () => void
}

/** 연결 대상: 'none' | `s:저축id` | `l:대출id` */
function linkKey(tx: Tx | null): string {
  if (tx?.savingId) return `s:${tx.savingId}`
  if (tx?.loanId) return `l:${tx.loanId}`
  return 'none'
}

export function TxEditor({ tx, defaultDate, prefill, onClose }: Props) {
  const { data, addTx, updateTx, removeTx, addCategory } = useStore()
  const [kind, setKind] = useState<TxKind>(tx?.kind ?? prefill?.kind ?? 'expense')
  const [amount, setAmount] = useState(tx?.amount ?? prefill?.amount ?? 0)
  const [date, setDate] = useState(tx?.date ?? prefill?.date ?? defaultDate ?? todayISO())
  const [categoryId, setCategoryId] = useState(tx?.categoryId ?? prefill?.categoryId ?? '')
  const [memo, setMemo] = useState(tx?.memo ?? prefill?.memo ?? '')
  const [link, setLink] = useState(
    linkKey(tx) === 'none' && prefill?.loanId ? `l:${prefill.loanId}` : linkKey(tx),
  )
  const [newCat, setNewCat] = useState('')
  const [adding, setAdding] = useState(false)

  const cats = useMemo(
    () => data.categories.filter((c) => c.kind === kind && (!c.hidden || c.id === categoryId)),
    [data.categories, kind, categoryId],
  )

  // 저축·대출에 연결하면 카테고리는 그에 맞게 고정된다
  const linkedCat = link.startsWith('s:') ? CAT_SAVING : link.startsWith('l:') ? CAT_LOAN : null
  const effectiveCat = linkedCat ?? categoryId
  const selectable = cats.filter((c) => c.id !== CAT_SAVING && c.id !== CAT_LOAN)
  const canSave = amount > 0 && !!effectiveCat

  function switchKind(next: TxKind) {
    setKind(next)
    setCategoryId('')
    if (next === 'income') setLink('none')
  }

  function save() {
    if (!canSave) return
    const payload = {
      date,
      kind,
      amount,
      categoryId: effectiveCat,
      memo: memo.trim(),
      savingId: link.startsWith('s:') ? link.slice(2) : undefined,
      loanId: link.startsWith('l:') ? link.slice(2) : undefined,
      // 예정에서 기록한 거래는 그 예정에 매달아 두어야 '기록됨' 으로 뜬다
      planId: tx?.planId ?? prefill?.planId,
    }
    if (tx) updateTx({ ...payload, id: tx.id })
    else addTx(payload)
    onClose()
  }

  function commitNewCategory() {
    const name = newCat.trim()
    if (!name) {
      setAdding(false)
      return
    }
    // 방금 만든 카테고리를 바로 선택 상태로 둔다
    setCategoryId(addCategory(name, kind))
    setNewCat('')
    setAdding(false)
  }

  return (
    <Sheet
      title={tx ? '거래 수정' : '거래 입력'}
      onClose={onClose}
      footer={
        <>
          {tx && (
            <button
              className="btn btn--danger"
              style={{ width: 'auto', flex: '0 0 92px' }}
              onClick={() => {
                removeTx(tx.id)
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
        <button aria-pressed={kind === 'expense'} onClick={() => switchKind('expense')}>
          <i className="dot dot--expense" /> 지출
        </button>
        <button aria-pressed={kind === 'income'} onClick={() => switchKind('income')}>
          <i className="dot dot--income" /> 수입
        </button>
      </div>

      <Field label="금액">
        <AmountInput value={amount} onChange={setAmount} big />
      </Field>

      <Field label="날짜">
        <input type="date" value={date} max="2999-12-31" onChange={(e) => setDate(e.target.value || todayISO())} />
      </Field>

      {kind === 'expense' && (data.savings.length > 0 || data.loans.length > 0) && (
        <Field
          label="저축·대출 연결 (선택)"
          hint={linkedCat ? '연결하면 카테고리가 자동으로 정해집니다.' : undefined}
        >
          <select value={link} onChange={(e) => setLink(e.target.value)}>
            <option value="none">연결 없음</option>
            {data.savings.length > 0 && (
              <optgroup label="저축 납입">
                {data.savings.map((s) => (
                  <option key={s.id} value={`s:${s.id}`}>
                    {s.name}
                  </option>
                ))}
              </optgroup>
            )}
            {data.loans.length > 0 && (
              <optgroup label="대출 상환">
                {data.loans.map((l) => (
                  <option key={l.id} value={`l:${l.id}`}>
                    {l.name}
                  </option>
                ))}
              </optgroup>
            )}
          </select>
        </Field>
      )}

      {!linkedCat && (
        <div className="field">
          <span className="field__label">카테고리</span>
          <div className="chips">
            {selectable.map((c) => (
              <button
                key={c.id}
                className="chip"
                aria-pressed={categoryId === c.id}
                onClick={() => setCategoryId(c.id)}
              >
                {c.name}
              </button>
            ))}
            {adding ? (
              <input
                type="text"
                autoFocus
                value={newCat}
                placeholder="새 카테고리"
                style={{ width: 140, minHeight: 38, padding: '7px 10px' }}
                onChange={(e) => setNewCat(e.target.value.slice(0, 12))}
                onBlur={commitNewCategory}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') commitNewCategory()
                }}
              />
            ) : (
              <button className="chip chip--add" onClick={() => setAdding(true)}>
                + 추가
              </button>
            )}
          </div>
        </div>
      )}

      <Field label="메모 (선택)">
        <input
          type="text"
          value={memo}
          placeholder="어디에 썼는지 한 줄"
          onChange={(e) => setMemo(e.target.value.slice(0, 60))}
        />
      </Field>
    </Sheet>
  )
}
