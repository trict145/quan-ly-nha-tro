import type { LayoutBlock, BlockKind, Side, AppState } from '../types'
import { uid } from './util'
export type Template = 'facing' | 'back' | 'single' | 'L'   // 'floors' vẽ riêng ở Facade
export const TEMPLATES: { id: Template; name: string; hint: string }[] = [
  { id: 'facing', name: 'Đối diện', hint: 'Hai cột dọc, hành lang chạy giữa' },
  { id: 'back', name: 'Đối lưng', hint: 'Hai cột dọc quay lưng, vách ở giữa' },
  { id: 'single', name: 'Dãy đơn', hint: 'Một cột phòng, hành lang bên cạnh' },
  { id: 'L', name: 'Chữ L', hint: 'Một đoạn dọc và một đoạn ngang' }
]
const blk = (areaId: string, kind: BlockKind, x: number, y: number, w: number, h: number, door?: Side, roomId?: string): LayoutBlock =>
  ({ id: uid(), areaId, kind, x, y, w, h, door, roomId })

const FLIP: Record<Side, Side> = { up: 'left', left: 'up', down: 'right', right: 'down' }
/** Đổi ngang <-> dọc: hoán vị x/y, giữ nguyên cách sắp xếp */
export const transpose = (b: LayoutBlock): LayoutBlock => ({ ...b, x: b.y, y: b.x, w: b.h, h: b.w, door: b.door && FLIP[b.door] })
/** Dữ liệu lưu từ bản cũ (sơ đồ ngang) được xoay dọc đúng một lần */
export const migrate = (s: AppState): AppState => s.layoutVertical ? s : { ...s, layoutVertical: true, blocks: s.blocks.map(transpose) }

export const buildLayout = (areaId: string, ids: string[], t: Template) => horizontal(areaId, ids, t).map(transpose)

function horizontal(areaId: string, ids: string[], t: Template): LayoutBlock[] {
  const out: LayoutBlock[] = []
  const n = ids.length
  if (t === 'single') {
    ids.forEach((id, i) => out.push(blk(areaId, 'room', i * 2, 0, 2, 2, 'down', id)))
    out.push(blk(areaId, 'corridor', 0, 2, Math.max(2, n * 2), 1))
    return out
  }
  const half = Math.ceil(n / 2), w = Math.max(2, half * 2)
  const top = ids.slice(0, half), bot = ids.slice(half)
  if (t === 'facing') {
    top.forEach((id, i) => out.push(blk(areaId, 'room', i * 2, 0, 2, 2, 'down', id)))
    out.push(blk(areaId, 'corridor', 0, 2, w, 1))
    bot.forEach((id, i) => out.push(blk(areaId, 'room', i * 2, 3, 2, 2, 'up', id)))
  } else if (t === 'back') {
    out.push(blk(areaId, 'corridor', 0, 0, w, 1))
    top.forEach((id, i) => out.push(blk(areaId, 'room', i * 2, 1, 2, 2, 'up', id)))
    out.push(blk(areaId, 'wall', 0, 3, w, 1))
    bot.forEach((id, i) => out.push(blk(areaId, 'room', i * 2, 4, 2, 2, 'down', id)))
    out.push(blk(areaId, 'corridor', 0, 6, w, 1))
  } else {
    top.forEach((id, i) => out.push(blk(areaId, 'room', i * 2, 0, 2, 2, 'down', id)))
    out.push(blk(areaId, 'corridor', 0, 2, w, 1))
    bot.forEach((id, i) => out.push(blk(areaId, 'room', 0, 3 + i * 2, 2, 2, 'right', id)))
    if (bot.length) out.push(blk(areaId, 'corridor', 2, 3, 1, bot.length * 2))
  }
  return out
}
export const overlaps = (a: LayoutBlock, b: LayoutBlock) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h
export const fits = (b: LayoutBlock, all: LayoutBlock[]) => b.x >= 0 && b.y >= 0 && b.x + b.w <= 40 && !all.some(o => o.id !== b.id && o.areaId === b.areaId && overlaps(o, b))
/** Tìm chỗ trống: ưu tiên các cột đang có phòng, rồi tới hàng dưới */
export function freeSpot(areaId: string, w: number, h: number, all: LayoutBlock[]) {
  const cols = [...new Set(all.filter(b => b.areaId === areaId && b.kind === 'room').map(b => b.x))].sort((a, b) => a - b)
  const xs = cols.length ? cols : [0, 3]
  for (let y = 0; y < 200; y++) for (const x of xs)
    if (fits(blk(areaId, 'room', x, y, w, h), all)) return { x, y }
  return { x: 0, y: 200 }
}
