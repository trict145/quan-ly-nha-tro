import { useState } from 'react'
import { Sheet, Field } from './ui'
import { Icon } from './Icon'
import { useStore, activeStays, headcount, liveRooms } from '../store'
import { relayout, setRoomCount, styleOf, nextCode, floorOf } from '../lib/rooms'
import Floors from './Floors'
import { uid } from '../lib/util'
import { TEMPLATES } from '../lib/layout'
import type { Area } from '../types'

const H = ({ children }: { children: string }) => <h3 className="text-base font-bold">{children}</h3>

export default function AreaSettings({ area, onClose, onSelect, onDrag }: { area: Area; onClose: () => void; onSelect: (id: string) => void; onDrag: () => void }) {
  const { s, update, ask, toast } = useStore()
  const rooms = liveRooms(s).filter(r => r.areaId === area.id)
  const [name, setName] = useState(area.name)
  const [count, setCount] = useState(rooms.length)
  const [codes, setCodes] = useState<Record<string, string>>({})
  const [first, setFirst] = useState('')
  const codeOf = (id: string, c: string) => codes[id] ?? c
  const dirty = rooms.some(r => codeOf(r.id, r.code).trim() !== r.code)
  const style = styleOf(s, area), dir = area.dir ?? 'v', multi = style === 'floors'
  const occupied = (id: string) => { const r = s.rooms.find(x => x.id === id)!; return headcount(s, r) > 0 || activeStays(s, id).length > 0 }

  const arrange = (st = style, d = dir) => {
    const go = () => {
      update(v => {
        const n = relayout(v, area.id, st, d)
        return st === 'floors' && !multi ? { ...n, rooms: n.rooms.map(r => r.areaId === area.id ? { ...r, floor: r.floor ?? 1 } : r) } : n
      })
      toast('Đã xếp lại sơ đồ')
    }
    area.custom ? ask('Sơ đồ dãy này đã được kéo thả riêng. Xếp lại theo mẫu sẽ mất cách xếp đó.', 'Xếp lại', go) : go()
  }
  const applyCount = () => {
    const res = setRoomCount(s, area, Math.max(0, Math.min(60, Math.floor(count))), r => occupied(r.id))
    const go = () => { update(() => res.state); setCodes({}); setCount(liveRooms(res.state).filter(r => r.areaId === area.id).length); toast(res.added.length ? `Đã thêm ${res.added.join(', ')}` : `Đã bớt ${res.removed.join(', ')}`) }
    if (res.added.length) go()
    else if (res.removed.length) ask(`Bớt phòng ${res.removed.join(', ')}? Hóa đơn điện và lịch sử cư trú vẫn được giữ.`, 'Bớt phòng', go)
    else toast(count < rooms.length ? 'Các phòng còn lại đang có người ở, chưa bớt được.' : 'Số phòng không đổi.')
  }
  const saveCodes = () => {
    const next = new Map(rooms.map(r => [r.id, codeOf(r.id, r.code).trim()]))
    const all = liveRooms(s).map(r => next.get(r.id) ?? r.code)
    if ([...next.values()].some(c => !c)) return toast('Mã phòng không được để trống.')
    const dup = all.find((c, i) => all.indexOf(c) !== i)
    if (dup) return toast(`Trùng mã phòng ${dup}.`)
    update(v => ({ ...v, rooms: v.rooms.map(r => next.has(r.id) ? { ...r, code: next.get(r.id)! } : r) }))
    setCodes({}); toast('Đã đổi mã phòng')
  }
  const fill = () => {
    let c = first.trim(); if (!c) return
    const out: Record<string, string> = {}
    for (const r of rooms) { out[r.id] = c; c = nextCode(c, new Set()) }
    setCodes(out)
  }
  const remove = (id: string, code: string) => {
    if (occupied(id)) return toast(`Phòng ${code} còn người ở. Hãy trả phòng trước.`)
    ask(`Xóa phòng ${code}? Hóa đơn điện và lịch sử cư trú vẫn được giữ.`, 'Xóa phòng', () => {
      update(v => {
        const n = { ...v, rooms: v.rooms.map(r => r.id === id ? { ...r, deleted: true } : r), blocks: v.blocks.filter(b => b.roomId !== id) }
        return area.custom || multi ? n : relayout(n, area.id, style, dir)
      })
      setCount(rooms.length - 1)
    })
  }
  const Choice = ({ on, label, hint, onClick }: { on: boolean; label: string; hint?: string; onClick: () => void }) =>
    <button type="button" aria-pressed={on} onClick={onClick} className={`${on ? 'btn-p' : 'btn'} !flex-col !gap-0 py-2`}>{label}{hint && <span className="text-xs font-normal">{hint}</span>}</button>

  return <Sheet title="Cài đặt dãy & phòng" onClose={onClose}>
    <div className="space-y-4">
      <section className="card space-y-2">
        <H>Dãy đang chọn</H>
        <form className="flex gap-2" onSubmit={e => { e.preventDefault(); if (name.trim()) { update(v => ({ ...v, areas: v.areas.map(a => a.id === area.id ? { ...a, name: name.trim() } : a) })); toast('Đã lưu tên dãy') } }}>
          <input className="inp" aria-label="Tên dãy" value={name} onChange={e => setName(e.target.value)} />
          <button className="btn shrink-0">Lưu</button>
        </form>
        <div className="flex flex-wrap gap-2">
          <button className="btn" onClick={() => { const id = uid(); update(v => ({ ...v, areas: [...v.areas, { id, name: `Dãy mới ${v.areas.length + 1}`, style: 'facing', dir: 'v' }] })); onSelect(id) }}><Icon name="plus" size={20} />Thêm dãy</button>
          {s.areas.length > 1 && <button className="btn-d" onClick={() => {
            if (rooms.length) return toast('Hãy xóa hết phòng trước khi xóa dãy.')
            ask(`Xóa ${area.name}?`, 'Xóa dãy', () => { onSelect(s.areas.find(a => a.id !== area.id)!.id); update(v => ({ ...v, areas: v.areas.filter(a => a.id !== area.id), blocks: v.blocks.filter(b => b.areaId !== area.id) })) })
          }}>Xóa dãy</button>}
        </div>
      </section>
      <section className="card space-y-2">
        <H>Kiểu dãy</H>
        <div className="grid grid-cols-2 gap-2">{TEMPLATES.map(t => <Choice key={t.id} on={style === t.id} label={t.name} onClick={() => arrange(t.id, dir)} />)}
          <Choice on={multi} label="Nhiều tầng" hint="nhìn ngang từng tầng" onClick={() => !multi && arrange('floors', dir)} /></div>
        {!multi && <>
        <H>Hướng hiển thị</H>
        <div className="grid grid-cols-2 gap-2">
          <Choice on={dir === 'v'} label="Dọc" hint="hợp điện thoại" onClick={() => dir !== 'v' && arrange(style, 'v')} />
          <Choice on={dir === 'h'} label="Ngang" hint="hợp máy tính" onClick={() => dir !== 'h' && arrange(style, 'h')} />
        </div>
        <button className="btn w-full" onClick={onDrag}><Icon name="ruler" size={24} />Tự kéo thả sơ đồ</button>
        </>}
      </section>
      {multi && <Floors key={`${area.floors}-${rooms.map(r => r.id).join()}`} area={area} rooms={rooms} occupied={occupied} />}
      <Floors.New onCreated={onSelect} />
      {!multi && <section className="card space-y-2">
        <H>Số lượng phòng</H>
        <div className="flex gap-2">
          <button className="btn w-[52px] !px-0 text-2xl" aria-label="Bớt một phòng" onClick={() => setCount(c => Math.max(0, c - 1))}>−</button>
          <input className="inp text-center" type="number" min={0} max={60} aria-label="Số lượng phòng" value={count} onChange={e => setCount(+e.target.value)} />
          <button className="btn w-[52px] !px-0 text-2xl" aria-label="Thêm một phòng" onClick={() => setCount(c => Math.min(60, c + 1))}>+</button>
          <button className="btn-p shrink-0" disabled={count === rooms.length} onClick={applyCount}>Áp dụng</button>
        </div>
      </section>}
      <section className="card space-y-2">
        <H>Mã phòng</H>
        {!multi && <div className="flex gap-2">
          <Field label="Đánh số lại từ"><input className="inp" placeholder="Ví dụ P101" value={first} onChange={e => setFirst(e.target.value)} /></Field>
          <button className="btn shrink-0 self-end" onClick={fill} disabled={!first.trim() || !rooms.length}>Điền</button>
        </div>}
        <ul className="space-y-2">{rooms.map(r => <li key={r.id} className="flex gap-2">
          {multi && <span className="w-14 shrink-0 self-center text-sm text-mute">Tầng {floorOf(area, r)}</span>}
          <input className="inp font-bold" aria-label={`Mã phòng ${r.code}`} value={codeOf(r.id, r.code)} onChange={e => setCodes(c => ({ ...c, [r.id]: e.target.value }))} />
          <button className="btn-d shrink-0" onClick={() => remove(r.id, r.code)}>Xóa</button>
        </li>)}</ul>
        <button className="btn-p w-full" disabled={!dirty} onClick={saveCodes}>Lưu mã phòng</button>
      </section>
    </div>
  </Sheet>
}
