import { won } from '../lib/money'
import type { CategorySlice } from '../lib/stats'

/**
 * 카테고리별 금액 — 크기 비교이므로 한 계열 한 색(파랑 450)을 쓴다.
 * 카테고리는 순서가 없는 이름값이라 색 램프로 크기를 겹쳐 칠하지 않는다.
 * 모든 값은 막대 옆에 직접 붙어 있어 도구설명 없이도 읽힌다.
 */
export function CategoryBars({ slices }: { slices: CategorySlice[] }) {
  const max = slices.reduce((m, s) => Math.max(m, s.amount), 0)
  if (max <= 0) return null
  return (
    <div className="bars">
      {slices.map((s) => (
        <div className="bar" key={s.id}>
          <div className="bar__name">{s.name}</div>
          <div className="bar__value">
            {won(s.amount)}원 · {Math.round(s.ratio * 100)}%
          </div>
          <div className="bar__track">
            <div className="bar__fill" style={{ width: `${Math.max(1, (s.amount / max) * 100)}%` }} />
          </div>
        </div>
      ))}
    </div>
  )
}

/** 같은 값을 표로 — 색에 의존하지 않는 대체 보기 */
export function CategoryTable({ slices }: { slices: CategorySlice[] }) {
  const total = slices.reduce((s, x) => s + x.amount, 0)
  return (
    <div className="tablewrap">
      <table className="data">
        <thead>
          <tr>
            <th>카테고리</th>
            <th>금액</th>
            <th>비중</th>
          </tr>
        </thead>
        <tbody>
          {slices.map((s) => (
            <tr key={s.id}>
              <td>{s.name}</td>
              <td>{won(s.amount)}</td>
              <td>{Math.round(s.ratio * 100)}%</td>
            </tr>
          ))}
          <tr>
            <td>합계</td>
            <td>{won(total)}</td>
            <td>100%</td>
          </tr>
        </tbody>
      </table>
    </div>
  )
}
