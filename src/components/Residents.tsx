import { useEffect, useState } from 'react'
import { Field } from './ui'
import { repo } from '../services'
import { useStore, activeStays } from '../store'
import { compressImage, today, uid, fmtDate } from '../lib/util'
import type { Room, Tenant } from '../types'

export function Photo({ id, label }: { id?: string; label: string }) {
  const [src, setSrc] = useState<string | null>(null)
  const [big, setBig] = useState(false)
  useEffect(() => { let on = true; setSrc(null); id && repo.getPhoto(id).then(v => on && setSrc(v)).catch(() => {}); return () => { on = false } }, [id])
  if (!src) return null
  return <>
    <button type="button" onClick={() => setBig(true)} className="block"><img src={src} alt={label} className="h-20 w-32 rounded-lg border border-line object-cover" /><span className="text-sm text-mute">{label}</span></button>
    {big && <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4" onClick={() => setBig(false)}><img src={src} alt={label} className="max-h-full max-w-full" /></div>}
  </>
}

function Pick({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  const { toast } = useStore()
  return <div>
    <span className="lbl">{label}</span>
    <label className="flex h-24 cursor-pointer items-center justify-center overflow-hidden rounded-lg border border-dashed border-mute bg-card text-sm text-mute focus-within:ring-2 ring-accent">
      {value ? <img src={value} alt={label} className="h-full w-full object-contain" /> : 'Chọn / chụp ảnh'}
      <input type="file" accept="image/*" className="sr-only" onChange={async e => {
        const f = e.target.files?.[0]; e.target.value = ''
        if (f) try { onChange(await compressImage(f)) } catch { toast('Không đọc được ảnh này. Hãy chọn ảnh JPG hoặc PNG.') }
      }} />
    </label>
  </div>
}

function TenantForm({ room, tenant, onDone }: { room: Room; tenant?: Tenant; onDone: () => void }) {
  const { s, update, toast } = useStore()
  const [name, setName] = useState(tenant?.fullName ?? '')
  const [phone, setPhone] = useState(tenant?.phone ?? '')
  const [note, setNote] = useState(tenant?.note ?? '')
  const [moveIn, setMoveIn] = useState(today())
  const [front, setFront] = useState(''); const [back, setBack] = useState('')
  const [busy, setBusy] = useState(false)
  const save = async () => {
    setBusy(true)
    try {
      const t: Tenant = { ...(tenant ?? { id: uid() }), fullName: name.trim(), phone: phone.trim(), note: note.trim() } as Tenant
      for (const [k, data] of [['cccdFront', front], ['cccdBack', back]] as const) if (data) {
        const key = uid(); await repo.putPhoto(key, data); t.cccdDeleted = false; if (t[k]) await repo.delPhoto(t[k]!); t[k] = key
      }
      update(st => tenant
        ? { ...st, tenants: st.tenants.map(x => x.id === t.id ? t : x) }
        : { ...st, tenants: [...st.tenants, t], stays: [...st.stays, { id: uid(), tenantId: t.id, roomId: room.id, roomCode: room.code, moveIn }],
            rooms: st.rooms.map(r => r.id === room.id && r.headcount !== null ? { ...r, headcount: Math.max(r.headcount, activeStays(s, room.id).length + 1) } : r) })
      toast(tenant ? 'Đã cập nhật hồ sơ' : `Đã nhận ${t.fullName} vào phòng ${room.code}`); onDone()
    } catch { toast('Không lưu được ảnh. Bộ nhớ trình duyệt có thể đã đầy.'); setBusy(false) }
  }
  return <form className="card space-y-2" onSubmit={e => { e.preventDefault(); name.trim() && save() }}>
    <Field label="Họ và tên"><input className="inp" value={name} onChange={e => setName(e.target.value)} required /></Field>
    <div className="grid grid-cols-2 gap-2">
      <Field label="Số điện thoại"><input className="inp" type="tel" value={phone} onChange={e => setPhone(e.target.value)} /></Field>
      {!tenant && <Field label="Ngày vào ở"><input className="inp" type="date" value={moveIn} onChange={e => setMoveIn(e.target.value)} required /></Field>}
    </div>
    <Field label="Ghi chú"><input className="inp" value={note} onChange={e => setNote(e.target.value)} /></Field>
    <div className="grid grid-cols-2 gap-2"><Pick label="CCCD mặt trước" value={front} onChange={setFront} /><Pick label="CCCD mặt sau" value={back} onChange={setBack} /></div>
    <p className="text-sm text-mute">Ảnh được nén và chỉ lưu trên thiết bị này. Hãy xin người thuê đồng ý trước khi lưu.{tenant ? ' Chọn ảnh mới để thay ảnh cũ.' : ''}</p>
    <div className="flex gap-2"><button className="btn-p" disabled={busy}>{busy ? 'Đang lưu…' : 'Lưu'}</button><button type="button" className="btn" onClick={onDone}>Hủy</button></div>
  </form>
}

export async function dropPhotos(t: Tenant, update: ReturnType<typeof useStore>['update']) {
  for (const k of [t.cccdFront, t.cccdBack]) if (k) await repo.delPhoto(k)
  update(st => ({ ...st, tenants: st.tenants.map(x => x.id === t.id ? { ...x, cccdFront: undefined, cccdBack: undefined, cccdDeleted: true } : x) }))
}

export default function Residents({ room }: { room: Room }) {
  const { s, update, toast, ask } = useStore()
  const [form, setForm] = useState<string | null>(null) // 'new' | tenantId
  const [out, setOut] = useState<string | null>(null)
  const [date, setDate] = useState(today()); const [wipe, setWipe] = useState(false)
  const stays = activeStays(s, room.id)
  const count = Math.max(room.headcount ?? 0, stays.length)
  // Ô số người gõ tự do (được xóa trống), chỉ ghi khi bấm Lưu
  const [draft, setDraft] = useState(String(count))
  const [emptying, setEmptying] = useState(false)
  useEffect(() => { setDraft(String(count)); setEmptying(false) }, [count])
  const setCount = (n: number) => update(v => ({ ...v, rooms: v.rooms.map(r => r.id === room.id ? { ...r, headcount: n } : r) }))
  const saveCount = () => {
    if (draft === '') return toast('Hãy nhập số người (0 nếu phòng trống).')
    const n = Number(draft)
    if (n === 0 && count > 0) { setWipe(false); setOut(null); setForm(null); return setEmptying(true) }
    if (n < stays.length) return toast(`Phòng có ${stays.length} hồ sơ. Ai rời đi thì bấm “Trả phòng” ở người đó.`)
    setCount(n); setDraft(String(n)); toast('Đã lưu số người')
  }
  const emptyRoom = async () => {
    const ids = new Set(stays.map(x => x.id))
    try { if (wipe) for (const x of stays) { const t = s.tenants.find(y => y.id === x.tenantId); if (t) await dropPhotos(t, update) } }
    catch { return toast('Chưa xóa được ảnh nên chưa trả phòng. Hãy thử lại.') }
    const day = today()
    update(v => ({ ...v, stays: v.stays.map(x => ids.has(x.id) ? { ...x, moveOut: day < x.moveIn ? x.moveIn : day } : x), rooms: v.rooms.map(r => r.id === room.id ? { ...r, headcount: 0 } : r) }))
    setEmptying(false); setDraft('0'); toast(`Phòng ${room.code} đã trống. Lịch sử vẫn được giữ.`)
  }
  return <div className="space-y-2">
    <form className="space-y-1" onSubmit={e => { e.preventDefault(); saveCount() }}>
      <label className="lbl" htmlFor="headcount">Số người đang ở (kể cả người chưa nhập hồ sơ)</label>
      <div className="flex gap-2">
        <input id="headcount" className="inp min-w-0 flex-1" type="text" inputMode="numeric" pattern="[0-9]*" maxLength={2} value={draft} onFocus={e => e.target.select()} onChange={e => { setDraft(e.target.value.replace(/\D/g, '')); setEmptying(false) }} />
        <button className="btn-p shrink-0 !px-6">Lưu</button>
      </div>
      {draft !== String(count) && !emptying && <p className="text-sm font-semibold text-warn">Chưa lưu. Bấm “Lưu” để áp dụng.</p>}
    </form>
    {emptying && <div role="alertdialog" aria-label="Xác nhận trả phòng" className="space-y-3 rounded-2xl border-2 border-warnline bg-warnbg p-3">
      <p className="text-base font-semibold">Đặt số người về 0 sẽ chuyển toàn bộ người đang ở hiện tại của phòng sang mục Đã ở (Lịch sử cư trú) và đánh dấu phòng Trống. Bạn chắc chắn chứ?</p>
      {stays.some(x => { const t = s.tenants.find(y => y.id === x.tenantId); return t?.cccdFront || t?.cccdBack }) &&
        <label className="flex items-center gap-2 text-base"><input type="checkbox" checked={wipe} onChange={e => setWipe(e.target.checked)} />Xóa hẳn ảnh CCCD (không khôi phục được)</label>}
      <div className="flex gap-2">
        <button type="button" className="btn-d flex-1" onClick={emptyRoom}>Đồng ý</button>
        <button type="button" className="btn flex-1" onClick={() => { setEmptying(false); setDraft(String(count)) }}>Hủy</button>
      </div>
    </div>}
    {stays.map(st => {
      const t = s.tenants.find(x => x.id === st.tenantId)!
      if (form === t.id) return <TenantForm key={st.id} room={room} tenant={t} onDone={() => setForm(null)} />
      return <div key={st.id} className="card">
        <b>{t.fullName}</b>
        <p className="text-sm text-mute">{t.phone || 'Chưa có SĐT'} · vào ở {fmtDate(st.moveIn)}{t.note ? ` · ${t.note}` : ''}</p>
        <div className="mt-2 flex gap-2"><Photo id={t.cccdFront} label="Mặt trước" /><Photo id={t.cccdBack} label="Mặt sau" /></div>
        {out === st.id ? <div className="mt-2 space-y-2 border-t border-line pt-2">
          <Field label="Ngày rời đi"><input className="inp" type="date" min={st.moveIn} value={date} onChange={e => setDate(e.target.value)} /></Field>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={wipe} onChange={e => setWipe(e.target.checked)} />Xóa hẳn ảnh CCCD (giữ tên và lịch sử ở)</label>
          <div className="flex gap-2">
            <button className="btn-p" onClick={() => {
              if (!date || date < st.moveIn) return toast('Ngày rời đi không được trước ngày vào ở.')
              ask(`Trả phòng ${room.code} cho ${t.fullName}, ngày rời ${fmtDate(date)}? Tên và lịch sử lưu trú được GIỮ LẠI.${wipe ? ' Ảnh CCCD sẽ bị XÓA HẲN, không khôi phục được.' : ' Ảnh CCCD được giữ trong hồ sơ.'}`, wipe ? 'Trả phòng và xóa ảnh' : 'Trả phòng', async () => {
                try { if (wipe) await dropPhotos(t, update) } catch { return toast('Chưa xóa được ảnh nên chưa trả phòng. Hãy thử lại.') }
                update(v => ({ ...v, stays: v.stays.map(x => x.id === st.id ? { ...x, moveOut: date } : x), rooms: v.rooms.map(r => r.id === room.id && r.headcount !== null ? { ...r, headcount: Math.max(0, r.headcount - 1) } : r) }))
                setOut(null); toast(`${t.fullName} đã trả phòng. Lịch sử vẫn được giữ.`)
              })
            }}>Trả phòng…</button>
            <button className="btn" onClick={() => setOut(null)}>Hủy</button>
          </div>
        </div> : <div className="mt-2 flex gap-2">
          <button className="btn" onClick={() => setForm(t.id)}>Sửa hồ sơ</button>
          <button className="btn-d" onClick={() => { setOut(st.id); setDate(today()); setWipe(false) }}>Trả phòng</button>
        </div>}
      </div>
    })}
    {form === 'new' ? <TenantForm room={room} onDone={() => setForm(null)} /> : <button className="btn-p w-full" onClick={() => setForm('new')}>+ Thêm người ở</button>}
  </div>
}
