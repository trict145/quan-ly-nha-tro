import type { AppState, Room, Tenant, StayHistory, ElectricReading } from '../types'
import { buildLayout } from '../lib/layout'
import { calcTotal, shiftPeriod, thisPeriod } from '../lib/util'
/** Dữ liệu mẫu: tên người và số điện thoại đều là giả */
export function seed(): AppState {
  const areas = [{ id: 'A', name: 'Dãy A · đối diện' }, { id: 'B', name: 'Dãy B · đối lưng' }]
  const rooms: Room[] = []
  areas.forEach(a => { for (let i = 1; i <= 8; i++) rooms.push({ id: a.id + i, code: `${a.id}${String(i).padStart(2, '0')}`, areaId: a.id, note: '', headcount: null }) })
  const names = ['Nguyễn Văn An', 'Trần Thị Bình', 'Lê Hoàng Cường', 'Nguyễn Thị Phương Thảo', 'Huỳnh Nguyễn Hoàng Phúc', 'Đặng Ngọc Hà', 'Bùi Quốc Huy', 'Đỗ Mỹ Linh', 'Huỳnh Tấn Phát', 'Ngô Thanh Tâm', 'Dương Gia Khang', 'Lý Thùy Trang']
  const homes = ['A1', 'A1', 'A2', 'A4', 'A5', 'A7', 'B1', 'B2', 'B2', 'B4', 'B6', 'B7']
  const now = thisPeriod()
  const tenants: Tenant[] = names.map((n, i) => ({ id: 't' + i, fullName: n, phone: `0900 000 ${String(101 + i)}`, note: '' }))
  const stays: StayHistory[] = homes.map((r, i) => ({ id: 's' + i, tenantId: 't' + i, roomId: r, roomCode: r[0] + '0' + r[1], moveIn: `${shiftPeriod(now, -8 + (i % 3))}-05` }))
  tenants.push({ id: 'old', fullName: 'Trịnh Văn Khoa', phone: '0900 000 199', note: 'Đã chuyển đi' })
  stays.push({ id: 'so', tenantId: 'old', roomId: 'A3', roomCode: 'A03', moveIn: `${shiftPeriod(now, -10)}-01`, moveOut: `${shiftPeriod(now, -2)}-28` })
  const readings: ElectricReading[] = []
  const occupied = [...new Set(homes)]
  const doneNow = ['A1', 'A4', 'B1', 'B4']
  occupied.concat('A3').forEach((rid, k) => {
    let meter = 1200 + k * 137
    for (let m = -6; m <= 0; m++) {
      if (rid === 'A3' && m > -2) continue
      if (m === 0 && !doneNow.includes(rid)) continue
      const use = 62 + ((k * 17 + (m + 6) * 11) % 55)
      const code = rid[0] + '0' + rid[1]
      readings.push({
        id: `e${rid}${m}`, roomId: rid, roomCode: code, period: shiftPeriod(now, m),
        oldKwh: meter, newKwh: meter + use, unitPrice: 3500, surcharge: 0, total: calcTotal(meter, meter + use, 3500, 0),
        tenantNames: stays.filter(s => s.roomId === rid).map(s => tenants.find(t => t.id === s.tenantId)!.fullName), paid: m < 0
      })
      meter += use
    }
  })
  const blocks = [
    ...buildLayout('A', rooms.slice(0, 8).map(r => r.id), 'facing'),
    ...buildLayout('B', rooms.slice(8).map(r => r.id), 'back')
  ]
  // Giá trọ mẫu; tháng này vài phòng đã đóng
  const prices: Record<string, number> = { A: 2500000, B: 2800000 }
  for (const r of rooms) { r.rent = prices[r.areaId]; r.rentFrom = now }
  const rentBills = occupied.map(rid => {
    const r = rooms.find(x => x.id === rid)!
    return { id: `r${rid}`, roomId: rid, roomCode: r.code, period: now, rent: r.rent!, fees: [], paid: doneNow.includes(rid) || rid === 'A2' }
  })
  return { rentBills, version: 1, layoutVertical: true, sample: true, unitPrice: 3500, areas, rooms, blocks, tenants, stays, readings }
}
export const emptyState = (): AppState => ({ version: 1, layoutVertical: true, sample: false, unitPrice: 3500, areas: [{ id: 'A', name: 'Dãy A' }], rooms: [], blocks: [], tenants: [], stays: [], readings: [], rentBills: [] })
