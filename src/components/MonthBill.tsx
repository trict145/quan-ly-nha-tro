import { useState } from 'react'
import ReadingForm from './ReadingForm'
import { Field } from './ui'
import { useStore, headcount } from '../store'
import { billFor, billSum, feeSum, newBill, rentDebts, setRent } from '../lib/rent'
import { fmtPeriod, money, thisPeriod } from '../lib/util'
import type { Fee, Room } from '../types'

const MoneyInput = ({ value, onChange, label }: { value: number; onChange: (v: number) => void; label: string }) =>
  <input className="inp min-w-0" inputMode="numeric" aria-label={label} placeholder="0" value={value ? value.toLocaleString('vi-VN') : ''}
    onChange={e => onChange(Number(e.target.value.replace(/\D/g, '').slice(0, 10)))} />

const Paid = ({ paid, label, onClick }: { paid: boolean; label: string; onClick: () => void }) =>
  <button type="button" aria-pressed={paid} onClick={onClick} className={`btn w-full !px-2 !leading-tight ${paid ? '!border-busyline !bg-busybg text-busy' : '!border-dueline !bg-duebg text-due'}`}>{paid ? `✓ Đã đóng ${label} (bấm để bỏ)` : `Đánh dấu đã đóng ${label}`}</button>

/** Ba khối của một phòng trong một tháng: tiền trọ, tiền điện, tổng cộng */
export default function MonthBill({ room: init, period: first }: { room: Room; period?: string }) {
  const { s, update } = useStore()
  const room = s.rooms.find(r => r.id === init.id) ?? init
  const [period, setPeriod] = useState(first ?? thisPeriod())
  const bill = billFor(s, room.id, period)
  const e = s.readings.find(x => x.roomId === room.id && x.period === period)
  const rent = bill ? billSum(bill) : 0
  const total = rent + (e?.total ?? 0)
  const owed = (bill && !bill.paid ? rent : 0) + (e && !e.paid ? e.total : 0)
  const older = rentDebts(s, room.id).filter(b => b.period !== period)
  const allPaid = !!e && !!bill && bill.paid && e.paid
  const mark = (what: 'rent' | 'power' | 'all', paid: boolean) => update(st => ({
    ...st,
    rentBills: what === 'power' ? st.rentBills : (st.rentBills ?? []).map(b => b.id === bill?.id ? { ...b, paid } : b),
    readings: what === 'rent' ? st.readings : st.readings.map(x => x.id === e?.id ? { ...x, paid } : x)
  }))
  return <div className="space-y-3">
    <Field label="Kỳ (tháng)"><input className="inp" type="month" value={period} onChange={ev => ev.target.value && setPeriod(ev.target.value)} /></Field>

    <RentBlock key={period} room={room} period={period} />
    {bill && rent > 0 && <Paid paid={bill.paid} label="tiền trọ" onClick={() => mark('rent', !bill.paid)} />}
    {older.length > 0 && <div className="rounded-xl border-2 border-rentline bg-rentbg p-3 text-base font-bold text-rent">
      Còn nợ tiền trọ tháng khác:
      {older.map(b => <button key={b.id} type="button" className="mt-1 flex min-h-[44px] w-full items-center justify-between gap-2 rounded-lg bg-card px-3" onClick={() => setPeriod(b.period)}><span>{fmtPeriod(b.period)}</span><span>{money(billSum(b))} ›</span></button>)}
    </div>}

    <section className="card space-y-2" aria-label="Tiền điện">
      <h3 className="text-lg font-bold">Tiền điện {period === thisPeriod() ? 'tháng này' : `tháng ${fmtPeriod(period)}`}</h3>
      {e && <p className="flex items-baseline justify-between gap-2"><span className="text-base">{e.oldKwh} → {e.newKwh} ({e.newKwh - e.oldKwh} kWh)</span><b className="whitespace-nowrap text-2xl tabular-nums">{money(e.total)}</b></p>}
      <ReadingForm key={period} room={room} period={period} />
    </section>

    <section className="rounded-2xl bg-accent p-4 text-onaccent shadow-soft" aria-label="Tổng cộng phải thu">
      <p className="text-lg font-bold">TỔNG CỘNG PHẢI THU</p>
      <p className="text-4xl font-bold leading-tight tabular-nums">{money(total)}</p>
      <p className="text-base">Trọ {money(bill?.rent ?? 0)} + Điện {e ? money(e.total) : 'chưa chốt'}{bill && feeSum(bill.fees) > 0 ? ` + Phụ phí ${money(feeSum(bill.fees))}` : ''}</p>
      <p className="mt-1 text-lg font-bold">{allPaid || (total > 0 && !owed && e) ? '✓ Đã thu đủ' : `Còn phải thu: ${money(owed)}`}</p>
    </section>
    {e && bill ? <button type="button" className={allPaid ? 'btn w-full' : 'btn-p min-h-[60px] w-full !text-lg'} onClick={() => mark('all', !allPaid)}>{allPaid ? '✓ Đã thu đủ cả tháng (bấm để bỏ)' : 'Đã thu đủ cả tháng'}</button>
      : <p className="text-base text-mute">{!e ? 'Chốt tiền điện xong mới bấm được “Đã thu đủ cả tháng”.' : 'Chưa có tiền trọ tháng này.'}</p>}
  </div>
}

function RentBlock({ room, period }: { room: Room; period: string }) {
  const { s, update, toast } = useStore()
  const bill = billFor(s, room.id, period)
  const past = period < thisPeriod()
  const shownRent = bill?.rent ?? room.rent ?? 0, shownFees = bill?.fees ?? room.fees ?? []
  const [edit, setEdit] = useState(false)
  const [rent, setR] = useState(0)
  const [fees, setFees] = useState<Fee[]>([])
  const open = () => { setR(shownRent); setFees(shownFees); setEdit(true) }
  const title = `Tiền trọ ${period === thisPeriod() ? 'tháng này' : `tháng ${fmtPeriod(period)}`}`
  const note = bill ? null : (room.rent === undefined ? 'Chưa nhập giá phòng.' : headcount(s, room) ? 'Chưa tính tiền trọ kỳ này.' : 'Phòng đang trống, chưa tính tiền trọ.')
  return <section className="card space-y-2" aria-label="Tiền trọ">
    <div className="flex items-center justify-between gap-2">
      <h3 className="text-lg font-bold">{title}</h3>
      {!edit && !(past && bill?.paid) && <button type="button" className="btn shrink-0 !min-h-[44px] !px-3" onClick={open}>{room.rent === undefined && !bill ? 'Nhập giá' : 'Sửa giá'}</button>}
    </div>
    {!edit ? <>
      <p className="text-3xl font-bold tabular-nums">{bill ? money(shownRent) : '—'}</p>
      {!bill && room.rent !== undefined && <p className="text-base">Giá phòng hiện tại: <b>{money(room.rent + feeSum(room.fees))}</b></p>}
      {bill && shownFees.map((f, i) => <p key={i} className="flex justify-between gap-2 text-base"><span>{f.name || 'Phụ phí'}</span><b className="tabular-nums">+ {money(f.amount)}</b></p>)}
      {bill?.paid && <p className="text-base font-bold text-busy">✓ Đã đóng. {past ? 'Muốn sửa kỳ này, hãy bỏ đánh dấu trước.' : 'Sửa giá lúc này chỉ áp dụng từ kỳ sau.'}</p>}
      {note && <p className="text-base text-mute">{note}</p>}
      {!bill && room.rent !== undefined && headcount(s, room) > 0 && <button type="button" className="btn w-full" onClick={() => update(st => ({ ...st, rentBills: [...(st.rentBills ?? []), newBill(room, period)] }))}>Tính tiền trọ kỳ này</button>}
    </> : <form className="space-y-2" onSubmit={ev => {
      ev.preventDefault()
      update(st => setRent(st, room.id, period, rent, fees.filter(f => f.amount > 0).map(f => ({ name: f.name.trim() || 'Phụ phí', amount: f.amount }))))
      setEdit(false); toast(past ? `Đã sửa tiền trọ kỳ ${fmtPeriod(period)}` : bill?.paid ? `Đã lưu. Giá mới áp dụng từ kỳ sau` : `Đã lưu giá phòng ${room.code}`)
    }}>
      <Field label="Tiền trọ / tháng (VNĐ)"><MoneyInput label="Tiền trọ / tháng" value={rent} onChange={setR} /></Field>
      {fees.map((f, i) => <div key={i} className="grid grid-cols-[1fr_1fr_auto] gap-1.5">
        <input className="inp min-w-0 !px-2" aria-label="Tên phụ phí" placeholder="Tên" value={f.name} onChange={ev => setFees(fees.map((x, k) => k === i ? { ...x, name: ev.target.value } : x))} />
        <MoneyInput label="Số tiền phụ phí" value={f.amount} onChange={v => setFees(fees.map((x, k) => k === i ? { ...x, amount: v } : x))} />
        <button type="button" className="btn w-[48px] !px-0 text-bad" aria-label="Bỏ phụ phí" onClick={() => setFees(fees.filter((_, k) => k !== i))}>✕</button>
      </div>)}
      <div className="flex flex-wrap gap-1.5">
        {['Rác', 'Nước', 'Xe', 'Khác'].map(n => <button key={n} type="button" className="btn flex-1 !min-h-[44px] !px-2 whitespace-nowrap" onClick={() => setFees([...fees, { name: n === 'Khác' ? '' : n, amount: 0 }])}>+ {n}</button>)}
      </div>
      <p className="text-sm text-mute">{past ? 'Chỉ sửa riêng tháng này.' : `Áp dụng từ kỳ ${fmtPeriod(period)}. Các tháng trước giữ nguyên.`}</p>
      <div className="flex gap-2"><button className="btn-p flex-1">Lưu</button><button type="button" className="btn" onClick={() => setEdit(false)}>Hủy</button></div>
    </form>}
  </section>
}
