import { createContext, useContext } from 'react'
import type { AppState, Room } from './types'
import { thisPeriod } from './lib/util'
import { rentDebts } from './lib/rent'
export type Store = {
  s: AppState
  update: (fn: (s: AppState) => AppState) => void
  toast: (m: string) => void
  ask: (msg: string, ok: string, fn: () => void) => void
  openRoom: (id: string) => void
  drive: import('./services/drive').Drive
  reset: (s: AppState) => void
  viewingAsAdmin?: boolean
}
export const Ctx = createContext<Store>(null!)
export const useStore = () => useContext(Ctx)

export const activeStays = (s: AppState, roomId: string) => s.stays.filter(x => x.roomId === roomId && !x.moveOut)
export const headcount = (s: AppState, r: Room) => Math.max(r.headcount ?? 0, activeStays(s, r.id).length)
export const liveRooms = (s: AppState) => s.rooms.filter(r => !r.deleted).sort((a, b) => a.code.localeCompare(b.code, 'vi', { numeric: true }))
/** Tiền điện kỳ này: chưa chốt số / đã chốt nhưng chưa đóng / đã đóng; null = phòng trống, không có hóa đơn */
export type PowerState = 'unbilled' | 'unpaid' | 'paid' | null
export const powerState = (s: AppState, r: Room): PowerState => {
  const e = s.readings.find(x => x.roomId === r.id && x.period === thisPeriod())
  return e ? (e.paid ? 'paid' : 'unpaid') : headcount(s, r) > 0 ? 'unbilled' : null
}
export const roomStatus = (s: AppState, r: Room) => {
  const busy = headcount(s, r) > 0
  const power = powerState(s, r)
  // unread / due chỉ dùng để cảnh báo trên phòng đang ở; phòng trống chỉ ghi "Trống"
  return { busy, power, unread: busy && power === 'unbilled', due: busy && power === 'unpaid', rentDue: rentDebts(s, r.id).length > 0 }
}
export const UNBILLED = 'Chưa chốt tiền điện', UNPAID = 'Chưa đóng tiền điện', RENT_UNPAID = 'Chưa đóng tiền trọ'
