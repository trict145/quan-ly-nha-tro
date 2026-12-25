import { useEffect, useRef, useState } from 'react'
import type { LayoutBlock, BlockKind, Side } from '../types'
import { useStore, headcount, roomStatus, activeStays, UNBILLED, UNPAID } from '../store'
import { fits, freeSpot } from '../lib/layout'
import { uid } from '../lib/util'
import ZoomBar from './ZoomBar'

const KIND: Record<BlockKind, string> = { room: 'Phòng', corridor: 'Hành lang', wall: 'Vách ngăn', stairs: 'Cầu thang' }
// Cửa: tấm gỗ sẫm có chữ "CỬA", khác hẳn màu viền trạng thái
const DOOR: Record<Side, string> = {
  up: 'top-0 left-1/2 -translate-x-1/2 h-[20px] w-[64px] rounded-b-lg', down: 'bottom-0 left-1/2 -translate-x-1/2 h-[20px] w-[64px] rounded-t-lg',
  left: 'left-0 top-2 w-[17px] h-[50px] rounded-r-lg', right: 'right-0 top-2 w-[17px] h-[50px] rounded-l-lg'
}
// Chừa chỗ cho nhãn CỬA để chữ không chạm mép cửa
const PAD: Record<Side, string> = { up: 'px-0.5 pt-[20px] pb-0.5', down: 'px-0.5 pt-0.5 pb-[20px]', left: 'pl-[19px] pr-px py-1', right: 'pr-[19px] pl-px py-1' }
const NEXT: Record<Side, Side> = { up: 'right', right: 'down', down: 'left', left: 'up' }

export default function FloorPlan({ areaId, edit }: { areaId: string; edit: boolean }) {
  const { s, update, openRoom, toast } = useStore()
  const box = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(360)
  const [zoom, setZoomRaw] = useState(() => { try { const v = Number(localStorage.getItem('nha-tro-zoom')); return v >= 0.8 && v <= 1.3 ? v : 1 } catch { return 1 } })
  const setZoom = (v: number) => { setZoomRaw(v); try { localStorage.setItem('nha-tro-zoom', String(v)) } catch { /* bỏ qua */ } }
  const [sel, setSel] = useState<string | null>(null)
  const [drag, setDrag] = useState<{ id: string; sx: number; sy: number; dx: number; dy: number } | null>(null)
  useEffect(() => {
    const ro = new ResizeObserver(([e]) => setWidth(e.contentRect.width)); ro.observe(box.current!); return () => ro.disconnect()
  }, [])
  const blocks = s.blocks.filter(b => b.areaId === areaId)
  const used = Math.max(4, ...blocks.map(b => b.x + b.w))
  const cols = used + (edit ? 2 : 0)
  const rows = Math.max(4, ...blocks.map(b => b.y + b.h)) + (edit ? 2 : 0)
  // Cột chỉ có hành lang / vách được làm hẹp để thẻ phòng to hơn
  const fixed: number[] = Array.from({ length: cols }, (_, c) => {
    const here = blocks.filter(b => b.x <= c && c < b.x + b.w)
    if (!here.length || here.some(b => b.kind === 'room' || b.kind === 'stairs' || (b.w > 1 && b.w >= b.h))) return 0
    return here.some(b => b.kind === 'corridor') ? 46 : 26
  })
  const flex = fixed.slice(0, used).filter(v => !v).length || 1
  const unit = Math.round(Math.max(58, Math.min(92, (width - 4 - fixed.slice(0, used).reduce((a, v) => a + v, 0)) / flex)) * zoom)
  const xs = [0]; fixed.forEach(v => xs.push(xs[xs.length - 1] + (v ? Math.round(v * zoom) : unit)))
  const left = (c: number) => c <= cols ? xs[c] : xs[cols] + (c - cols) * unit
  // Có phòng nợ trọ thì hàng cao thêm để đủ chỗ cho nhãn
  const extraRow = blocks.some(b => { const r = s.rooms.find(x => x.id === b.roomId); return r && roomStatus(s, r).rentDue }) ? 10 : 0
  const row = Math.round((72 + extraRow) * Math.max(zoom, 1)) // thu nhỏ chỉ hẹp lại, giữ chiều cao cho tên
  const colAt = (px: number) => { let best = 0; for (let c = 1; c <= 40; c++) if (Math.abs(left(c) - px) < Math.abs(left(best) - px)) best = c; return best }
  const setBlocks = (fn: (b: LayoutBlock[]) => LayoutBlock[]) => update(st => ({ ...st, blocks: fn(st.blocks), areas: st.areas.map(a => a.id === areaId ? { ...a, custom: true } : a) }))
  const change = (b: LayoutBlock) => fits(b, s.blocks) ? setBlocks(all => all.map(o => o.id === b.id ? b : o)) : toast('Chỗ đó đã có khối khác hoặc vượt khung.')
  const add = (kind: BlockKind, roomId?: string) => {
    const [w, h] = kind === 'room' ? [2, 2] : kind === 'corridor' || kind === 'wall' ? [1, 4] : [2, 2]
    const nb: LayoutBlock = { id: uid(), areaId, kind, roomId, w, h, door: kind === 'room' ? 'down' : undefined, ...freeSpot(areaId, w, h, s.blocks) }
    setBlocks(all => [...all, nb]); setSel(nb.id)
  }
  const cur = blocks.find(b => b.id === sel)
  const unplaced = s.rooms.filter(r => !r.deleted && r.areaId === areaId && !blocks.some(b => b.roomId === r.id))

  return (
    <div>
      <div ref={box} className="w-full overflow-x-auto rounded-2xl border border-line bg-card shadow-soft">
        <div className="relative mx-auto" style={{ width: left(cols), height: rows * row }}>
          {blocks.map(b => {
            const d = drag?.id === b.id ? drag : null
            const room = b.roomId ? s.rooms.find(r => r.id === b.roomId) : undefined
            const st = room && roomStatus(s, room)
            const tall = b.h > b.w
            const look = b.kind === 'room'
              ? `border-[3px] shadow-soft ${st?.unread ? 'bg-warnbg border-warnline text-warn' : st?.due ? 'bg-duebg border-dueline text-due' : st?.busy ? 'bg-busybg border-busyline text-busy' : 'bg-free border-dashed border-freeline text-ink'}`
              : b.kind === 'wall' ? 'wall' : b.kind === 'corridor' ? 'lane' : 'bg-line border-2 border-freeline'
            const width = left(b.x + b.w) - left(b.x) - 6
            return (
              <button key={b.id} aria-label={b.kind === 'room' ? undefined : KIND[b.kind]}
                className={`absolute flex min-w-0 flex-col items-center justify-center overflow-hidden rounded-xl text-center leading-tight select-none ${b.kind === 'room' ? PAD[b.door ?? 'down'] : ''} ${look} ${sel === b.id && edit ? 'ring-4 ring-accent z-10' : ''} ${edit ? 'cursor-move touch-none' : b.kind === 'room' ? 'active:scale-95' : 'cursor-default'}`}
                style={{ left: left(b.x) + 3, top: b.y * row + 3, width, height: b.h * row - 6, transform: d ? `translate(${d.dx}px,${d.dy}px)` : undefined }}
                onClick={() => !edit && room && openRoom(room.id)}
                onPointerDown={e => { if (!edit) return; e.currentTarget.setPointerCapture(e.pointerId); setSel(b.id); setDrag({ id: b.id, sx: e.clientX, sy: e.clientY, dx: 0, dy: 0 }) }}
                onPointerMove={e => d && setDrag({ ...d, dx: e.clientX - d.sx, dy: e.clientY - d.sy })}
                onPointerUp={() => { if (!d) return; setDrag(null); const x = colAt(left(b.x) + d.dx), y = b.y + Math.round(d.dy / row); if (x !== b.x || y !== b.y) change({ ...b, x, y }) }}
                onPointerCancel={() => setDrag(null)}>
                {b.kind === 'room' ? <>
                  <b className="max-w-full shrink-0 truncate text-[22px] leading-tight text-ink">{room?.code ?? '?'}</b>
                  {room && (() => {
                    const n = headcount(s, room)
                    const stay = activeStays(s, room.id)[0]
                    const full = stay && s.tenants.find(t => t.id === stay.tenantId)?.fullName
                    // Tên quá dài: giữ họ và tên gọi, bấm vào phòng để xem đầy đủ
                    const words = full?.trim().split(/\s+/) ?? []
                    const name = full && full.length > (width >= 125 ? 28 : 20) && words.length > 2 ? `${words[0]} … ${words[words.length - 1]}` : full
                    // Tên dài hoặc thẻ hẹp thì tự giảm cỡ chữ; tối đa 2 dòng
                    const size = width < 100 ? 12 : (name?.length ?? 0) > 14 || width < 125 ? 14 : 16
                    return <>
                      <span className={`${width < 100 ? 'line-clamp-3' : 'line-clamp-2'} w-full min-w-0 shrink-0 overflow-hidden break-words py-px font-semibold leading-[1.3] text-ink`} style={{ fontSize: size }}>{!n ? 'Trống' : name ?? 'Chưa có tên'}</span>
                      {n > 1 && <span className="shrink-0 text-[13px] font-bold leading-tight">{name ? `(+${n - 1})` : `${n} người`}</span>}
                    </>
                  })()}
                  {(st?.unread || st?.due) && <span className="mt-0.5 shrink-0 text-[13px] font-bold leading-tight">{st.unread ? UNBILLED : UNPAID}</span>}
                  {st?.rentDue && <span className="mt-0.5 shrink-0 whitespace-nowrap rounded bg-rent px-1 text-[11px] font-bold leading-[18px] text-white">{width < 92 ? 'Nợ trọ' : 'Nợ tiền trọ'}</span>}
                  {b.door && <i className={`absolute flex items-center justify-center bg-[#6b3f1d] text-[12px] font-bold not-italic tracking-wide text-white ${DOOR[b.door]}`} style={b.door === 'left' || b.door === 'right' ? { writingMode: 'vertical-rl' } : undefined}>CỬA</i>}
                </> : b.kind === 'corridor' && b.h >= 4 && tall ? <span className="relative z-[1] flex h-full w-full flex-col items-center justify-between py-1.5 text-accent">
                  <span className="rounded-md bg-card px-0.5 py-1 text-[12px] font-bold leading-tight text-ink">Cuối<br />dãy</span>
                  <span className="text-2xl font-bold leading-none">↑</span>
                  <span className="rotate-180 rounded bg-[#e6edf6] py-2 text-base font-bold tracking-widest text-ink" style={{ writingMode: 'vertical-rl' }}>HÀNH LANG</span>
                  <span className="text-2xl font-bold leading-none">↑</span>
                  <span className="rounded-md bg-accent px-0.5 py-1 text-[12px] font-bold leading-tight text-onaccent">Cổng<br />vào</span>
                </span> : <span className={`relative z-[1] flex items-center gap-2 text-sm font-bold ${b.kind === 'wall' ? 'rounded bg-card px-1 py-2 text-ink' : 'text-mute'}`} style={tall ? { writingMode: 'vertical-rl' } : undefined}>
                  {b.kind === 'corridor' ? <span className="rounded bg-[#e6edf6] px-2">HÀNH LANG</span> : KIND[b.kind].toUpperCase()}
                </span>}
              </button>
            )
          })}
        </div>
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1">
        <p className="min-w-[108px] flex-1 text-sm leading-tight text-mute">Ô <b className="text-[#6b3f1d]">CỬA</b> nâu là cửa phòng. Chạm phòng để xem.</p>
        <ZoomBar value={zoom} onChange={setZoom} />
      </div>
      {edit && <div className="mt-2 space-y-2">
        <div className="flex flex-wrap gap-2">
          <button className="btn" onClick={() => add('corridor')}>+ Hành lang</button>
          <button className="btn" onClick={() => add('wall')}>+ Vách ngăn</button>
          <button className="btn" onClick={() => add('stairs')}>+ Cầu thang</button>
          {unplaced.map(r => <button key={r.id} className="btn" onClick={() => add('room', r.id)}>Đặt {r.code}</button>)}
        </div>
        {cur ? <div className="card">
          <p className="mb-2 text-sm font-semibold">Đang chọn: {KIND[cur.kind]} {s.rooms.find(r => r.id === cur.roomId)?.code}</p>
          <div className="flex flex-wrap gap-2">
            {([['←', -1, 0], ['↑', 0, -1], ['↓', 0, 1], ['→', 1, 0]] as const).map(([t, x, y]) => <button key={t} className="btn w-14" onClick={() => change({ ...cur, x: cur.x + x, y: cur.y + y })}>{t}</button>)}
            <button className="btn" onClick={() => change({ ...cur, w: cur.w + 1 })}>Rộng +</button>
            <button className="btn" disabled={cur.w <= 1} onClick={() => change({ ...cur, w: cur.w - 1 })}>Rộng −</button>
            <button className="btn" onClick={() => change({ ...cur, h: cur.h + 1 })}>Cao +</button>
            <button className="btn" disabled={cur.h <= 1} onClick={() => change({ ...cur, h: cur.h - 1 })}>Cao −</button>
            {cur.door && <button className="btn" onClick={() => change({ ...cur, door: NEXT[cur.door!] })}>Xoay cửa</button>}
            <button className="btn-d" onClick={() => { setBlocks(all => all.filter(o => o.id !== cur.id)); setSel(null) }}>Gỡ khỏi sơ đồ</button>
          </div>
        </div> : <p className="text-sm text-mute">Kéo thả khối để đổi chỗ, hoặc chạm một khối để chỉnh.</p>}
      </div>}
    </div>
  )
}
