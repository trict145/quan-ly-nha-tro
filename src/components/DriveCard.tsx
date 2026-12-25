import { useState } from 'react'
import { useStore } from '../store'
import { errorText, isPreview } from '../services/drive'
import { isCloud } from '../services'

const when = (ms: number) => {
  const d = new Date(ms), p = (n: number) => String(n).padStart(2, '0')
  return `lúc ${p(d.getHours())}:${p(d.getMinutes())} ngày ${p(d.getDate())}/${p(d.getMonth() + 1)}/${d.getFullYear()}`
}
export default function DriveCard() {
  const { drive, s, toast } = useStore()
  const [key, setKey] = useState(drive.key)
  const [edit, setEdit] = useState(!drive.key)
  const st = drive.status
  return <div className="card space-y-3">
    <b className="text-lg">Sao lưu tự động Google Drive</b>
    <div role="status" className={`rounded-xl border-2 p-3 text-lg font-bold leading-snug ${drive.busy ? 'border-line bg-bg' : !st ? 'border-line bg-bg text-mute' : st.ok ? 'border-busyline bg-busybg text-busy' : 'border-warnline bg-warnbg text-warn'}`}>
      {drive.busy ? '⏳ Đang lưu lên Drive…' : !st ? 'Chưa sao lưu lần nào.' : st.ok ? `✅ Đã lưu ${st.auto ? 'tự động ' : ''}lên Drive ${when(st.at)}` : <>⚠️ Chưa lưu được - kiểm tra mạng<span className="block text-sm font-medium">{errorText(st.error)} ({when(st.at)})</span></>}
    </div>
    <button className="btn-p min-h-[60px] w-full !text-lg" disabled={drive.busy} onClick={() => drive.backup(false)}>☁️ Lưu lên Google Drive ngay</button>
    <button role="switch" aria-checked={drive.auto} className="flex w-full items-center justify-between gap-3 rounded-xl border-2 border-line p-3 text-left" onClick={() => {
      drive.setAuto(!drive.auto); if (!drive.auto && s.sample) toast('Đang là dữ liệu mẫu nên chưa tự gửi. Bấm “Xóa trắng” để nhập dữ liệu thật.')
    }}>
      <span className="text-base font-semibold">Tự động sao lưu khi chốt tiền điện hoặc đổi khách thuê</span>
      <span className="flex shrink-0 flex-col items-center gap-1">
        <span className={`relative h-9 w-16 rounded-full ${drive.auto ? 'bg-busyline' : 'bg-freeline'}`}><span className={`absolute top-1 h-7 w-7 rounded-full bg-white shadow ${drive.auto ? 'left-8' : 'left-1'}`} /></span>
        <b className="text-sm">{drive.auto ? 'BẬT' : 'TẮT'}</b>
      </span>
    </button>
    {drive.auto && drive.pending && !drive.busy && <p className="text-sm text-mute">Có thay đổi mới, sắp gửi…</p>}
    {!isCloud && (edit
      ? <form className="space-y-2" onSubmit={e => { e.preventDefault(); drive.setKey(key.trim()); setEdit(!key.trim()); toast('Đã lưu mã sao lưu') }}>
        <label className="block"><span className="lbl">Mã sao lưu (Admin nhập một lần, trùng BACKUP_SECRET)</span><input className="inp" type="password" autoComplete="off" value={key} onChange={e => setKey(e.target.value)} /></label>
        <button className="btn">Lưu mã</button>
      </form>
      : <button className="text-accent underline" onClick={() => setEdit(true)}>Đổi mã sao lưu</button>)}
    <p className="text-sm text-mute">{isPreview() ? 'Đây là bản xem thử nên chưa gửi được lên Drive. ' : ''}Gửi dữ liệu và tệp Excel. Không gửi ảnh CCCD.</p>
  </div>
}
