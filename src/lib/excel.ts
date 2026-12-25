import * as XLSX from 'xlsx'
import type { AppState, Room } from '../types'
import { activeStays, headcount, liveRooms, roomStatus } from '../store'
import { floorOf, styleOf } from './rooms'
import { fmtDate, thisPeriod } from './util'

type Cell = string | number | null
const sheet = (head: string[], rows: Cell[][], widths: number[]) => {
  const ws = XLSX.utils.aoa_to_sheet([head, ...rows])
  ws['!cols'] = widths.map(wch => ({ wch }))
  ws['!autofilter'] = { ref: ws['!ref']! }
  return ws
}
/** Tạo tệp .xlsx gồm 3 sheet. Không đưa ảnh CCCD vào ô, chỉ ghi trạng thái. */
export function buildWorkbook(s: AppState): ArrayBuffer {
  const room = (id: string) => s.rooms.find(r => r.id === id)
  const place = (r?: Room) => {
    const a = r && s.areas.find(x => x.id === r.areaId)
    return !r || !a ? '' : styleOf(s, a) === 'floors' ? `${a.name} - Tầng ${floorOf(a, r)}` : a.name
  }
  const tenant = (id: string) => s.tenants.find(t => t.id === id)
  const code = (id: string, old: string) => room(id)?.code ?? old

  const list = liveRooms(s).map(r => {
    const st = roomStatus(s, r), rep = tenant(activeStays(s, r.id)[0]?.tenantId)
    return [place(r), r.code, st.unread ? 'Đang ở - chưa chốt tiền điện' : st.due ? 'Đang ở - chưa đóng tiền điện' : st.busy ? 'Đang ở' : 'Còn trống', headcount(s, r), rep?.fullName ?? '', rep?.phone ?? '']
  })
  const power: Cell[][] = s.readings.map(e => [e.period, place(room(e.roomId)), code(e.roomId, e.roomCode), e.oldKwh, e.newKwh, e.newKwh - e.oldKwh, e.unitPrice, e.surcharge, e.total, e.paid ? 'Đã chốt - đã đóng' : 'Đã chốt - chưa đóng'])
  for (const r of liveRooms(s)) if (roomStatus(s, r).unread) power.push([thisPeriod(), place(r), r.code, null, null, null, null, null, null, 'Chưa chốt'])
  power.sort((a, b) => String(a[0]).localeCompare(String(b[0])) || String(a[2]).localeCompare(String(b[2]), 'vi', { numeric: true }))
  const stays = [...s.stays].sort((a, b) => a.moveIn.localeCompare(b.moveIn)).map(x => {
    const t = tenant(x.tenantId)
    return [code(x.roomId, x.roomCode), place(room(x.roomId)), t?.fullName ?? '', t?.phone ?? '', fmtDate(x.moveIn), x.moveOut ? fmtDate(x.moveOut) : 'Đang ở', t?.note ?? '',
      t?.cccdFront || t?.cccdBack ? 'Đã lưu ảnh CCCD' : t?.cccdDeleted ? 'Đã xóa' : 'Chưa lưu ảnh']
  })

  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, sheet(['Dãy/Tầng', 'Mã phòng', 'Trạng thái', 'Số người đang ở', 'Người đại diện', 'SĐT'], list, [26, 11, 24, 16, 24, 16]), 'Danh sách phòng')
  XLSX.utils.book_append_sheet(wb, sheet(['Kỳ tháng', 'Tầng/Dãy', 'Mã phòng', 'Chỉ số cũ', 'Chỉ số mới', 'Số kWh tiêu thụ', 'Đơn giá', 'Phụ phí', 'Tổng tiền', 'Trạng thái chốt điện'], power, [10, 26, 11, 11, 11, 16, 10, 10, 13, 22]), 'Tiền điện theo tháng')
  XLSX.utils.book_append_sheet(wb, sheet(['Mã phòng', 'Tầng/Dãy', 'Họ tên', 'SĐT', 'Ngày vào trọ', 'Ngày rời đi', 'Ghi chú', 'Ảnh CCCD'], stays, [11, 26, 24, 16, 14, 14, 26, 18]), 'Lịch sử cư trú')
  return XLSX.write(wb, { type: 'array', bookType: 'xlsx' })
}
