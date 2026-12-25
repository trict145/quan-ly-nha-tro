import { useEffect, useState } from 'react'
import { Icon } from '../components/Icon'
import { Sheet, Field } from '../components/ui'
import AccountCard from '../components/AccountCard'
import { listAccounts, createAccount, resetPassword, removeAccount, type Account } from '../services/localAuth'
import { repoFor } from '../services/localRepo'
import { headcount, liveRooms } from '../store'

/** Trang Admin: chỉ quản lý tài khoản. Chạm tên tài khoản mới mở phòng và dữ liệu. */
export default function AdminView({ onOpen, onLogout }: { onOpen: (a: Account) => void; onLogout: () => void }) {
  const [list, setList] = useState(listAccounts)
  const [info, setInfo] = useState<Record<string, string>>({})
  const [add, setAdd] = useState(false)
  const [edit, setEdit] = useState<Account | null>(null)
  const users = list.filter(a => a.role === 'user')
  useEffect(() => {
    users.forEach(async a => {
      const s = await repoFor(a.id).load().catch(() => null)
      const text = s ? `${liveRooms(s).length} phòng · ${liveRooms(s).filter(r => headcount(s, r) > 0).length} đang ở` : a.id === 'main' ? 'Chạm để mở' : 'Chưa có phòng'
      setInfo(i => ({ ...i, [a.id]: text }))
    })
  }, [list])
  const refresh = () => { setList(listAccounts()); setAdd(false); setEdit(null) }

  return <div className="mx-auto max-w-md space-y-3 px-4 pb-10 pt-2">
    <header className="flex items-center justify-between gap-2">
      <h1 className="flex items-center gap-1.5 text-xl font-bold"><Icon name="key" size={28} />Trang Admin</h1>
      <button className="btn !min-h-[40px] !px-3 !text-sm" onClick={onLogout}>Đăng xuất</button>
    </header>
    <h2 className="text-lg font-bold">Tài khoản ({users.length})</h2>
    <ul className="space-y-2">{users.map(a => <li key={a.id} className="card !p-2">
      <button className="flex w-full items-center gap-3 rounded-xl p-2 text-left active:scale-[.98]" onClick={() => onOpen(a)}>
        <Icon name="house" size={44} />
        <span className="min-w-0 flex-1"><b className="block break-words text-xl leading-snug">{a.name}</b>
          <span className="block text-sm text-mute">{a.username} · {info[a.id] ?? '…'}</span></span>
        <span aria-hidden className="text-3xl text-mute">›</span>
      </button>
      <div className="mt-1 flex items-center justify-between gap-2 border-t border-line pt-1">
        <span className={`pl-2 text-sm ${a.hash ? 'text-mute' : 'font-bold text-warn'}`}>{a.hash ? '' : 'Chưa đặt mật khẩu'}</span>
        <button className="min-h-[44px] px-2 text-base font-semibold text-accent underline" onClick={() => setEdit(a)}>Mật khẩu / Xóa</button>
      </div>
    </li>)}</ul>
    <button className="btn-p w-full" onClick={() => setAdd(true)}>+ Thêm tài khoản</button>
    <AccountCard />
    {add && <AddSheet onClose={() => setAdd(false)} onDone={refresh} />}
    {edit && <EditSheet account={edit} onClose={() => setEdit(null)} onDone={refresh} />}
  </div>
}

function AddSheet({ onClose, onDone }: { onClose: () => void; onDone: () => void }) {
  const [name, setName] = useState(''); const [user, setUser] = useState(''); const [pw, setPw] = useState(''); const [err, setErr] = useState('')
  return <Sheet title="Thêm tài khoản" onClose={onClose}>
    <form className="space-y-2" onSubmit={e => { e.preventDefault(); createAccount(name, user, pw).then(onDone).catch(x => setErr(x.message)) }}>
      <Field label="Tên tài khoản (ví dụ: Nhà trọ cô Ba)"><input className="inp" value={name} onChange={e => setName(e.target.value)} /></Field>
      <Field label="Tên đăng nhập"><input className="inp" autoCapitalize="none" autoComplete="off" value={user} onChange={e => setUser(e.target.value)} /></Field>
      <Field label="Mật khẩu (ít nhất 6 ký tự)"><input className="inp" type="password" autoComplete="new-password" value={pw} onChange={e => setPw(e.target.value)} /></Field>
      {err && <p role="alert" className="text-bad">{err}</p>}
      <button className="btn-p w-full">Tạo tài khoản</button>
    </form>
  </Sheet>
}

function EditSheet({ account, onClose, onDone }: { account: Account; onClose: () => void; onDone: () => void }) {
  const [pw, setPw] = useState(''); const [err, setErr] = useState(''); const [sure, setSure] = useState(false)
  return <Sheet title={account.name} onClose={onClose}>
    <form className="space-y-2" onSubmit={e => { e.preventDefault(); resetPassword(account.id, pw).then(onDone).catch(x => setErr(x.message)) }}>
      <Field label={`Mật khẩu mới cho “${account.username}”`}><input className="inp" type="password" autoComplete="new-password" value={pw} onChange={e => setPw(e.target.value)} /></Field>
      {err && <p role="alert" className="text-bad">{err}</p>}
      <button className="btn-p w-full">Lưu mật khẩu</button>
    </form>
    <div className="mt-4 border-t border-line pt-3">{sure
      ? <div className="space-y-2"><p className="text-base">Xóa tài khoản này? Toàn bộ phòng, hóa đơn điện và ảnh CCCD của tài khoản sẽ <b>mất hẳn</b>.</p>
        <div className="flex gap-2"><button className="btn-d flex-1" onClick={() => { removeAccount(account.id); onDone() }}>Xóa hẳn</button><button className="btn flex-1" onClick={() => setSure(false)}>Hủy</button></div></div>
      : <button className="btn-d w-full" onClick={() => setSure(true)}>Xóa tài khoản</button>}</div>
  </Sheet>
}
