import { useState } from 'react'
import FloorPlan from '../components/FloorPlan'
import Facade, { floorId } from '../components/Facade'
import { styleOf, floorsOf, floorOf } from '../lib/rooms'
import AreaSettings from '../components/AreaSettings'
import { Icon } from '../components/Icon'
import { Badge } from '../components/ui'
import { useStore, liveRooms, roomStatus, headcount, activeStays, UNBILLED, UNPAID, RENT_UNPAID } from '../store'
import { rentDebts, billSum } from '../lib/rent'
import { fmtPeriod, money } from '../lib/util'

type Filter = 'free' | 'busy' | 'unbilled' | 'unpaid' | 'rent'
const FILTERS: Record<Filter, string> = { free: 'Phòng còn trống', busy: 'Phòng đang ở', unbilled: 'Chưa chốt tiền điện', unpaid: 'Chưa đóng tiền điện', rent: RENT_UNPAID }

export default function RoomsView() {
  const { s, openRoom } = useStore()
  const [area, setArea] = useState(s.areas[0]?.id)
  const [mode, setMode] = useState<'plan' | 'list'>('plan')
  const [edit, setEdit] = useState(false)
  const [filter, setFilter] = useState<Filter | null>(null)
  const [settings, setSettings] = useState(false)
  const cur = s.areas.find(a => a.id === area) ?? s.areas[0]
  const multi = styleOf(s, cur) === 'floors'
  const [floorPick, setFloor] = useState(0) // 0 = tất cả tầng
  const floor = Math.min(floorPick, floorsOf(cur))
  const rooms = liveRooms(s).filter(r => r.areaId === cur.id && (!multi || !floor || floorOf(cur, r) === floor))
  const all = liveRooms(s)
  const busy = all.filter(r => roomStatus(s, r).busy).length
  const unbilled = all.filter(r => roomStatus(s, r).power === 'unbilled').length
  const owing = all.filter(r => roomStatus(s, r).power === 'unpaid').length
  const rentOwing = all.filter(r => roomStatus(s, r).rentDue).length
  const people = all.reduce((a, r) => a + headcount(s, r), 0)

  const pick = (k: Filter) => { setFilter(filter === k ? null : k); setEdit(false) }

  return (
    <div className="space-y-2">
      <div className="grid grid-cols-2 gap-2">
        {([['free', 'Còn trống', all.length - busy, 'phòng', 'bg-free border-freeline text-ink'], ['busy', 'Đang ở', people, 'người', 'bg-busybg border-busyline text-busy']] as const).map(([k, l, v, unit, c]) =>
          <button key={k} aria-pressed={filter === k} onClick={() => pick(k)}
            className={`flex min-w-0 items-center justify-center rounded-2xl border-2 px-1 py-2 shadow-soft active:scale-95 ${c} ${filter === k ? 'ring-4 ring-accent' : filter ? 'opacity-60' : ''}`}>
            <span className="text-base font-bold leading-tight">{l} <span className="text-[28px] tabular-nums">{v}</span> {unit}</span></button>)}
        <div className="col-span-2 rounded-2xl border-2 border-warnline bg-card p-1 shadow-soft">
          {([['unbilled', UNBILLED, unbilled, 'bg-warnbg text-warn'], ['unpaid', UNPAID, owing, 'bg-duebg text-due'], ['rent', RENT_UNPAID, rentOwing, 'bg-rentbg text-rent']] as const).map(([k, l, v, c]) =>
            <button key={k} aria-pressed={filter === k} onClick={() => pick(k)}
              className={`flex min-h-[48px] w-full items-center justify-between gap-2 rounded-xl px-3 text-left font-bold leading-tight active:scale-[.98] [&+&]:mt-1 ${c} ${filter === k ? 'ring-4 ring-accent' : filter ? 'opacity-60' : ''}`}>
              <span className="text-base">{l}:</span><span className="whitespace-nowrap text-base"><span className="text-2xl tabular-nums">{v}</span> phòng ›</span></button>)}
        </div>
      </div>
      {filter ? <FilteredList filter={filter} onClear={() => setFilter(null)} /> : <>
      {s.areas.length > 1 && <div className="flex flex-wrap gap-1.5">
        {s.areas.map(a => <button key={a.id} className={`${a.id === cur.id ? 'btn-p' : 'btn'} min-w-0 flex-auto !min-h-[44px] !px-2 !text-[15px] !leading-tight break-words`} onClick={() => { setArea(a.id); setEdit(false); setFloor(0); if (styleOf(s, a) === 'floors') setMode('plan') }}>{a.name}</button>)}
      </div>}
      <div className="grid grid-cols-[1fr_auto] gap-2">
        <div className="grid grid-cols-2 gap-1 rounded-2xl bg-line/60 p-1">
          {(['plan', 'list'] as const).map(m => <button key={m} className={`min-h-[48px] whitespace-nowrap rounded-xl text-[15px] font-bold max-[359px]:text-[13px] ${mode === m ? 'bg-card text-accent shadow-soft' : 'text-mute'}`} onClick={() => setMode(m)}>{m === 'plan' ? 'Sơ đồ' : 'Danh sách'}</button>)}
        </div>
        {edit && mode === 'plan'
          ? <button className="btn-p w-[148px] max-[359px]:w-[124px]" onClick={() => setEdit(false)}>✓ Xong</button>
          : <button className="btn w-[148px] max-[359px]:w-[124px] !gap-1 !px-2 !text-sm !leading-tight" onClick={() => { setEdit(false); setSettings(true) }}><Icon name="puzzle" size={28} className="max-[359px]:hidden" /><span className="whitespace-nowrap text-left">Cài đặt<br />dãy & phòng</span></button>}
      </div>

      {multi && <div className="flex flex-wrap gap-1.5" role="group" aria-label="Chọn tầng">
        {Array.from({ length: floorsOf(cur) + 1 }, (_, f) => <button key={f} aria-pressed={f === floor} className={`${f === floor ? 'btn-p' : 'btn'} flex-auto !min-h-[42px] !px-2 !text-[15px] whitespace-nowrap`}
          onClick={() => { setFloor(f); if (mode === 'plan') document.getElementById(floorId(cur.id, f || floorsOf(cur)))?.scrollIntoView({ behavior: 'smooth', block: f ? 'start' : 'nearest' }) }}>{f ? `Tầng ${f}` : 'Tất cả tầng'}</button>)}
      </div>}

      {mode === 'plan' ? (multi ? <Facade key={cur.id} area={cur} active={floor} /> : <FloorPlan areaId={cur.id} edit={edit} />) :
        <ul className="grid gap-2 sm:grid-cols-2">
          {rooms.map(r => <li key={r.id}><button className={`w-full rounded-2xl border-2 p-4 text-left shadow-soft ${roomStatus(s, r).unread ? 'bg-warnbg border-warnline' : roomStatus(s, r).due ? 'bg-duebg border-dueline' : roomStatus(s, r).busy ? 'bg-busybg border-busyline' : 'bg-free border-dashed border-freeline'}`} onClick={() => openRoom(r.id)}>
            <div className="flex justify-between gap-2"><b className="flex items-center gap-2 text-[22px]"><Icon name={roomStatus(s, r).unread ? 'bolt' : roomStatus(s, r).due ? 'money' : roomStatus(s, r).busy ? 'people' : 'key'} size={34} />{r.code}</b><Badge {...roomStatus(s, r)} /></div>
            <p className="mt-1 text-sm text-mute">{headcount(s, r)} người · {activeStays(s, r.id).map(x => s.tenants.find(t => t.id === x.tenantId)?.fullName).join(', ') || 'chưa có hồ sơ'}</p>
          </button></li>)}
          {!rooms.length && <li className="text-mute text-sm">Dãy này chưa có phòng. Bấm “Cài đặt dãy & phòng” để thêm.</li>}
        </ul>}

      </>}

      {settings && <AreaSettings key={cur.id} area={cur} onClose={() => setSettings(false)} onSelect={setArea} onDrag={() => { setSettings(false); setMode('plan'); setEdit(true) }} />}
    </div>
  )
}

/** Danh sách lọc theo thẻ thống kê: gồm phòng của mọi dãy, khớp với con số trên thẻ */
function FilteredList({ filter, onClear }: { filter: Filter; onClear: () => void }) {
  const { s, openRoom } = useStore()
  const match = liveRooms(s).filter(r => { const st = roomStatus(s, r); return filter === 'free' ? !st.busy : filter === 'busy' ? st.busy : filter === 'rent' ? st.rentDue : st.power === filter })
  return <div className="space-y-2">
    <div className="flex items-center justify-between gap-2 rounded-2xl border-2 border-accent bg-accent/10 p-2 pl-3">
      <h2 className="text-base font-bold leading-tight">{FILTERS[filter]} ({match.length})</h2>
      <button className="btn-p shrink-0" onClick={onClear}>Xem tất cả</button>
    </div>
    {s.areas.map(a => {
      const rooms = match.filter(r => r.areaId === a.id)
      if (!rooms.length) return null
      return <section key={a.id} className="space-y-2">
        <h3 className="pt-1 text-sm font-bold text-mute">{a.name}</h3>
        <ul className="grid gap-2 sm:grid-cols-2">{rooms.map(r => {
          const names = activeStays(s, r.id).map(x => s.tenants.find(t => t.id === x.tenantId)?.fullName)
          const n = headcount(s, r), st = roomStatus(s, r)
          return <li key={r.id}><button onClick={() => openRoom(r.id)} className={`flex w-full items-center gap-3 rounded-2xl border-2 p-3 text-left shadow-soft ${st.unread ? 'bg-warnbg border-warnline' : st.power === 'unpaid' ? 'bg-duebg border-dueline' : st.busy ? 'bg-busybg border-busyline' : 'bg-free border-dashed border-freeline'}`}>
            <Icon name={st.unread ? 'bolt' : st.power === 'unpaid' ? 'money' : st.busy ? 'people' : 'key'} size={40} />
            <span className="min-w-0 flex-1"><b className="block text-[22px]">{r.code}</b>
              <span className="block text-base">{n ? `${n} người · ${names[0] ?? 'chưa có hồ sơ'}${names.length > 1 ? ` và ${names.length - 1} người khác` : ''}` : 'Còn trống'}</span>
              {filter === 'unbilled' && <span className="block text-base font-bold text-warn">{UNBILLED}</span>}
              {filter === 'unpaid' && <span className="block text-base font-bold text-due">{UNPAID}{!st.busy && ' (phòng đã trả)'}</span>}
              {filter === 'rent' && rentDebts(s, r.id).map(b => <span key={b.id} className="block text-base font-bold text-rent">Tiền trọ {fmtPeriod(b.period)}: {money(billSum(b))}</span>)}</span>
            <span className="text-2xl text-mute" aria-hidden>›</span>
          </button></li>
        })}</ul>
      </section>
    })}
    {!match.length && <p className="card">Không có phòng nào thuộc nhóm này.</p>}
  </div>
}
