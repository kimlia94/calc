import { useState } from 'react'
import { CategoryBars, CategoryTable } from '../components/CategoryBars'
import { MonthlyColumns, MonthlyTable } from '../components/MonthlyColumns'
import { monthLabel, recentMonths } from '../lib/date'
import { won, wonSigned } from '../lib/money'
import { categoryBreakdown, monthlySeries, monthTotals } from '../lib/stats'
import { useStore } from '../lib/store'

export function Stats({ month }: { month: string }) {
  const { data } = useStore()
  const [trendTable, setTrendTable] = useState(false)
  const [catTable, setCatTable] = useState(false)
  const [catKind, setCatKind] = useState<'expense' | 'income'>('expense')

  const months = recentMonths(month, 6)
  const points = monthlySeries(data.txs, months)
  const slices = categoryBreakdown(data.txs, data.categories, month, catKind)
  const now = monthTotals(data.txs, month)

  const shownMonths = points.filter((p) => p.income > 0 || p.expense > 0).length
  const avgExpense = shownMonths > 0 ? points.reduce((s, p) => s + p.expense, 0) / shownMonths : 0

  return (
    <>
      <section className="card">
        <div className="card__head">
          <h2 className="card__title">최근 6개월 수입과 지출</h2>
          <button className="linkbtn" onClick={() => setTrendTable((v) => !v)}>
            {trendTable ? '그래프 보기' : '표 보기'}
          </button>
        </div>
        {shownMonths === 0 ? (
          <p className="empty">최근 6개월에 기록이 없습니다.</p>
        ) : trendTable ? (
          <MonthlyTable points={points} />
        ) : (
          <MonthlyColumns key={month} points={points} />
        )}
        {shownMonths > 0 && (
          <p className="card__note" style={{ display: 'block', marginTop: 10 }}>
            기록이 있는 {shownMonths}개월 평균 지출 {won(avgExpense)}원
          </p>
        )}
      </section>

      <section className="card">
        <div className="card__head">
          <h2 className="card__title">{monthLabel(month)} 카테고리</h2>
          <button className="linkbtn" onClick={() => setCatTable((v) => !v)}>
            {catTable ? '그래프 보기' : '표 보기'}
          </button>
        </div>

        <div className="segmented" style={{ marginBottom: 14 }}>
          <button aria-pressed={catKind === 'expense'} onClick={() => setCatKind('expense')}>
            지출
          </button>
          <button aria-pressed={catKind === 'income'} onClick={() => setCatKind('income')}>
            수입
          </button>
        </div>

        {slices.length === 0 ? (
          <p className="empty">이 달에 기록한 {catKind === 'expense' ? '지출' : '수입'}이 없습니다.</p>
        ) : catTable ? (
          <CategoryTable slices={slices} />
        ) : (
          <CategoryBars slices={slices} />
        )}
      </section>

      <section className="card">
        <h2 className="card__title" style={{ marginBottom: 10 }}>
          {monthLabel(month)} 돈의 흐름
        </h2>
        <div className="tablewrap">
          <table className="data">
            <tbody>
              <tr>
                <td>수입</td>
                <td>{won(now.income)}</td>
              </tr>
              <tr>
                <td>순수 소비</td>
                <td>{won(now.spending)}</td>
              </tr>
              <tr>
                <td>저축 납입</td>
                <td>{won(now.savingOut)}</td>
              </tr>
              <tr>
                <td>대출 상환</td>
                <td>{won(now.loanOut)}</td>
              </tr>
              <tr>
                <td>남은 돈</td>
                <td>{wonSigned(now.net)}</td>
              </tr>
            </tbody>
          </table>
        </div>
        <p className="card__note" style={{ display: 'block', marginTop: 8 }}>
          저축과 대출 상환도 지갑에서 나간 돈이라 지출에 함께 넣고, 순수 소비만 따로 뽑아 보여줍니다.
        </p>
      </section>
    </>
  )
}
