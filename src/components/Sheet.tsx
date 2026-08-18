import { useEffect, useRef } from 'react'
import type { ReactNode } from 'react'
import { pushBackHandler } from '../lib/backstack'

interface Props {
  title: string
  onClose: () => void
  children: ReactNode
  /** 시트 하단에 고정되는 버튼들 */
  footer?: ReactNode
}

/** 아래에서 올라오는 입력 시트. 안드로이드 뒤로가기로도 닫힌다. */
export function Sheet({ title, onClose, children, footer }: Props) {
  // onClose 는 부모가 매번 새로 만들어 넘기므로, 등록은 한 번만 하도록 ref 로 받는다
  const close = useRef(onClose)
  close.current = onClose

  useEffect(() => {
    const fire = () => close.current()
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') fire()
    }
    window.addEventListener('keydown', onKey)
    // 안드로이드 뒤로가기가 앱을 끄지 않고 이 시트부터 닫도록 등록한다
    const release = pushBackHandler(fire)
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', onKey)
      release()
      document.body.style.overflow = prevOverflow
    }
  }, [])

  return (
    <>
      <div className="sheet__scrim" onClick={onClose} />
      <div className="sheet" role="dialog" aria-modal="true" aria-label={title}>
        <div className="sheet__head">
          <h2 className="sheet__title">{title}</h2>
          <button className="sheet__close" onClick={onClose} aria-label="닫기">
            ✕
          </button>
        </div>
        <div className="sheet__body">{children}</div>
        {footer && <div className="sheet__foot">{footer}</div>}
      </div>
    </>
  )
}
