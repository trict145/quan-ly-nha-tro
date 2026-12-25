import { useState } from 'react'
import { Photo, dropPhotos } from '../components/Residents'
import { useStore } from '../store'
import { fmtDate } from '../lib/util'

export default function HistoryView() {
  const { s, update, ask, toast } = useStore()
  const [q, setQ] = useState(''); const [room, setRoom] = useState(''); const [open, setOpen] = useState<string | null>(null)
  const codeOf = (id: string, fallback: string) => s.rooms.find(r => r.id === id)?.code ?? fallback
  const codes = [...new Set(s.stays.map(x => codeOf(x.roomId, x.roomCode)))].sort()
  const norm = (v: string) => v.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').toLowerCase()
  const list = s.stays.map(x => ({ x, t: s.tenants.find(t => t.id === x.tenantId)! }))
    .filter(({ x, t }) => (!room || codeOf(x.roomId, x.roomCode) === room) && norm(t.fullName + ' ' + t.phone).includes(norm(q)))
    .sort((a, b) => b.x.moveIn.localeCompare(a.x.moveIn))
  return <div className="space-y-3">
    <div className="grid grid-cols-[1fr_auto] gap-2">
      <input className="inp" placeholder="Tìm tên hoặc SĐT" aria-label="Tìm tên hoặc số điện thoại" value={q} onChange={e => setQ(e.target.value)} />
      <select className="inp !w-32" aria-label="Lọc theo phòng" value={room} onChange={e => setRoom(e.target.value)}><option value="">Mọi phòng</option>{codes.map(c => <option key={c}>{c}</option>)}</select>
    </div>
    <ul className="space-y-2">
      {list.map(({ x, t }) => <li key={x.id} className="card">
        <button className="flex w-full justify-between gap-2 text-left" onClick={() => setOpen(open === x.id ? null : x.id)}>
          <span><b>{t.fullName}</b><span className="block text-sm text-mute">Phòng {codeOf(x.roomId, x.roomCode)} · {fmtDate(x.moveIn)} → {x.moveOut ? fmtDate(x.moveOut) : 'nay'}</span></span>
          <span className={`h-fit rounded px-1.5 py-0.5 text-xs ${x.moveOut ? 'border border-line text-mute' : 'bg-busybg text-busy'}`}>{x.moveOut ? 'Đã đi' : 'Đang ở'}</span>
        </button>
        {open === x.id && <div className="mt-2 border-t border-line pt-2 text-sm">
          <p>SĐT: {t.phone || '—'}</p>{t.note && <p>Ghi chú: {t.note}</p>}
          <div className="mt-2 flex gap-2"><Photo id={t.cccdFront} label="Mặt trước" /><Photo id={t.cccdBack} label="Mặt sau" /></div>
          {(t.cccdFront || t.cccdBack) ? <button className="btn-d mt-2" onClick={() => ask(`Xóa hẳn ảnh CCCD của ${t.fullName}? Không khôi phục được. Họ tên và lịch sử lưu trú vẫn giữ.`, 'Xóa ảnh', async () => { await dropPhotos(t, update); toast('Đã xóa ảnh CCCD') })}>Xóa hẳn ảnh CCCD</button>
            : <p className="text-mute">Không lưu ảnh CCCD.</p>}
        </div>}
      </li>)}
      {!list.length && <li className="text-sm text-mute">Không có hồ sơ phù hợp.</li>}
    </ul>
  </div>
}
