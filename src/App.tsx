import { useEffect, useRef, useState } from 'react'
import type { ComponentType } from 'react'
import { App as CapacitorApp } from '@capacitor/app'
import { Capacitor } from '@capacitor/core'
import {
  IconHome,
  IconList,
  IconPlus,
  IconSettings,
  IconStats,
  IconWalletCards,
} from './components/icons'
import { TxEditor } from './components/TxEditor'
import type { TxPrefill } from './components/TxEditor'
import { popBackHandler } from './lib/backstack'
import { addMonths, monthLabel, thisMonth, todayISO } from './lib/date'
import { useStore } from './lib/store'
import { Assets } from './screens/Assets'
import { Home } from './screens/Home'
import { Settings } from './screens/Settings'
import { Stats } from './screens/Stats'
import { Transactions } from './screens/Transactions'
import type { Tx } from './types'

type Tab = 'home' | 'list' | 'stats' | 'assets' | 'settings'

const TABS: { key: Tab; Icon: ComponentType<{ size?: number }>; label: string }[] = [
  { key: 'home', Icon: IconHome, label: '홈' },
  { key: 'list', Icon: IconList, label: '내역' },
  { key: 'stats', Icon: IconStats, label: '통계' },
  { key: 'assets', Icon: IconWalletCards, label: '자산' },
  { key: 'settings', Icon: IconSettings, label: '설정' },
]

/** 월 필터가 걸리는 화면들 */
const MONTH_SCOPED: Tab[] = ['home', 'list', 'stats']

export default function App() {
  const { ready } = useStore()
  const [tab, setTab] = useState<Tab>('home')
  const [month, setMonth] = useState(thisMonth())
  const [editor, setEditor] = useState<{ open: boolean; tx: Tx | null; prefill?: TxPrefill }>({
    open: false,
    tx: null,
  })
  const closeEditor = () => setEditor({ open: false, tx: null })

  const scoped = MONTH_SCOPED.includes(tab)
  const current = thisMonth()

  // 안드로이드 뒤로가기: 열린 시트 → 홈 탭 → 앱 종료 순서로 처리한다
  const tabRef = useRef(tab)
  tabRef.current = tab
  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return
    let remove: (() => void) | undefined
    void CapacitorApp.addListener('backButton', () => {
      if (popBackHandler()) return
      if (tabRef.current !== 'home') {
        setTab('home')
        return
      }
      void CapacitorApp.exitApp()
    }).then((handle) => {
      remove = () => void handle.remove()
    })
    return () => remove?.()
  }, [])

  // 지난 달을 보는 중이면 그 달의 1일을, 이번 달이면 오늘을 기본 날짜로 준다
  const defaultDate = month === current ? todayISO() : `${month}-01`

  if (!ready) {
    return (
      <div className="app">
        <main className="main">
          <p className="empty">불러오는 중…</p>
        </main>
      </div>
    )
  }

  return (
    <div className="app">
      <header className="topbar">
        {scoped ? (
          <>
            <p className="topbar__title">나의 가계부</p>
            <div className="monthnav">
              <button
                className="monthnav__btn"
                onClick={() => setMonth((m) => addMonths(m, -1))}
                aria-label="이전 달"
              >
                ‹
              </button>
              <span className="monthnav__label">{monthLabel(month)}</span>
              <button
                className="monthnav__btn"
                onClick={() => setMonth((m) => addMonths(m, 1))}
                aria-label="다음 달"
                disabled={month >= current}
              >
                ›
              </button>
              {month !== current && (
                <button className="monthnav__today" onClick={() => setMonth(current)}>
                  이번 달
                </button>
              )}
            </div>
          </>
        ) : (
          <>
            <p className="topbar__title">나의 가계부</p>
            <div className="monthnav">
              <span className="monthnav__label">{tab === 'assets' ? '예정 · 대출 · 저축' : '설정'}</span>
            </div>
          </>
        )}
      </header>

      <main className="main">
        {tab === 'home' && (
          <Home
            month={month}
            onEditTx={(tx) => setEditor({ open: true, tx })}
            onNewTx={(prefill) => setEditor({ open: true, tx: null, prefill })}
            onGoTo={(t) => setTab(t)}
          />
        )}
        {tab === 'list' && <Transactions month={month} onEditTx={(tx) => setEditor({ open: true, tx })} />}
        {tab === 'stats' && <Stats month={month} />}
        {tab === 'assets' && <Assets />}
        {tab === 'settings' && <Settings />}
      </main>

      {scoped && (
        <button className="fab" onClick={() => setEditor({ open: true, tx: null })} aria-label="거래 입력">
          <IconPlus size={26} width={2.4} />
        </button>
      )}

      <nav className="tabbar">
        {TABS.map((t) => (
          <button
            key={t.key}
            onClick={() => setTab(t.key)}
            aria-current={tab === t.key ? 'page' : undefined}
          >
            <span className="tabbar__icon">
              <t.Icon size={23} />
            </span>
            {t.label}
          </button>
        ))}
      </nav>

      {editor.open && (
        <TxEditor tx={editor.tx} defaultDate={defaultDate} prefill={editor.prefill} onClose={closeEditor} />
      )}
    </div>
  )
}
