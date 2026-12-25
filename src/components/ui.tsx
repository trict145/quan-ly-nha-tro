import { ReactNode, useEffect, useRef, useState } from 'react'
// Các ô làm bật bàn phím điện thoại
const typing = (el: Element | null): el is HTMLElement => !!el && el.matches('textarea, input:not([type=checkbox]):not([type=radio]):not([type=range]):not([type=file]):not([type=date])')

export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  useEffect(() => { const f = (e: KeyboardEvent) => e.key === 'Escape' && onClose(); addEventListener('keydown', f); return () => removeEventListener('keydown', f) }, [onClose])
  const overlay = useRef<HTMLDivElement>(null)
  const panel = useRef<HTMLDivElement>(null)
  const [editing, setEditing] = useState(false)
  useEffect(() => {
    const vv = window.visualViewport
    let timer = 0
    const reveal = () => {
      clearTimeout(timer)
      // chờ bàn phím mở xong rồi đưa ô đang nhập vào giữa phần còn nhìn thấy
      timer = window.setTimeout(() => { const a = document.activeElement; if (typing(a) && panel.current?.contains(a)) a.scrollIntoView({ behavior: 'smooth', block: 'center' }) }, 250)
    }
    // Khung nền bám đúng phần màn hình không bị bàn phím che
    const fit = () => { const o = overlay.current; if (o && vv) { o.style.top = `${vv.offsetTop}px`; o.style.height = `${vv.height}px` } }
    const resized = () => { fit(); reveal() }
    const focus = () => { const t = typing(document.activeElement); setEditing(t); if (t) reveal() }
    const blur = () => window.setTimeout(() => setEditing(typing(document.activeElement)), 0)
    const p = panel.current!
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    fit(); vv?.addEventListener('resize', resized); vv?.addEventListener('scroll', fit)
    p.addEventListener('focusin', focus); p.addEventListener('focusout', blur)
    return () => {
      clearTimeout(timer); document.body.style.overflow = overflow
      vv?.removeEventListener('resize', resized); vv?.removeEventListener('scroll', fit)
      p.removeEventListener('focusin', focus); p.removeEventListener('focusout', blur)
    }
  }, [])
  return <>
    <div aria-hidden className="fixed inset-0 z-30 bg-black/45" />
    <div ref={overlay} className="fixed inset-x-0 top-0 z-30 flex h-[100dvh] items-start justify-center px-2 py-3 sm:items-center" onClick={onClose}>
      <div ref={panel} role="dialog" aria-label={title} className={`max-h-full w-full overflow-y-auto overscroll-contain rounded-2xl bg-bg px-4 sm:max-w-lg ${editing ? 'pb-40' : 'pb-4'}`} onClick={e => e.stopPropagation()}>
        <div className="sticky top-0 z-10 -mx-4 mb-3 flex items-center justify-between gap-2 border-b border-line bg-bg px-4 py-3">
          <h2 className="min-w-0 flex-1 text-lg font-bold leading-tight">{title}</h2>
          {editing && <button type="button" className="btn-p shrink-0" onPointerDown={e => e.preventDefault()} onClick={() => (document.activeElement as HTMLElement | null)?.blur()}>✓ Xong</button>}
          <button type="button" className="btn shrink-0" onClick={onClose}>Đóng</button>
        </div>
        {children}
      </div>
    </div>
  </>
}
export const Field = ({ label, children }: { label: string; children: ReactNode }) => <label className="block"><span className="lbl">{label}</span>{children}</label>
export function Bars({ data }: { data: { label: string; value: number; tip: string }[] }) {
  const max = Math.max(1, ...data.map(d => d.value))
  return (
    <div className="flex items-end gap-1 h-40" role="img" aria-label={data.map(d => `${d.label}: ${d.tip}`).join('; ')}>
      {data.slice(-6).map(d => (
        <div key={d.label} className="flex h-full min-w-0 flex-1 flex-col justify-end items-center gap-1" title={d.tip}>
          <span className="text-sm text-mute tabular-nums">{d.value >= 1e6 ? (d.value / 1e6).toFixed(1).replace('.', ',') + 'tr' : d.value ? Math.round(d.value / 1000) + 'k' : ''}</span>
          <div className="w-full max-w-[36px] rounded-t bg-accent" style={{ height: `${(d.value / max) * 70}%` }} />
          <span className="text-sm text-mute">{d.label}</span>
        </div>
      ))}
    </div>
  )
}
export function Badge({ busy, unread, due, rentDue }: { busy: boolean; unread: boolean; due?: boolean; rentDue?: boolean }) {
  return <span className="flex flex-wrap gap-1 text-xs font-medium">
    <span className={`rounded px-1.5 py-0.5 ${busy ? 'bg-busybg text-busy' : 'border border-dashed border-freeline bg-free text-ink'}`}>{busy ? 'Đang ở' : 'Còn trống'}</span>
    {unread && <span className="rounded bg-warnbg px-1.5 py-0.5 text-warn">Chưa chốt tiền điện</span>}
    {due && <span className="rounded bg-duebg px-1.5 py-0.5 text-due">Chưa đóng tiền điện</span>}
    {rentDue && <span className="rounded bg-rentbg px-1.5 py-0.5 text-rent">Nợ tiền trọ</span>}
  </span>
}
