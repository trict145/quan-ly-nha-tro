import * as XLSX from 'xlsx'
import type { AppState, Room } from '../types'
import { activeStays, headcount, liveRooms, roomStatus } from '../store'
import { floorOf, styleOf } from './rooms'
import { billsOf, billSum, feeSum } from './rent'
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
    return [place(r), r.code, st.unread ? 'Đang ở - chưa chốt tiền điện' : st.due ? 'Đang ở - chưa đóng tiền điện' : st.busy ? 'Đang ở' : 'Còn trống', headcount(s, r), rep?.fullName ?? '', rep?.phone ?? '', r.rent ?? null, r.rent === undefined ? null : feeSum(r.fees)]
  })
  // Gộp tiền trọ và tiền điện theo (phòng, tháng)
  const keys = new Map<string, { id: string; period: string }>()
  const add = (id: string, period: string) => keys.set(`${id}|${period}`, { id, period })
  s.readings.forEach(e => add(e.roomId, e.period)); billsOf(s).forEach(x => add(x.roomId, x.period))
  for (const r of liveRooms(s)) if (roomStatus(s, r).unread) add(r.id, thisPeriod())
  const month: Cell[][] = [...keys.values()].map(({ id, period }) => {
    const e = s.readings.find(x => x.roomId === id && x.period === period), h = billsOf(s).find(x => x.roomId === id && x.period === period)
    return [period, place(room(id)), code(id, e?.roomCode ?? h?.roomCode ?? ''),
      h ? h.rent : null, h ? feeSum(h.fees) : null,
      e?.oldKwh ?? null, e?.newKwh ?? null, e ? e.newKwh - e.oldKwh : null, e?.unitPrice ?? null, e?.surcharge ?? null, e?.total ?? null,
      (h ? billSum(h) : 0) + (e?.total ?? 0),
      !h ? 'Chưa nhập giá' : h.paid ? 'Đã đóng' : billSum(h) > 0 ? 'Chưa đóng' : 'Không thu',
      !e ? 'Chưa chốt' : e.paid ? 'Đã đóng' : 'Chưa đóng']
  })
  month.sort((a, b) => String(a[0]).localeCompare(String(b[0])) || String(a[2]).localeCompare(String(b[2]), 'vi', { numeric: true }))
  const stays = [...s.stays].sort((a, b) => a.moveIn.localeCompare(b.moveIn)).map(x => {
    const t = tenant(x.tenantId)
    return [code(x.roomId, x.roomCode), place(room(x.roomId)), t?.fullName ?? '', t?.phone ?? '', fmtDate(x.moveIn), x.moveOut ? fmtDate(x.moveOut) : 'Đang ở', t?.note ?? '',
      t?.cccdFront || t?.cccdBack ? 'Đã lưu ảnh CCCD' : t?.cccdDeleted ? 'Đã xóa' : 'Chưa lưu ảnh']
  })

  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, sheet(['Dãy/Tầng', 'Mã phòng', 'Trạng thái', 'Số người đang ở', 'Người đại diện', 'SĐT', 'Tiền trọ / tháng', 'Phụ phí / tháng'], list, [26, 11, 24, 16, 24, 16, 18, 17]), 'Danh sách phòng')
  XLSX.utils.book_append_sheet(wb, sheet(['Kỳ tháng', 'Tầng/Dãy', 'Mã phòng', 'Tiền trọ', 'Phụ phí cố định', 'Chỉ số cũ', 'Chỉ số mới', 'Số kWh tiêu thụ', 'Đơn giá', 'Phụ phí điện', 'Tiền điện', 'Tổng cộng', 'Trạng thái đóng tiền trọ', 'Trạng thái đóng tiền điện'], month, [10, 26, 11, 12, 16, 11, 11, 16, 10, 13, 12, 13, 24, 26]), 'Thu tiền theo tháng')
  XLSX.utils.book_append_sheet(wb, sheet(['Mã phòng', 'Tầng/Dãy', 'Họ tên', 'SĐT', 'Ngày vào trọ', 'Ngày rời đi', 'Ghi chú', 'Ảnh CCCD'], stays, [11, 26, 24, 16, 14, 14, 26, 18]), 'Lịch sử cư trú')
  return XLSX.write(wb, { type: 'array', bookType: 'xlsx' })
}
