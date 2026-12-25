import { useState } from 'react'
import { useStore, liveRooms } from '../store'
import { setFloorCounts, floorsOf, floorOf } from '../lib/rooms'
import { uid } from '../lib/util'
import type { Area, Room } from '../types'

function Counts({ counts, onChange }: { counts: number[]; onChange: (c: number[]) => void }) {
  const set = (i: number, v: number) => onChange(counts.map((c, k) => k === i ? Math.max(0, Math.min(30, Math.floor(v) || 0)) : c))
  return <div className="space-y-2">{counts.map((c, i) => <div key={i} className="flex items-center gap-2">
    <span className="w-20 shrink-0 font-bold">Tầng {i + 1}</span>
    <button type="button" className="btn w-[52px] !px-0 text-2xl" aria-label={`Bớt phòng tầng ${i + 1}`} onClick={() => set(i, c - 1)}>−</button>
    <input className="inp min-w-0 text-center" type="number" min={0} max={30} aria-label={`Số phòng tầng ${i + 1}`} value={c} onChange={e => set(i, +e.target.value)} />
    <button type="button" className="btn w-[52px] !px-0 text-2xl" aria-label={`Thêm phòng tầng ${i + 1}`} onClick={() => set(i, c + 1)}>+</button>
  </div>)}</div>
}

/** Chỉnh số phòng từng tầng của dãy nhiều tầng */
export default function Floors({ area, rooms, occupied }: { area: Area; rooms: Room[]; occupied: (id: string) => boolean }) {
  const { s, update, ask, toast } = useStore()
  const current = Array.from({ length: floorsOf(area) }, (_, i) => rooms.filter(r => floorOf(area, r) === i + 1).length)
  const [counts, setCounts] = useState(current)
  const dirty = counts.join() !== current.join()
  const apply = () => {
    const res = setFloorCounts(s, area, counts, r => occupied(r.id))
    const go = () => {
      update(() => res.state)
      const a = res.state.areas.find(x => x.id === area.id)!
      setCounts(Array.from({ length: floorsOf(a) }, (_, i) => liveRooms(res.state).filter(r => r.areaId === a.id && floorOf(a, r) === i + 1).length))
      toast(res.blocked ? 'Phòng còn người ở được giữ lại.' : 'Đã cập nhật các tầng')
    }
    if (res.removed.length) ask(`Bớt phòng ${res.removed.join(', ')}? Hóa đơn điện và lịch sử cư trú vẫn được giữ.`, 'Bớt phòng', go)
    else if (res.blocked && !res.added.length) toast('Phòng còn người ở, chưa bớt được. Hãy trả phòng trước.')
    else go()
  }
  return <section className="card space-y-2">
    <h3 className="text-base font-bold">Số phòng từng tầng</h3>
    <Counts counts={counts} onChange={setCounts} />
    <div className="flex gap-2">
      <button className="btn flex-1" disabled={counts.length >= 12} onClick={() => setCounts([...counts, counts[counts.length - 1] || 4])}>+ Thêm tầng</button>
      {counts.length > 1 && <button className="btn-d flex-1" onClick={() => setCounts(counts.slice(0, -1))}>Bỏ tầng {counts.length}</button>}
    </div>
    <button className="btn-p w-full" disabled={!dirty} onClick={apply}>Áp dụng</button>
  </section>
}

/** Tạo dãy nhiều tầng mới: nhập số phòng riêng cho từng tầng */
Floors.New = function NewBuilding({ onCreated }: { onCreated: (id: string) => void }) {
  const { s, update, toast } = useStore()
  const [open, setOpen] = useState(false)
  const [name, setName] = useState('Nhà nhiều tầng')
  const [counts, setCounts] = useState([5, 4])
  if (!open) return <button className="btn w-full" onClick={() => setOpen(true)}>+ Tạo dãy nhiều tầng mới</button>
  const create = () => {
    const area: Area = { id: uid(), name: name.trim() || 'Nhà nhiều tầng', style: 'floors', floors: counts.length }
    const res = setFloorCounts({ ...s, areas: [...s.areas, area] }, area, counts, () => false)
    update(() => res.state); setOpen(false); onCreated(area.id); toast(`Đã tạo ${res.added.length} phòng`)
  }
  return <section className="card space-y-2 !border-accent">
    <h3 className="text-base font-bold">Dãy nhiều tầng mới</h3>
    <input className="inp" aria-label="Tên dãy mới" value={name} onChange={e => setName(e.target.value)} />
    <Counts counts={counts} onChange={setCounts} />
    <div className="flex gap-2">
      <button className="btn flex-1" disabled={counts.length >= 12} onClick={() => setCounts([...counts, 4])}>+ Thêm tầng</button>
      {counts.length > 1 && <button className="btn flex-1" onClick={() => setCounts(counts.slice(0, -1))}>Bỏ tầng {counts.length}</button>}
    </div>
    <p className="text-sm text-mute">Mã tự sinh: 101, 102… (tầng 1), 201, 202… (tầng 2). Đổi được sau.</p>
    <button className="btn-p w-full" disabled={!counts.some(Boolean)} onClick={create}>Tạo</button>
  </section>
}
