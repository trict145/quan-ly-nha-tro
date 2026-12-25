import { useState } from 'react'
import { Field } from './ui'
import { useStore, activeStays } from '../store'
import { calcTotal, money, shiftPeriod, thisPeriod, uid, fmtPeriod } from '../lib/util'
import type { Room } from '../types'

export default function ReadingForm({ room, period: init, onDone }: { room: Room; period?: string; onDone?: () => void }) {
  const [period, setPeriod] = useState(init ?? thisPeriod())
  return <div className="space-y-2">
    <Field label="Kỳ (tháng)"><input className="inp" type="month" value={period} onChange={e => e.target.value && setPeriod(e.target.value)} /></Field>
    <Inner key={period} room={room} period={period} onDone={onDone} />
  </div>
}

function Inner({ room, period, onDone }: { room: Room; period: string; onDone?: () => void }) {
  const { s, update, toast, ask } = useStore()
  const mine = s.readings.filter(e => e.roomId === room.id).sort((a, b) => a.period.localeCompare(b.period))
  const ex = mine.find(e => e.period === period)
  const prev = [...mine].reverse().find(e => e.period < period)
  const next = mine.find(e => e.period > period)
  const [oldK, setOld] = useState(String(ex?.oldKwh ?? prev?.newKwh ?? ''))
  const [newK, setNew] = useState(String(ex?.newKwh ?? ''))
  const [price, setPrice] = useState(String(ex?.unitPrice ?? s.unitPrice))
  const [extra, setExtra] = useState(String(ex?.surcharge ?? 0))
  const o = Number(oldK), n = Number(newK), p = Number(price), x = Number(extra)
  const filled = oldK !== '' && newK !== ''
  const bad = filled && (n < o || o < 0 || p < 0)
  const save = () => {
    const names = ex?.tenantNames ?? (period === thisPeriod() ? activeStays(s, room.id).map(st => s.tenants.find(t => t.id === st.tenantId)!.fullName)
      : s.stays.filter(st => st.roomId === room.id && st.moveIn.slice(0, 7) <= period && (!st.moveOut || st.moveOut.slice(0, 7) >= period)).map(st => s.tenants.find(t => t.id === st.tenantId)!.fullName))
    const rec = { id: ex?.id ?? uid(), roomId: room.id, roomCode: ex?.roomCode ?? room.code, period, oldKwh: o, newKwh: n, unitPrice: p, surcharge: x, total: calcTotal(o, n, p, x), tenantNames: names, paid: ex?.paid ?? false }
    update(st => ({ ...st, unitPrice: period >= thisPeriod() ? p : st.unitPrice, readings: [...st.readings.filter(e => e.id !== rec.id), rec] }))
    toast(`Đã chốt điện ${room.code} kỳ ${fmtPeriod(period)}`); onDone?.()
  }
  return <form className="space-y-2" onSubmit={e => { e.preventDefault(); if (filled && !bad) save() }}>
    <div className="grid grid-cols-2 gap-2">
      <Field label="Chỉ số cũ"><input className="inp" type="number" inputMode="decimal" min={0} step="any" value={oldK} onChange={e => setOld(e.target.value)} required /></Field>
      <Field label="Chỉ số mới"><input className="inp" type="number" inputMode="decimal" min={0} step="any" value={newK} onChange={e => setNew(e.target.value)} required /></Field>
      <Field label="Đơn giá (đ/kWh)"><input className="inp" type="number" inputMode="numeric" min={0} value={price} onChange={e => setPrice(e.target.value)} required /></Field>
      <Field label="Phụ phí (đ)"><input className="inp" type="number" inputMode="numeric" value={extra} onChange={e => setExtra(e.target.value)} /></Field>
    </div>
    {bad && <p className="text-sm text-bad">Chỉ số mới phải lớn hơn hoặc bằng chỉ số cũ.</p>}
    {filled && !bad && <p className="card !py-2 text-sm">{(n - o).toLocaleString('vi-VN')} kWh × {money(p)} + {money(x)} = <b className="text-base">{money(calcTotal(o, n, p, x))}</b></p>}
    {next && filled && next.period === shiftPeriod(period, 1) && next.oldKwh !== n && <p className="text-sm text-warn">Lưu ý: chỉ số cũ kỳ {fmtPeriod(next.period)} đang là {next.oldKwh}, khác chỉ số mới này.</p>}
    <div className="flex flex-wrap gap-2">
      <button className="btn-p" disabled={!filled || bad}>{ex ? 'Cập nhật' : 'Chốt điện'}</button>
      {ex && <button type="button" className={ex.paid ? 'btn' : 'btn !border-dueline !bg-duebg !text-due'} onClick={() => update(st => ({ ...st, readings: st.readings.map(e => e.id === ex.id ? { ...e, paid: !e.paid } : e) }))}>{ex.paid ? '✓ Đã đóng tiền (bấm để bỏ)' : 'Đánh dấu đã đóng tiền'}</button>}
      {ex && <button type="button" className="btn-d" onClick={() => ask(`Xóa hóa đơn điện ${room.code} kỳ ${fmtPeriod(period)}? Không khôi phục được.`, 'Xóa hóa đơn', () => { update(st => ({ ...st, readings: st.readings.filter(e => e.id !== ex.id) })); onDone?.() })}>Xóa</button>}
    </div>
  </form>
}
