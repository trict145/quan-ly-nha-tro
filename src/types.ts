// ===== Schema dữ liệu =====
export type LayoutStyle = 'facing' | 'back' | 'single' | 'L' | 'floors'
export type Area = {
  id: string; name: string
  style?: LayoutStyle; dir?: 'v' | 'h'   // kiểu dãy, hướng hiển thị (mặc định dọc)
  custom?: boolean                       // đã tự kéo thả -> không tự xếp lại
  floors?: number                        // số tầng (kiểu nhiều tầng)
}
export type Room = {
  id: string; code: string; areaId: string; note: string
  headcount: number | null   // số người khai báo (kể cả chưa nhập hồ sơ)
  deleted?: boolean          // xóa mềm để giữ lịch sử
  floor?: number             // tầng, dùng cho dãy nhiều tầng
  rent?: number              // tiền trọ / tháng đang áp dụng
  fees?: Fee[]               // phụ phí cố định hằng tháng (rác, nước, xe…)
  rentFrom?: string          // kỳ bắt đầu tính tiền trọ (YYYY-MM)
}
export type Fee = { name: string; amount: number }
/** Tiền trọ một phòng trong một tháng: chốt theo giá lúc tạo, đổi giá sau không sửa tháng cũ */
export type RentBill = { id: string; roomId: string; roomCode: string; period: string; rent: number; fees: Fee[]; paid: boolean }
export type BlockKind = 'room' | 'corridor' | 'wall' | 'stairs'
export type Side = 'up' | 'right' | 'down' | 'left'
export type LayoutBlock = {
  id: string; areaId: string; kind: BlockKind; roomId?: string
  x: number; y: number; w: number; h: number; door?: Side
}
export type Tenant = { id: string; fullName: string; phone: string; note: string; cccdFront?: string; cccdBack?: string; cccdDeleted?: boolean } // cccd* = khóa ảnh
export type StayHistory = { id: string; tenantId: string; roomId: string; roomCode: string; moveIn: string; moveOut?: string }
export type ElectricReading = {
  id: string; roomId: string; roomCode: string; period: string // YYYY-MM
  oldKwh: number; newKwh: number; unitPrice: number; surcharge: number; total: number
  tenantNames: string[]; paid: boolean
}
export type AppState = {
  version: 1; sample: boolean; layoutVertical?: boolean; unitPrice: number
  areas: Area[]; rooms: Room[]; blocks: LayoutBlock[]
  tenants: Tenant[]; stays: StayHistory[]; readings: ElectricReading[]
  rentBills?: RentBill[]     // không có trong dữ liệu cũ
}
