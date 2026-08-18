import { pct } from '../lib/money'

interface Props {
  /** 0..1 */
  ratio: number
  /** 트랙 왼쪽 위에 붙는 설명 */
  left: string
  /** 트랙 오른쪽 위에 붙는 값 */
  right: string
  label: string
}

/**
 * 한계값에 대한 하나의 비율 — 원형 그래프가 아니라 미터로 읽는다.
 * 트랙은 채움과 같은 램프의 밝은 단계라서 막대 전체에서 상태가 보인다.
 */
export function Meter({ ratio, left, right, label }: Props) {
  const p = pct(ratio)
  const full = p >= 100
  return (
    <div className="meter">
      <div className="meter__row">
        <span>{left}</span>
        <span>{right}</span>
      </div>
      <div
        className="meter__track"
        role="meter"
        aria-label={label}
        aria-valuenow={p}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuetext={`${p}%`}
      >
        <div className={full ? 'meter__fill meter__fill--full' : 'meter__fill'} style={{ width: `${p}%` }} />
      </div>
    </div>
  )
}
