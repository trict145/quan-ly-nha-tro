import type { AppState, Area, LayoutStyle, Room } from '../types'
import { buildLayout, freeSpot, transpose } from './layout'
import { uid } from './util'

export const floorsOf = (a: Area) => Math.max(1, a.floors ?? 1)
export const floorOf = (a: Area, r: Room) => Math.min(floorsOf(a), Math.max(1, r.floor ?? 1))

export const styleOf = (s: AppState, a: Area): LayoutStyle => {
  if (a.style) return a.style
  const bs = s.blocks.filter(b => b.areaId === a.id)
  if (bs.some(b => b.kind === 'wall')) return 'back'
  const cols = new Set(bs.filter(b => b.kind === 'room').map(b => b.x)).size
  return cols <= 1 ? 'single' : cols === 2 ? 'facing' : 'L'
}
const inArea = (s: AppState, areaId: string) => s.rooms.filter(r => !r.deleted && r.areaId === areaId).sort((a, b) => a.code.localeCompare(b.code, 'vi', { numeric: true }))

/** Xếp lại sơ đồ một dãy theo kiểu và hướng */
export function relayout(s: AppState, areaId: string, style: LayoutStyle, dir: 'v' | 'h'): AppState {
  if (style === 'floors') return { ...s, areas: s.areas.map(a => a.id === areaId ? { ...a, style, floors: a.floors ?? 1, custom: false } : a) }
  let blocks = buildLayout(areaId, inArea(s, areaId).map(r => r.id), style)
  if (dir === 'h') blocks = blocks.map(transpose)
  return {
    ...s, areas: s.areas.map(a => a.id === areaId ? { ...a, style, dir, custom: false } : a),
    blocks: [...s.blocks.filter(b => b.areaId !== areaId), ...blocks]
  }
}
export function nextCode(code: string, taken: Set<string>) {
  const m = code.match(/^(.*?)(\d*)$/)!; const [, head, num] = m
  let n = Number(num || 0), out = ''
  do { out = head + String(++n).padStart(num.length || 2, '0') } while (taken.has(out))
  return out
}
/** Tăng/giảm số phòng. Chỉ bớt phòng trống, tính từ cuối; phòng bị bớt vẫn còn trong lịch sử. */
export function setRoomCount(s: AppState, area: Area, count: number, occupied: (r: Room) => boolean): { state: AppState; added: string[]; removed: string[] } {
  const rooms = inArea(s, area.id)
  const taken = new Set(s.rooms.filter(r => !r.deleted).map(r => r.code))
  const add: Room[] = []
  let last = rooms[rooms.length - 1]?.code ?? (area.name.match(/[A-ZĐ](?=\s|·|$)/)?.[0] ?? 'P') + '00'
  while (rooms.length + add.length < count) { last = nextCode(last, taken); taken.add(last); add.push({ id: uid(), code: last, areaId: area.id, note: '', headcount: null }) }
  const drop = [...rooms].reverse().filter(r => !occupied(r)).slice(0, Math.max(0, rooms.length - count))
  const gone = new Set(drop.map(r => r.id))
  let next: AppState = { ...s, rooms: [...s.rooms.map(r => gone.has(r.id) ? { ...r, deleted: true } : r), ...add], blocks: s.blocks.filter(b => !b.roomId || !gone.has(b.roomId)) }
  if (!area.custom) next = relayout(next, area.id, styleOf(s, area), area.dir ?? 'v')
  else for (const r of add) next = { ...next, blocks: [...next.blocks, { id: uid(), areaId: area.id, kind: 'room', roomId: r.id, w: 2, h: 2, door: 'down', ...freeSpot(area.id, 2, 2, next.blocks) }] }
  return { state: next, added: add.map(r => r.code), removed: drop.map(r => r.code) }
}

/** Đặt số phòng cho từng tầng. Mã tự sinh: tầng 1 -> 101, 102…; tầng 2 -> 201… Chỉ bớt phòng trống. */
export function setFloorCounts(s: AppState, area: Area, counts: number[], occupied: (r: Room) => boolean) {
  const rooms = inArea(s, area.id)
  const taken = new Set(s.rooms.filter(r => !r.deleted).map(r => r.code))
  const add: Room[] = [], drop: Room[] = []; let blocked = false
  const top = Math.max(counts.length, floorsOf(area))
  for (let f = 1; f <= top; f++) {
    const want = counts[f - 1] ?? 0
    const here = rooms.filter(r => floorOf(area, r) === f)
    const free = [...here].reverse().filter(r => !occupied(r)).slice(0, Math.max(0, here.length - want))
    if (here.length - free.length > want) blocked = true
    drop.push(...free)
    for (let i = 0, n = 0; i < want - here.length; i++) {
      let code = ''
      do { code = String(f * 100 + ++n) } while (taken.has(code))
      taken.add(code); add.push({ id: uid(), code, areaId: area.id, note: '', headcount: null, floor: f })
    }
  }
  // Không xóa tầng đang còn người ở
  const gone = new Set(drop.map(r => r.id))
  const highest = Math.max(1, counts.length, ...rooms.filter(r => !gone.has(r.id)).map(r => floorOf(area, r)))
  const state: AppState = {
    ...s, rooms: [...s.rooms.map(r => gone.has(r.id) ? { ...r, deleted: true } : r), ...add],
    blocks: s.blocks.filter(b => !b.roomId || !gone.has(b.roomId)),
    areas: s.areas.map(a => a.id === area.id ? { ...a, style: 'floors' as const, floors: highest } : a)
  }
  return { state, added: add.map(r => r.code), removed: drop.map(r => r.code), blocked }
}
