import type { AppState, Fee, RentBill, Room } from '../types'
import { activeStays, headcount } from '../store'
import { shiftPeriod, thisPeriod, uid } from './util'

export const feeSum = (fees?: Fee[]) => (fees ?? []).reduce((a, f) => a + f.amount, 0)
export const billSum = (b: RentBill) => b.rent + feeSum(b.fees)
export const billsOf = (s: AppState) => s.rentBills ?? []
export const billFor = (s: AppState, roomId: string, period: string) => billsOf(s).find(b => b.roomId === roomId && b.period === period)
/** Các tháng còn nợ tiền trọ của một phòng (tính đến tháng này) */
export const rentDebts = (s: AppState, roomId: string) => billsOf(s)
  .filter(b => b.roomId === roomId && !b.paid && billSum(b) > 0 && b.period <= thisPeriod())
  .sort((a, b) => a.period.localeCompare(b.period))

const hadTenant = (s: AppState, r: Room, p: string) => {
  const stays = s.stays.filter(x => x.roomId === r.id)
  if (stays.some(x => x.moveIn.slice(0, 7) <= p && (!x.moveOut || x.moveOut.slice(0, 7) >= p))) return true
  // Phòng chỉ khai số người, chưa có hồ sơ
  return headcount(s, r) > 0 && !activeStays(s, r.id).length && (p === thisPeriod() || !stays.length)
}
export const newBill = (r: Room, period: string): RentBill =>
  ({ id: uid(), roomId: r.id, roomCode: r.code, period, rent: r.rent ?? 0, fees: r.fees ?? [], paid: false })

/** Tự lập phiếu tiền trọ cho các tháng phòng có người ở; bỏ phiếu tháng này chưa thu nếu phòng đã trống.
 *  Không đổi gì thì trả về đúng đối tượng cũ. */
export function syncRent(s: AppState): AppState {
  const now = thisPeriod()
  let bills = billsOf(s), changed = false
  for (const r of s.rooms) {
    if (r.deleted) continue
    const cur = bills.find(b => b.roomId === r.id && b.period === now)
    if (cur && !cur.paid && !hadTenant(s, r, now)) { bills = bills.filter(b => b !== cur); changed = true }
    if (!r.rentFrom || (r.rent ?? 0) + feeSum(r.fees) <= 0) continue
    for (let p = r.rentFrom, i = 0; p <= now && i < 240; p = shiftPeriod(p, 1), i++)
      if (!bills.some(b => b.roomId === r.id && b.period === p) && hadTenant(s, r, p)) { bills = [...bills, newBill(r, p)]; changed = true }
  }
  return changed ? { ...s, rentBills: bills } : s
}

/** Đổi giá phòng. Sửa ở tháng cũ: chỉ phiếu tháng đó. Sửa tháng này trở đi: giá phòng + các phiếu chưa thu từ tháng đó. */
export function setRent(s: AppState, roomId: string, period: string, rent: number, fees: Fee[]): AppState {
  const room = s.rooms.find(r => r.id === roomId)!
  const past = period < thisPeriod()
  const has = billFor(s, roomId, period)
  let bills = billsOf(s).map(b => b.roomId === roomId && !b.paid && (past ? b.period === period : b.period >= period) ? { ...b, rent, fees } : b)
  if (past && !has) bills = [...bills, { ...newBill(room, period), rent, fees }]
  const rooms = past ? s.rooms : s.rooms.map(r => r.id === roomId ? { ...r, rent, fees, rentFrom: r.rentFrom ?? period } : r)
  return syncRent({ ...s, rooms, rentBills: bills })
}
