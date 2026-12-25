import { useState } from 'react'
import { Icon } from './Icon'
import { useStore, headcount, liveRooms, roomStatus, UNBILLED, UNPAID } from '../store'
import { floorOf, floorsOf } from '../lib/rooms'
import { ZMIN, ZMAX } from './ZoomBar'
import type { Area } from '../types'

export const floorId = (areaId: string, floor: number) => `tang-${areaId}-${floor}`

/** Mặt cắt nhà nhiều tầng: tầng cao nhất ở trên, tầng 1 dưới cùng; mỗi phòng là một ô vuông */
export default function Facade({ area, active }: { area: Area; active: number }) {
  const { s, openRoom } = useStore()
  const [zoom, setZoom] = useState(1)
  const set = (v: number) => setZoom(Math.round(Math.max(ZMIN, Math.min(ZMAX, v)) * 20) / 20)
  const all = liveRooms(s).filter(r => r.areaId === area.id)
  const floors = Array.from({ length: floorsOf(area) }, (_, i) => floorsOf(area) - i)
  return <div>
    <div aria-hidden className="mx-2 h-3 rounded-t-xl bg-[#94a3b8]" />
    <div className="space-y-2">
      {floors.map(f => {
        const rooms = all.filter(r => floorOf(area, r) === f)
        return <section key={f} id={floorId(area.id, f)} aria-label={`Tầng ${f}`}
          className={`scroll-mt-2 overflow-hidden rounded-2xl border-2 bg-card shadow-soft ${active === f ? 'border-accent ring-4 ring-accent/30' : 'border-[#94a3b8]'}`}>
          <h3 className="flex items-baseline justify-between gap-2 bg-[#e6edf6] px-3 py-1.5">
            <b className="text-xl">Tầng {f}</b><span className="text-base font-semibold text-mute">{rooms.length} phòng</span>
          </h3>
          <div className="grid gap-1.5 p-1.5" style={{ gridTemplateColumns: `repeat(auto-fill, minmax(${Math.round(100 * zoom)}px, 1fr))` }}>
            {rooms.map(r => {
              const st = roomStatus(s, r), n = headcount(s, r)
              const label = st.unread ? UNBILLED : st.due ? UNPAID : st.busy ? 'Đang ở' : 'Trống'
              return <button key={r.id} onClick={() => openRoom(r.id)} aria-label={`Phòng ${r.code}, ${label}${st.rentDue ? ', nợ tiền trọ' : ''}${n ? `, ${n} người` : ''}`}
                className={`flex aspect-square min-w-0 self-stretch flex-col items-center justify-center gap-0.5 rounded-2xl border-2 p-1 leading-tight active:scale-95 ${st.unread ? 'bg-warnbg border-warnline text-warn' : st.due ? 'bg-duebg border-dueline text-due' : st.busy ? 'bg-busybg border-busyline text-busy' : 'bg-free border-line text-ink'}`}>
                <span aria-hidden className="flex items-end gap-1.5">
                  <span className="relative h-7 w-[18px] rounded-t-md bg-[#8a5527]"><i className="absolute right-[3px] top-[15px] h-1 w-1 rounded-full bg-[#fcd34d]" /></span>
                  <Icon name={st.unread ? 'bolt' : st.due ? 'money' : st.busy ? 'people' : 'key'} size={Math.round(28 * zoom)} />
                </span>
                <b className="text-2xl text-ink">{r.code}</b>
                <span className={`text-center font-bold leading-tight ${st.unread || st.due ? 'text-[13px]' : 'whitespace-nowrap text-[15px]'}`}>{label}</span>
                {n > 0 && <span className="whitespace-nowrap text-sm font-semibold text-ink">{n} người</span>}
                {st.rentDue && <span className="whitespace-nowrap rounded bg-rent px-1 text-[12px] font-bold leading-[18px] text-white">Nợ tiền trọ</span>}
              </button>
            })}
          </div>
          {!rooms.length && <p className="px-3 pb-3 text-base">Chưa có phòng. Bấm “Cài đặt dãy & phòng” để thêm.</p>}
          <div className="border-t-2 border-[#475569] bg-[#f1f5f9] py-0.5 text-center text-xs font-bold tracking-widest text-mute">HÀNH LANG TẦNG {f}</div>
        </section>
      })}
    </div>
    <div aria-hidden className="mt-1 h-2.5 rounded-full bg-[#64748b]" />
    <div className="mt-2 flex items-center gap-2">
      <button className="btn w-[52px] !px-0 text-2xl" aria-label="Thu nhỏ" onClick={() => set(zoom - 0.1)}>−</button>
      <input type="range" className="h-10 min-w-0 flex-1 accent-[rgb(29,86,204)]" aria-label="Cỡ ô phòng" min={80} max={130} step={5} value={Math.round(zoom * 100)} onChange={e => set(+e.target.value / 100)} />
      <button className="btn w-[52px] !px-0 text-2xl" aria-label="Phóng to" onClick={() => set(zoom + 0.1)}>+</button>
      <output className="w-12 text-sm font-bold tabular-nums">{Math.round(zoom * 100)}%</output>
    </div>
  </div>
}
