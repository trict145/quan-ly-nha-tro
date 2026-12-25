import { useCallback, useEffect, useRef, useState } from 'react'
import { Ctx } from './store'
import { repo, auth, isCloud } from './services'
import { useDriveBackup } from './services/drive'
import Login from './views/Login'
import AdminView from './views/AdminView'
import { openAccountData } from './services/localRepo'
import type { Account } from './services/localAuth'
import { seed, emptyState } from './db/seed'
import { migrate } from './lib/layout'
import { syncRent } from './lib/rent'
import { SOLO } from './solo'
import { Icon, IconName } from './components/Icon'
import type { AppState } from './types'
import RoomsView from './views/RoomsView'
import PowerView from './views/PowerView'
import HistoryView from './views/HistoryView'
import DataView from './views/DataView'
import RoomSheet from './components/RoomSheet'
import { Sheet } from './components/ui'

const TABS = [['rooms', 'Phòng', 'house'], ['power', 'Thu tiền', 'money'], ['history', 'Lịch sử cư trú', 'book'], ['data', 'Dữ liệu', 'save']] as const

export default function App() {
  if (SOLO) return <Main account="main" onBack={() => {}} onLogout={() => {}} />
  return <Accounts />
}

function Accounts() {
  const [user, setUser] = useState<Awaited<ReturnType<typeof auth.current>>>(null)
  const [viewing, setViewing] = useState<Account | null>(null)
  const [guest, setGuest] = useState(false)
  const [ready, setReady] = useState(false)
  useEffect(() => { auth.current().then(setUser).catch(() => {}).finally(() => setReady(true)) }, [])
  if (!ready) return <p className="p-6 text-mute">Đang mở…</p>
  if (!user && !guest) return <Login onDone={async () => setUser(await auth.current())} onGuest={() => setGuest(true)} />
  const logout = async () => { await auth.signOut(); setUser(null); setGuest(false); setViewing(null) }
  const admin = !isCloud && user?.role === 'admin'
  if (admin && !viewing) return <AdminView onOpen={a => { openAccountData(a.id); setViewing(a); scrollTo(0, 0) }} onLogout={logout} />
  const account = admin ? viewing!.id : user?.id ?? 'main'
  if (!isCloud) openAccountData(account)
  return <Main key={account} account={account} viewing={admin ? viewing!.name : undefined} onBack={() => setViewing(null)} email={user?.email} onLogout={logout} />
}

function Main({ account, viewing, onBack, email, onLogout }: { account: string; viewing?: string; onBack: () => void; email?: string; onLogout: () => void }) {
  // Chỉ tài khoản đầu tiên được nạp dữ liệu mẫu; tài khoản mới bắt đầu trống
  const fresh = () => account === 'main' ? seed() : emptyState()
  const [s, setS] = useState<AppState | null>(null)
  const [volatile, setVolatile] = useState(false)
  const [tab, setTab] = useState<typeof TABS[number][0]>('rooms')
  const [room, setRoom] = useState<string | null>(null)
  const [msg, setMsg] = useState('')
  const [confirm, setConfirm] = useState<{ msg: string; ok: string; fn: () => void } | null>(null)
  const [epoch, setEpoch] = useState(0)
  const timer = useRef<number>()
  const toast = useCallback((m: string) => { setMsg(m); clearTimeout(timer.current); timer.current = window.setTimeout(() => setMsg(''), 3200) }, [])
  const [failed, setFailed] = useState<'load' | 'save' | null>(null)
  const load = useCallback(() => {
    setFailed(null)
    const t = new Promise<never>((_, no) => setTimeout(() => no(new Error('timeout')), isCloud ? 20000 : 3000))
    Promise.race([repo.load(), t]).then(v => setS(syncRent(v ? migrate(v) : isCloud ? emptyState() : fresh()))).catch(() => {
      // Cloud: tải lỗi thì KHÔNG dựng dữ liệu thay thế, tránh ghi đè lên máy chủ
      if (isCloud) setFailed('load'); else { setVolatile(true); setS(syncRent(fresh())) }
    })
  }, [])
  useEffect(load, [load])
  const persist = useCallback((v: AppState) => repo.save(v).then(() => setFailed(null)).catch(() => isCloud ? setFailed('save') : setVolatile(true)), [])
  useEffect(() => { if (s && !volatile) persist(s) }, [s, volatile, persist])
  const drive = useDriveBackup(s, account)
  if (!s && failed) return <div className="space-y-3 p-6"><p>Không tải được dữ liệu từ máy chủ.</p><div className="flex gap-2"><button className="btn-p" onClick={load}>Thử lại</button><button className="btn" onClick={onLogout}>Đăng xuất</button></div></div>
  if (!s) return <p className="p-6 text-mute">Đang mở dữ liệu…</p>
  const store = {
    s, viewingAsAdmin: !!viewing, toast, openRoom: setRoom, drive,
    update: (fn: (x: AppState) => AppState) => setS(x => syncRent(fn(x!))),
    ask: (m: string, ok: string, fn: () => void) => setConfirm({ msg: m, ok, fn }),
    reset: (n: AppState) => { setS(syncRent(migrate(n))); setRoom(null); setEpoch(e => e + 1) }
  }
  return <Ctx.Provider value={store}>
    <div className="mx-auto max-w-3xl px-4 pb-36 pt-[calc(.5rem+env(safe-area-inset-top))]">
      <header className="mb-2 flex items-center justify-between gap-2">
        <h1 className="flex items-center gap-1.5 whitespace-nowrap text-xl font-bold"><Icon name="house" size={28} />Quản lý nhà trọ</h1>
        {!SOLO && <button className="btn !min-h-[40px] shrink-0 !px-3 !text-sm" onClick={onLogout}>{email ? 'Đăng xuất' : 'Khóa / Đăng nhập'}</button>}
      </header>
      {viewing && <div className="mb-2 flex items-center gap-2 rounded-2xl border-2 border-accent bg-accent/10 p-2">
        <button className="btn-p shrink-0 !min-h-[44px] !px-3" onClick={onBack}>‹ Tài khoản</button>
        <b className="min-w-0 flex-1 break-words text-base leading-tight">{viewing}</b>
      </div>}
      {volatile && <p className="mb-3 rounded-lg bg-warnbg p-2 text-sm text-warn">Trình duyệt này không cho lưu. Dữ liệu sẽ mất khi đóng trang.</p>}
      {failed === 'save' && <div className="mb-2 flex items-center justify-between gap-2 rounded-lg bg-warnbg p-2 text-sm text-warn">Chưa lưu được lên máy chủ.<button className="btn" onClick={() => persist(s)}>Thử lại</button></div>}
      {drive.auto && drive.status && !drive.status.ok && <button className="mb-2 w-full rounded-xl border-2 border-warnline bg-warnbg p-3 text-left text-base font-bold text-warn" onClick={() => setTab('data')}>⚠️ Chưa lưu được lên Drive. Chạm để xem.</button>}
      <main key={epoch}>
        {tab === 'rooms' && <RoomsView />}
        {tab === 'power' && <PowerView />}
        {tab === 'history' && <HistoryView />}
        {tab === 'data' && <DataView />}
      </main>
    </div>
    <nav className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-card shadow-[0_-4px_16px_rgba(15,23,42,.10)] pb-[env(safe-area-inset-bottom)]">
      <div className="mx-auto grid max-w-3xl grid-cols-4">
        {TABS.map(([k, l, ic]) => <button key={k} aria-current={tab === k ? 'page' : undefined} className={`flex min-h-[84px] flex-col items-center justify-start gap-1 border-t-4 px-0.5 pt-1.5 text-sm font-bold leading-tight ${tab === k ? 'border-accent text-accent bg-accent/10' : 'border-transparent text-ink'}`} onClick={() => { setTab(k); scrollTo(0, 0) }}><Icon name={ic as IconName} size={34} />{l}</button>)}
      </div>
    </nav>
    {room && <RoomSheet key={room} id={room} onClose={() => setRoom(null)} />}
    {confirm && <Sheet title="Xác nhận" onClose={() => setConfirm(null)}>
      <p className="mb-3">{confirm.msg}</p>
      <div className="flex gap-2"><button className="btn-d" onClick={() => { confirm.fn(); setConfirm(null) }}>{confirm.ok}</button><button className="btn" onClick={() => setConfirm(null)}>Hủy</button></div>
    </Sheet>}
    {msg && <div role="status" className="pointer-events-none fixed inset-x-4 top-24 z-40 mx-auto max-w-md rounded-lg bg-ink px-3 py-2 text-center text-sm text-bg">{msg}</div>}
  </Ctx.Provider>
}
