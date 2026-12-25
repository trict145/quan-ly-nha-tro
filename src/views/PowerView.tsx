import { useState } from 'react'
import { Sheet, Bars } from '../components/ui'
import MonthBill from '../components/MonthBill'
import { billFor, billSum, billsOf } from '../lib/rent'
import { Icon } from '../components/Icon'
import ExcelButton from '../components/ExcelButton'
import { useStore, liveRooms, headcount, powerState, roomStatus, UNBILLED, UNPAID, RENT_UNPAID } from '../store'
import { thisPeriod, shiftPeriod, fmtPeriod, money, csv, saveFile } from '../lib/util'
import type { ElectricReading, Room } from '../types'

export const toCsv = (list: ElectricReading[]) => csv([['Kỳ', 'Phòng', 'Người ở', 'Chỉ số cũ', 'Chỉ số mới', 'kWh', 'Đơn giá', 'Phụ phí', 'Tổng tiền', 'Đã đóng'],
  ...[...list].sort((a, b) => a.period.localeCompare(b.period) || a.roomCode.localeCompare(b.roomCode))
    .map(e => [e.period, e.roomCode, e.tenantNames.join('; '), e.oldKwh, e.newKwh, e.newKwh - e.oldKwh, e.unitPrice, e.surcharge, e.total, e.paid ? 'Có' : 'Chưa'])])

export default function PowerView() {
  const { s, toast } = useStore()
  const [period, setPeriod] = useState(thisPeriod())
  const [pick, setPick] = useState<Room | null>(null)
  const list = s.readings.filter(e => e.period === period)
  const rents = billsOf(s).filter(x => x.period === period)
  const sum = (l: { total: number }[]) => l.reduce((a, e) => a + e.total, 0)
  const power = sum(list), rent = rents.reduce((a, x) => a + billSum(x), 0)
  const total = power + rent
  const paid = sum(list.filter(e => e.paid)) + rents.filter(x => x.paid).reduce((a, x) => a + billSum(x), 0)
  const monthTotal = (m: string) => sum(s.readings.filter(e => e.period === m)) + billsOf(s).filter(x => x.period === m).reduce((a, x) => a + billSum(x), 0)
  const months = Array.from({ length: 6 }, (_, i) => shiftPeriod(period, i - 5))
  const rooms = liveRooms(s).filter(r => headcount(s, r) > 0 || list.some(e => e.roomId === r.id) || rents.some(x => x.roomId === r.id))
  const mark = (paidNow: boolean) => <span className={`block text-xs ${paidNow ? 'text-busy' : 'font-bold text-due'}`}>{paidNow ? 'Đã đóng' : 'Chưa đóng'}</span>
  return <div className="space-y-3">
    <div className="flex items-center gap-2">
      <button className="btn" aria-label="Tháng trước" onClick={() => setPeriod(shiftPeriod(period, -1))}>‹</button>
      <input className="inp min-w-0" type="month" aria-label="Kỳ" value={period} onChange={e => e.target.value && setPeriod(e.target.value)} />
      <button className="btn" aria-label="Tháng sau" onClick={() => setPeriod(shiftPeriod(period, 1))}>›</button>
    </div>
    <div className="card">
      <p className="text-sm text-mute">Tổng phải thu kỳ {fmtPeriod(period)}</p>
      <p className="text-3xl font-bold tabular-nums">{money(total)}</p>
      <p className="text-base">Tiền trọ {money(rent)}</p>
      <p className="text-base">Tiền điện {money(power)}</p>
      <p className="text-base font-bold">Đã thu {money(paid)} · còn {money(total - paid)}</p>
      {period === thisPeriod() && <div className="mt-2 space-y-1 text-base font-bold">
        <p className="rounded-xl bg-warnbg px-3 py-1.5 text-warn">{UNBILLED}: {liveRooms(s).filter(r => powerState(s, r) === 'unbilled').length} phòng</p>
        <p className="rounded-xl bg-duebg px-3 py-1.5 text-due">{UNPAID}: {liveRooms(s).filter(r => powerState(s, r) === 'unpaid').length} phòng</p>
        <p className="rounded-xl bg-rentbg px-3 py-1.5 text-rent">{RENT_UNPAID}: {liveRooms(s).filter(r => roomStatus(s, r).rentDue).length} phòng</p>
      </div>}
      <div className="mt-2"><Bars data={months.map(m => ({ label: m.slice(5), value: monthTotal(m), tip: money(monthTotal(m)) }))} /></div>
    </div>
    <ul className="space-y-2">
      {rooms.map(r => {
        const e = list.find(x => x.roomId === r.id), h = billFor(s, r.id, period)
        return <li key={r.id}><button className="card w-full text-left" onClick={() => setPick(r)}>
          <span className="flex items-center justify-between gap-2"><span className="flex items-center gap-2"><Icon name="money" size={36} /><b className="text-[22px]">{r.code}</b></span><span className="text-base font-semibold text-accent">Chi tiết ›</span></span>
          <span className="mt-1 flex items-center justify-between gap-2"><span className="text-base">Tiền trọ</span>
            {h ? <span className="text-right"><b className="tabular-nums">{money(billSum(h))}</b>{billSum(h) > 0 && mark(h.paid)}</span> : <span className="text-sm text-mute">Chưa nhập giá</span>}</span>
          <span className="mt-1 flex items-center justify-between gap-2"><span className="text-base">Tiền điện</span>
            {e ? <span className="text-right"><b className="tabular-nums">{money(e.total)}</b>{mark(e.paid)}</span> : <span className="rounded bg-warnbg px-2 py-1 text-xs font-medium text-warn">Chưa chốt</span>}</span>
          <span className="mt-1 flex items-center justify-between gap-2 border-t border-line pt-1"><b className="text-lg">Tổng cộng</b><b className="text-xl tabular-nums">{money((h ? billSum(h) : 0) + (e?.total ?? 0))}</b></span>
        </button></li>
      })}
      {s.readings.filter(e => e.period === period && !rooms.some(r => r.id === e.roomId)).map(e => <li key={e.id} className="card flex justify-between text-sm text-mute"><span>{e.roomCode} (đã xóa)</span><span>Điện {money(e.total)}</span></li>)}
      {rents.filter(x => !rooms.some(r => r.id === x.roomId)).map(x => <li key={x.id} className="card flex justify-between text-sm text-mute"><span>{x.roomCode} (đã xóa)</span><span>Trọ {money(billSum(x))}</span></li>)}
    </ul>
    <ExcelButton />
    <div className="flex flex-wrap gap-2">
      <button className="btn" disabled={!list.length} onClick={async () => toast(await saveFile(`tien-dien-${period}.csv`, toCsv(list), 'text/csv'))}>Xuất CSV điện tháng này</button>
      <button className="btn" disabled={!s.readings.length} onClick={async () => toast(await saveFile('tien-dien-tat-ca.csv', toCsv(s.readings), 'text/csv'))}>Xuất CSV điện tất cả</button>
    </div>
    {pick && <Sheet title={`Thu tiền phòng ${pick.code}`} onClose={() => setPick(null)}><MonthBill room={pick} period={period} /></Sheet>}
  </div>
}
