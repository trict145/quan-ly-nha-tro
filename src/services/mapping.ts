import type { AppState } from '../types'
/** Ánh xạ tên trường TS <-> cột Postgres. Thứ tự bảng = thứ tự ghi (xóa thì ngược lại). */
export const TABLES = [
  { key: 'areas', table: 'areas', cols: { id: 'id', name: 'name', style: 'style', dir: 'dir', custom: 'custom', floors: 'floors' } },
  { key: 'rooms', table: 'rooms', cols: { id: 'id', code: 'code', areaId: 'area_id', note: 'note', headcount: 'headcount', deleted: 'deleted', floor: 'floor', rent: 'rent', fees: 'fees', rentFrom: 'rent_from' } },
  { key: 'blocks', table: 'layout_blocks', cols: { id: 'id', areaId: 'area_id', kind: 'kind', roomId: 'room_id', x: 'x', y: 'y', w: 'w', h: 'h', door: 'door' } },
  { key: 'tenants', table: 'tenants', cols: { id: 'id', fullName: 'full_name', phone: 'phone', note: 'note', cccdFront: 'cccd_front', cccdBack: 'cccd_back', cccdDeleted: 'cccd_deleted' } },
  { key: 'stays', table: 'stay_history', cols: { id: 'id', tenantId: 'tenant_id', roomId: 'room_id', roomCode: 'room_code', moveIn: 'move_in', moveOut: 'move_out' } },
  { key: 'readings', table: 'electric_readings', cols: { id: 'id', roomId: 'room_id', roomCode: 'room_code', period: 'period', oldKwh: 'old_kwh', newKwh: 'new_kwh', unitPrice: 'unit_price', surcharge: 'surcharge', total: 'total', tenantNames: 'tenant_names', paid: 'paid' } },
  { key: 'rentBills', table: 'rent_bills', cols: { id: 'id', roomId: 'room_id', roomCode: 'room_code', period: 'period', rent: 'rent', fees: 'fees', paid: 'paid' } }
] as const
const BOOL = ['custom', 'deleted', 'paid', 'cccd_deleted']
export const toRow = (cols: Record<string, string>, o: any) =>
  Object.fromEntries(Object.entries(cols).map(([k, c]) => [c, o[k] ?? (BOOL.includes(c) ? false : null)]))
export const fromRow = (cols: Record<string, string>, r: any) =>
  Object.fromEntries(Object.entries(cols).filter(([, c]) => r[c] !== null && r[c] !== undefined || c === 'headcount').map(([k, c]) => [k, r[c]]))
export type Change = { table: string; upsert: any[]; remove: string[] }
/** Chỉ gửi những dòng thật sự thay đổi */
export function diff(prev: AppState | null, next: AppState): Change[] {
  return TABLES.map(({ key, table, cols }) => {
    const before = new Map(((prev?.[key] ?? []) as any[]).map(o => [o.id, JSON.stringify(toRow(cols, o))]))
    const upsert = ((next[key] ?? []) as any[]).map(o => toRow(cols, o)).filter(r => before.get(r.id as string) !== JSON.stringify(r))
    const ids = new Set(((next[key] ?? []) as any[]).map(o => o.id))
    return { table, upsert, remove: [...before.keys()].filter(id => !ids.has(id)) }
  })
}
