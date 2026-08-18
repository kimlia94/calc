import { useState } from 'react'
import { monthLabel, monthLabelShort } from '../lib/date'
import { won, wonCompact, wonSigned } from '../lib/money'
import type { MonthPoint } from '../lib/stats'

/** 눈금이 딱 떨어지도록 상한을 올려 잡는다 */
function niceMax(v: number): number {
  if (v <= 0) return 1
  const exp = Math.floor(Math.log10(v))
  const base = Math.pow(10, exp)
  const n = v / base
  const step = n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10
  return step * base
}

/**
 * 월별 수입/지출 — 서로 다른 두 계열이라 카테고리형 두 슬롯(파랑·주황)을 쓴다.
 * 축은 하나뿐이고, 두 계열은 같은 원 단위 축을 함께 읽는다.
 * 막대를 누르면 그 달의 값이 아래 줄에 그대로 나온다.
 */
export function MonthlyColumns({ points }: { points: MonthPoint[] }) {
  const last = points.length - 1
  const [picked, setPicked] = useState<number>(last)
  const i = Math.min(Math.max(picked, 0), Math.max(last, 0))

  const peak = points.reduce((m, p) => Math.max(m, p.income, p.expense), 0)
  const top = niceMax(peak)
  const h = (v: number) => `${Math.max(v > 0 ? 2 : 0, (v / top) * 100)}%`
  const sel = points[i]

  return (
    <>
      <div className="legend" style={{ marginBottom: 8 }}>
        <span>
          <i className="dot dot--income" /> 수입
        </span>
        <span>
          <i className="dot dot--expense" /> 지출
        </span>
      </div>

      <div className="columns">
        <div className="columns__plot">
          <div className="columns__grid" aria-hidden="true">
            {[1, 0.5].map((f) => (
              <div key={f} className="columns__gridline" style={{ top: `${(1 - f) * 100}%` }}>
                <span className="columns__gridlabel">{wonCompact(top * f)}</span>
              </div>
            ))}
          </div>
          <div className="columns__bands">
            {points.map((p, idx) => (
              <button
                key={p.month}
                className="band"
                aria-pressed={idx === i}
                aria-label={`${monthLabel(p.month)} 수입 ${won(p.income)}원, 지출 ${won(p.expense)}원`}
                onClick={() => setPicked(idx)}
              >
                <span className="band__bar band__bar--income" style={{ height: h(p.income) }} />
                <span className="band__bar band__bar--expense" style={{ height: h(p.expense) }} />
              </button>
            ))}
          </div>
        </div>
        <div className="columns__axis" aria-hidden="true">
          {points.map((p, idx) => (
            <span key={p.month} className={idx === i ? 'columns__tick columns__tick--on' : 'columns__tick'}>
              {monthLabelShort(p.month)}
            </span>
          ))}
        </div>
      </div>

      {sel && (
        <div className="callout">
          <span>{monthLabel(sel.month)}</span>
          <span>
            수입 <b>{won(sel.income)}</b>
          </span>
          <span>
            지출 <b>{won(sel.expense)}</b>
          </span>
          <span>
            잔액 <b>{wonSigned(sel.income - sel.expense)}</b>
          </span>
        </div>
      )}
    </>
  )
}

/** 같은 값을 표로 — 색에 의존하지 않는 대체 보기 */
export function MonthlyTable({ points }: { points: MonthPoint[] }) {
  return (
    <div className="tablewrap">
      <table className="data">
        <thead>
          <tr>
            <th>월</th>
            <th>수입</th>
            <th>지출</th>
            <th>잔액</th>
          </tr>
        </thead>
        <tbody>
          {[...points].reverse().map((p) => (
            <tr key={p.month}>
              <td>{monthLabel(p.month)}</td>
              <td>{won(p.income)}</td>
              <td>{won(p.expense)}</td>
              <td>{wonSigned(p.income - p.expense)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
