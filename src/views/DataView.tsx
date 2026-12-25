import { useStore } from '../store'
import ExcelButton from '../components/ExcelButton'
import DriveCard from '../components/DriveCard'
import AccountCard from '../components/AccountCard'
import { repo, isCloud } from '../services'
import { SOLO } from '../solo'
import { emptyState, seed } from '../db/seed'
import { saveFile, today } from '../lib/util'
import type { AppState } from '../types'

export default function DataView() {
  const { s, ask, toast, reset, viewingAsAdmin } = useStore()
  const backup = async () => {
    const photos: Record<string, string> = {}
    for (const t of s.tenants) for (const k of [t.cccdFront, t.cccdBack]) if (k) { const v = await repo.getPhoto(k); if (v) photos[k] = v }
    toast(await saveFile(`sao-luu-nha-tro-${today()}.json`, JSON.stringify({ app: 'quan-ly-nha-tro', state: s, photos }), 'application/json'))
  }
  const restore = async (file: File) => {
    try {
      const j = JSON.parse(await file.text())
      const st = j.state as AppState
      if (j.app !== 'quan-ly-nha-tro' || st?.version !== 1 || !['areas', 'rooms', 'blocks', 'tenants', 'stays', 'readings'].every(k => Array.isArray((st as any)[k])) || !st.areas.length || (st.rentBills !== undefined && !Array.isArray(st.rentBills))) throw 0
      const photos = Object.fromEntries(Object.entries(j.photos ?? {}).filter(([, v]) => typeof v === 'string' && v.startsWith('data:image/'))) as Record<string, string>
      if (j.noPhotos) for (const t of st.tenants) for (const k of [t.cccdFront, t.cccdBack]) if (k) { const v = await repo.getPhoto(k).catch(() => null); if (v) photos[k] = v }
      ask(`Khôi phục ${st.rooms.length} phòng, ${st.tenants.length} hồ sơ? Toàn bộ dữ liệu hiện tại sẽ bị thay thế.`, 'Khôi phục', async () => {
        await repo.replaceAll(st, photos); reset(st); toast('Đã khôi phục dữ liệu')
      })
    } catch { toast('Tệp không đúng định dạng sao lưu.') }
  }
  const wipe = (next: AppState, msg: string, ok: string) => ask(msg, ok, async () => { await repo.replaceAll(next, {}); reset(next) })
  return <div className="space-y-3">
    <p className="card text-sm">{isCloud ? 'Chế độ Cloud: dữ liệu lưu trên Supabase, ảnh CCCD ở kho riêng tư.' : SOLO ? 'Dữ liệu lưu ngay trong điện thoại này, không cần mạng. Có mạng thì gửi bản sao lên Drive (không gửi ảnh CCCD).' : 'Chế độ dùng thử: dữ liệu chỉ nằm trên thiết bị này.'}</p>
    {!viewingAsAdmin && !SOLO && <AccountCard />}
    <DriveCard />
    <div className="card space-y-2">
      <b>Xuất báo cáo Excel</b>
      <p className="text-sm text-mute">3 sheet: danh sách phòng, thu tiền theo tháng, lịch sử cư trú. Tệp có tên và số điện thoại người thuê.</p>
      <ExcelButton />
    </div>
    <div className="card space-y-2">
      <b>Sao lưu và khôi phục</b>
      <p className="text-sm text-mute">Tệp JSON gồm toàn bộ dữ liệu và ảnh CCCD, chưa mã hóa. Cất ở nơi an toàn.</p>
      <div className="flex flex-wrap gap-2">
        <button className="btn-p" onClick={backup}>Tải bản sao lưu</button>
        <label className="btn cursor-pointer focus-within:ring-2 ring-accent">Khôi phục từ tệp<input type="file" accept=".json,application/json" className="sr-only" onChange={e => { const f = e.target.files?.[0]; e.target.value = ''; f && restore(f) }} /></label>
      </div>
    </div>
    <div className="card space-y-2">
      <b>Bắt đầu dùng thật</b>
      <p className="text-sm text-mute">Xóa hết dữ liệu mẫu để nhập phòng của mình.</p>
      <div className="flex flex-wrap gap-2">
        <button className="btn-d" onClick={() => wipe(emptyState(), 'Xóa toàn bộ dữ liệu và ảnh ? Không khôi phục được nếu chưa sao lưu.', 'Xóa hết')}>Xóa trắng</button>
        {!isCloud && <button className="btn" onClick={() => wipe(seed(), 'Nạp lại dữ liệu mẫu? Dữ liệu hiện tại sẽ mất.', 'Nạp mẫu')}>Nạp lại dữ liệu mẫu</button>}
      </div>
    </div>
  </div>
}
