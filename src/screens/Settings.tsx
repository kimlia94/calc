import { useState } from 'react'
import { Sheet } from '../components/Sheet'
import { todayISO } from '../lib/date'
import { normalize, useStore } from '../lib/store'
import type { TxKind } from '../types'

export function Settings() {
  const { data, addCategory, updateCategory, removeCategory, replaceAll, resetAll } = useStore()
  const [catSheet, setCatSheet] = useState(false)
  const [backupSheet, setBackupSheet] = useState(false)
  const [restoreSheet, setRestoreSheet] = useState(false)

  return (
    <>
      <section className="card">
        <h2 className="card__title" style={{ marginBottom: 10 }}>
          기록
        </h2>
        <div className="rowlist">
          <button className="btn btn--ghost" onClick={() => setCatSheet(true)}>
            카테고리 관리 ({data.categories.filter((c) => !c.hidden).length}개)
          </button>
        </div>
      </section>

      <section className="card">
        <h2 className="card__title" style={{ marginBottom: 6 }}>
          데이터
        </h2>
        <p className="card__note" style={{ display: 'block', marginBottom: 10 }}>
          모든 기록은 이 기기 안에만 저장됩니다. 서버로 보내지 않으니, 기기를 바꾸거나 앱을 지우기 전에는
          꼭 백업해 두세요.
        </p>
        <div className="rowlist">
          <button className="btn btn--ghost" onClick={() => setBackupSheet(true)}>
            백업 (내보내기)
          </button>
          <button className="btn btn--ghost" onClick={() => setRestoreSheet(true)}>
            복원 (가져오기)
          </button>
          <button
            className="btn btn--danger"
            onClick={() => {
              if (confirm('기록을 모두 지웁니다. 되돌릴 수 없습니다. 계속할까요?')) resetAll()
            }}
          >
            전체 삭제
          </button>
        </div>
      </section>

      <section className="card">
        <h2 className="card__title" style={{ marginBottom: 6 }}>
          지금 담긴 기록
        </h2>
        <div className="facts">
          <div className="fact">
            <span className="fact__k">거래</span>
            <span className="fact__v">{data.txs.length}건</span>
          </div>
          <div className="fact">
            <span className="fact__k">카테고리</span>
            <span className="fact__v">{data.categories.filter((c) => !c.hidden).length}개</span>
          </div>
          <div className="fact">
            <span className="fact__k">대출</span>
            <span className="fact__v">{data.loans.length}건</span>
          </div>
          <div className="fact">
            <span className="fact__k">저축 목표</span>
            <span className="fact__v">{data.savings.length}개</span>
          </div>
        </div>
      </section>

      {catSheet && (
        <CategorySheet
          onClose={() => setCatSheet(false)}
          categories={data.categories}
          onAdd={addCategory}
          onRename={(id, name) => {
            const c = data.categories.find((x) => x.id === id)
            if (c) updateCategory({ ...c, name })
          }}
          onRemove={removeCategory}
          onRestore={(id) => {
            const c = data.categories.find((x) => x.id === id)
            if (c) updateCategory({ ...c, hidden: false })
          }}
        />
      )}

      {backupSheet && <BackupSheet json={JSON.stringify(data, null, 2)} onClose={() => setBackupSheet(false)} />}

      {restoreSheet && (
        <RestoreSheet
          onClose={() => setRestoreSheet(false)}
          onApply={(text) => {
            const parsed = normalize(JSON.parse(text))
            replaceAll(parsed)
            return parsed.txs.length
          }}
        />
      )}
    </>
  )
}

/* ------------------------------ 카테고리 관리 ------------------------------ */

interface CatProps {
  categories: { id: string; name: string; kind: TxKind; builtin?: boolean; hidden?: boolean }[]
  onClose: () => void
  onAdd: (name: string, kind: TxKind) => string
  onRename: (id: string, name: string) => void
  onRemove: (id: string) => void
  onRestore: (id: string) => void
}

function CategorySheet({ categories, onClose, onAdd, onRename, onRemove, onRestore }: CatProps) {
  const [kind, setKind] = useState<TxKind>('expense')
  const [name, setName] = useState('')
  const list = categories.filter((c) => c.kind === kind)

  return (
    <Sheet title="카테고리 관리" onClose={onClose}>
      <div className="segmented" style={{ marginBottom: 14 }}>
        <button aria-pressed={kind === 'expense'} onClick={() => setKind('expense')}>
          지출
        </button>
        <button aria-pressed={kind === 'income'} onClick={() => setKind('income')}>
          수입
        </button>
      </div>

      <div className="btnrow" style={{ marginBottom: 14 }}>
        <input
          type="text"
          value={name}
          placeholder="새 카테고리 이름"
          onChange={(e) => setName(e.target.value.slice(0, 12))}
        />
        <button
          className="btn btn--primary"
          style={{ width: 'auto', flex: '0 0 76px' }}
          disabled={!name.trim()}
          onClick={() => {
            onAdd(name.trim(), kind)
            setName('')
          }}
        >
          추가
        </button>
      </div>

      <div>
        {list.map((c) => (
          <div
            key={c.id}
            style={{
              display: 'flex',
              gap: 8,
              alignItems: 'center',
              padding: '7px 0',
              opacity: c.hidden ? 0.5 : 1,
            }}
          >
            <input
              type="text"
              value={c.name}
              onChange={(e) => onRename(c.id, e.target.value.slice(0, 12))}
              style={{ flex: 1 }}
            />
            {c.hidden ? (
              <button className="linkbtn" onClick={() => onRestore(c.id)}>
                되살리기
              </button>
            ) : (
              <button className="linkbtn" onClick={() => onRemove(c.id)}>
                숨기기
              </button>
            )}
          </div>
        ))}
      </div>

      <p className="card__note" style={{ display: 'block', marginTop: 12 }}>
        이미 쓴 카테고리는 지난 기록이 깨지지 않도록 지우는 대신 목록에서 숨깁니다.
      </p>
    </Sheet>
  )
}

/* --------------------------------- 백업 --------------------------------- */

function BackupSheet({ json, onClose }: { json: string; onClose: () => void }) {
  const [copied, setCopied] = useState(false)
  const filename = `가계부-백업-${todayISO()}.json`

  async function copy() {
    try {
      await navigator.clipboard.writeText(json)
      setCopied(true)
    } catch {
      setCopied(false)
      alert('복사가 막혀 있습니다. 아래 내용을 길게 눌러 직접 복사해 주세요.')
    }
  }

  async function share() {
    const file = new File([json], filename, { type: 'application/json' })
    try {
      const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean }
      if (nav.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title: filename })
        return
      }
      await navigator.share({ title: filename, text: json })
    } catch {
      /* 사용자가 취소했거나 지원하지 않는 기기 — 복사로 대신한다 */
    }
  }

  return (
    <Sheet
      title="백업"
      onClose={onClose}
      footer={
        <>
          <button className="btn btn--ghost" onClick={copy}>
            {copied ? '복사됨 ✓' : '전체 복사'}
          </button>
          {'share' in navigator && (
            <button className="btn btn--primary" onClick={share}>
              다른 앱으로 보내기
            </button>
          )}
        </>
      }
    >
      <p className="card__note" style={{ display: 'block', marginBottom: 10 }}>
        아래 내용이 기록 전체입니다. 복사해서 메모장·메일·클라우드 어디든 보관해 두면, 나중에 복원에서
        그대로 붙여 넣어 되살릴 수 있습니다.
      </p>
      <textarea className="json" readOnly value={json} onFocus={(e) => e.currentTarget.select()} />
    </Sheet>
  )
}

/* --------------------------------- 복원 --------------------------------- */

function RestoreSheet({ onClose, onApply }: { onClose: () => void; onApply: (text: string) => number }) {
  const [text, setText] = useState('')
  const [error, setError] = useState('')

  function apply() {
    setError('')
    try {
      if (!confirm('지금 기록을 모두 지우고 붙여 넣은 내용으로 바꿉니다. 계속할까요?')) return
      const n = onApply(text)
      alert(`복원했습니다. 거래 ${n}건을 불러왔습니다.`)
      onClose()
    } catch {
      setError('읽을 수 없는 내용입니다. 백업에서 복사한 내용을 통째로 붙여 넣었는지 확인해 주세요.')
    }
  }

  return (
    <Sheet
      title="복원"
      onClose={onClose}
      footer={
        <button className="btn btn--primary" onClick={apply} disabled={!text.trim()}>
          이 내용으로 복원
        </button>
      }
    >
      <p className="card__note" style={{ display: 'block', marginBottom: 10 }}>
        백업해 둔 내용을 붙여 넣으세요. 지금 기기에 있는 기록은 덮어씁니다.
      </p>
      <textarea
        className="json"
        value={text}
        placeholder="여기에 붙여 넣기"
        onChange={(e) => setText(e.target.value)}
      />
      {error && (
        <div className="notice notice--warn" style={{ marginTop: 10 }}>
          <span className="notice__icon">⚠</span>
          <span>{error}</span>
        </div>
      )}
    </Sheet>
  )
}
