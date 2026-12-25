import { useState } from 'react'
import { Sheet, Field, Bars, Badge } from './ui'
import Residents from './Residents'
import MonthBill from './MonthBill'
import { useStore, roomStatus, activeStays } from '../store'
import { fmtPeriod, fmtDate, money } from '../lib/util'

export default function RoomSheet({ id, onClose }: { id: string; onClose: () => void }) {
  const { s, update, ask, toast } = useStore()
  const room = s.rooms.find(r => r.id === id)
  const [tab, setTab] = useState<'who' | 'power' | 'past' | 'info'>('who')
  const [period, setPeriod] = useState<string | undefined>()
  const [floorV, setFloorV] = useState(room?.floor ?? 1)
  const [code, setCode] = useState(room?.code ?? ''); const [note, setNote] = useState(room?.note ?? ''); const [area, setArea] = useState(room?.areaId ?? '')
  if (!room || room.deleted) return null
  const reads = s.readings.filter(e => e.roomId === id).sort((a, b) => b.period.localeCompare(a.period))
  const past = s.stays.filter(x => x.roomId === id && x.moveOut).sort((a, b) => b.moveOut!.localeCompare(a.moveOut!))
  return <Sheet title={`Phòng ${room.code}`} onClose={onClose}>
    <div className="mb-2"><Badge {...roomStatus(s, room)} /></div>
    <div className="mb-3 grid grid-cols-[1fr_1.25fr_1fr_1fr] gap-1">
      {([['who', 'Người ở'], ['power', 'Thu tiền'], ['past', 'Đã ở'], ['info', 'Sửa']] as const).map(([k, l]) =>
        <button key={k} className={tab === k ? 'btn-p !px-1' : 'btn !px-1'} onClick={() => setTab(k)}>{l}</button>)}
    </div>
    {tab === 'who' && <Residents room={room} />}
    {tab === 'power' && <div className="space-y-3">
      <MonthBill key={period ?? 'now'} room={room} period={period} />
      {reads.length > 0 && <div className="card">
        <p className="mb-1 text-sm font-semibold">Tiền điện qua các tháng</p>
        <Bars data={reads.slice(0, 8).reverse().map(e => ({ label: e.period.slice(5), value: e.total, tip: money(e.total) }))} />
        <div className="mt-2 overflow-x-auto"><table className="w-full text-sm tabular-nums whitespace-nowrap">
          <thead className="text-left text-mute text-xs"><tr><th>Kỳ</th><th>Cũ → mới</th><th>kWh</th><th className="text-right">Tiền</th><th /></tr></thead>
          <tbody>{reads.map(e => <tr key={e.id} className="border-t border-line">
            <td className="py-1.5">{fmtPeriod(e.period)}</td><td>{e.oldKwh}→{e.newKwh}</td><td>{e.newKwh - e.oldKwh}</td><td className="text-right">{money(e.total)}</td>
            <td className="text-right"><button className="text-accent px-2 underline" onClick={ev => { setPeriod(e.period); ev.currentTarget.closest('[role=dialog]')?.scrollTo({ top: 0, behavior: 'smooth' }) }}>Sửa</button></td></tr>)}</tbody>
        </table></div>
      </div>}
    </div>}
    {tab === 'past' && <ul className="space-y-2">
      {past.map(x => <li key={x.id} className="card"><b>{s.tenants.find(t => t.id === x.tenantId)?.fullName}</b><p className="text-sm text-mute">{fmtDate(x.moveIn)} → {fmtDate(x.moveOut)}</p></li>)}
      {!past.length && <li className="text-sm text-mute">Chưa có ai trả phòng này.</li>}
    </ul>}
    {tab === 'info' && <form className="space-y-2" onSubmit={e => {
      e.preventDefault()
      const c = code.trim()
      if (!c) return
      if (s.rooms.some(r => !r.deleted && r.id !== id && r.code === c)) return toast('Số phòng này đã có.')
      update(st => {
        const moved = area !== room.areaId
        return { ...st, rooms: st.rooms.map(r => r.id === id ? { ...r, code: c, note, areaId: area, floor: s.areas.find(a => a.id === area)?.style === 'floors' ? floorV : r.floor } : r), blocks: moved ? st.blocks.filter(b => b.roomId !== id) : st.blocks }
      })
      toast(area === room.areaId ? 'Đã lưu phòng' : s.areas.find(a => a.id === area)?.style === 'floors' ? 'Đã chuyển phòng' : 'Đã chuyển dãy. Vào “Sửa sơ đồ” để đặt phòng.')
    }}>
      <Field label="Số phòng"><input className="inp" value={code} onChange={e => setCode(e.target.value)} required /></Field>
      <Field label="Thuộc dãy / tầng"><select className="inp" value={area} onChange={e => setArea(e.target.value)}>{s.areas.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}</select></Field>
      {s.areas.find(a => a.id === area)?.style === 'floors' && <Field label="Tầng"><select className="inp" value={floorV} onChange={e => setFloorV(+e.target.value)}>{Array.from({ length: s.areas.find(a => a.id === area)!.floors ?? 1 }, (_, i) => <option key={i} value={i + 1}>Tầng {i + 1}</option>)}</select></Field>}
      <Field label="Ghi chú phòng"><textarea className="inp py-2" rows={2} value={note} onChange={e => setNote(e.target.value)} /></Field>
      <div className="flex gap-2"><button className="btn-p">Lưu</button>
        <button type="button" className="btn-d" onClick={() => {
          if (activeStays(s, id).length) return toast('Phòng còn người ở. Hãy trả phòng trước.')
          ask(`Xóa phòng ${room.code}? Hóa đơn điện, tiền trọ và lịch sử cư trú vẫn được giữ.`, 'Xóa phòng', () => { update(st => ({ ...st, rooms: st.rooms.map(r => r.id === id ? { ...r, deleted: true } : r), blocks: st.blocks.filter(b => b.roomId !== id) })); onClose() })
        }}>Xóa phòng</button></div>
    </form>}
  </Sheet>
}
