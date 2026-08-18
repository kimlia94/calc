import { useState } from 'react'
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

/** 최대 100, 소수점 세 자리까지 남기고 나머지는 버린다 */
export function sanitizeRate(raw: string): string {
  let s = raw.replace(/[^\d.]/g, '')
  const dot = s.indexOf('.')
  if (dot !== -1) {
    // 소수점은 하나만
    s = s.slice(0, dot + 1) + s.slice(dot + 1).replace(/\./g, '')
  }
  const [intPart = '', decPart] = s.split('.')
  let out = intPart.slice(0, 3)
  if (decPart !== undefined) out += '.' + decPart.slice(0, 3)
  if (Number(out) > 100) out = '100'
  return out
}

/**
 * 연이율(%) 입력 — 소수점 세 자리까지 (예: 3.475).
 * 입력 중인 글자를 그대로 들고 있어야 한다. 숫자로 바꿔 되돌리면
 * "3." 을 칠 때 소수점이 사라져 소수 입력 자체가 막힌다.
 */
export function RateInput({ value, onChange }: { value: number; onChange: (n: number) => void }) {
  const [text, setText] = useState(value === 0 ? '' : String(value))
  return (
    <input
      type="text"
      inputMode="decimal"
      value={text}
      placeholder="0"
      onChange={(e) => {
        const next = sanitizeRate(e.target.value)
        setText(next)
        const n = Number(next)
        onChange(isFinite(n) ? n : 0)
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

interface ToggleProps {
  checked: boolean
  onChange: (v: boolean) => void
  label: string
  hint?: string
}

/** 켜고 끄는 한 줄 설정 */
export function Toggle({ checked, onChange, label, hint }: ToggleProps) {
  return (
    <div className="field">
      <button className="toggle" role="switch" aria-checked={checked} onClick={() => onChange(!checked)}>
        <span className="toggle__text">
          <span className="toggle__label">{label}</span>
          {hint && <span className="toggle__hint">{hint}</span>}
        </span>
        <span className="toggle__track" aria-hidden="true">
          <span className="toggle__knob" />
        </span>
      </button>
    </div>
  )
}

interface ChoiceProps<T extends string> {
  value: T
  options: { value: T; label: string }[]
  onChange: (v: T) => void
}

/** 셋 이상에서 하나 고르는 칩 모음 */
export function Choice<T extends string>({ value, options, onChange }: ChoiceProps<T>) {
  return (
    <div className="chips">
      {options.map((o) => (
        <button key={o.value} className="chip" aria-pressed={value === o.value} onClick={() => onChange(o.value)}>
          {o.label}
        </button>
      ))}
    </div>
  )
}
