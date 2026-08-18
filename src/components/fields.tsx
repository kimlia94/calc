import type { ReactNode } from 'react'
import { parseAmount } from '../lib/money'

export function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className="field">
      <span className="field__label">{label}</span>
      {children}
      {hint && <span className="field__hint">{hint}</span>}
    </label>
  )
}

interface AmountProps {
  value: number
  onChange: (n: number) => void
  big?: boolean
  placeholder?: string
}

/** 천단위가 자동으로 찍히는 금액 입력. 안드로이드에서 숫자 키패드가 뜬다. */
export function AmountInput({ value, onChange, big, placeholder = '0' }: AmountProps) {
  return (
    <input
      type="text"
      inputMode="numeric"
      className={big ? 'amountinput' : undefined}
      value={value === 0 ? '' : value.toLocaleString('ko-KR')}
      placeholder={placeholder}
      onChange={(e) => onChange(parseAmount(e.target.value))}
      onFocus={(e) => e.currentTarget.select()}
    />
  )
}

interface RateProps {
  value: number
  onChange: (n: number) => void
}

/** 연이율(%) 입력 — 소수 한 자리까지 */
export function RateInput({ value, onChange }: RateProps) {
  return (
    <input
      type="text"
      inputMode="decimal"
      value={value === 0 ? '' : String(value)}
      placeholder="0"
      onChange={(e) => {
        const cleaned = e.target.value.replace(/[^\d.]/g, '')
        const n = Number(cleaned)
        onChange(isFinite(n) ? Math.min(n, 100) : 0)
      }}
    />
  )
}

/** 개월 수 입력 */
export function MonthsInput({ value, onChange }: { value: number; onChange: (n: number) => void }) {
  return (
    <input
      type="text"
      inputMode="numeric"
      value={value === 0 ? '' : String(value)}
      placeholder="0"
      onChange={(e) => {
        const digits = e.target.value.replace(/[^\d]/g, '')
        onChange(Math.min(Number(digits) || 0, 600))
      }}
    />
  )
}
