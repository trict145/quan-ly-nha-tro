import { useEffect, useState } from 'react'
import { auth } from '../services'
import { Field } from './ui'

/** Đổi mật khẩu của tài khoản đang đăng nhập (chế độ lưu trên máy) */
export default function AccountCard() {
  const [done, setDone] = useState(false)
  const [open, setOpen] = useState(false); const [temp, setTemp] = useState(false)
  const [old, setOld] = useState(''); const [pw, setPw] = useState(''); const [again, setAgain] = useState(''); const [err, setErr] = useState('')
  useEffect(() => { auth.usingTemporary?.().then(setTemp).catch(() => {}) }, [])
  if (!auth.changePassword) return null
  const save = async () => {
    if (pw.length < 6) return setErr('Mật khẩu mới cần ít nhất 6 ký tự.')
    if (pw !== again) return setErr('Hai lần nhập mật khẩu mới chưa giống nhau.')
    try {
      await auth.changePassword!(old, pw)
      setTemp(await auth.usingTemporary!()); setOpen(false); setOld(''); setPw(''); setAgain(''); setErr(''); setDone(true)
    } catch (e) { setErr(e instanceof Error ? e.message : 'Chưa đổi được.') }
  }
  return <div className="card space-y-3">
    <b className="text-lg">Mật khẩu của tôi</b>
    {done && <p role="status" className="font-bold text-busy">✅ Đã đổi mật khẩu</p>}
    {temp && <p className="rounded-xl border-2 border-warnline bg-warnbg p-3 text-base font-bold text-warn">⚠️ Đang dùng mật khẩu tạm. Hãy đổi trước khi nhập dữ liệu thật.</p>}
    {open ? <form className="space-y-2" onSubmit={e => { e.preventDefault(); save() }}>
      <Field label="Mật khẩu hiện tại"><input className="inp" type="password" autoComplete="current-password" value={old} onChange={e => setOld(e.target.value)} required /></Field>
      <Field label="Mật khẩu mới"><input className="inp" type="password" autoComplete="new-password" value={pw} onChange={e => setPw(e.target.value)} required /></Field>
      <Field label="Nhập lại mật khẩu mới"><input className="inp" type="password" autoComplete="new-password" value={again} onChange={e => setAgain(e.target.value)} required /></Field>
      {err && <p role="alert" className="text-bad">{err}</p>}
      <div className="flex gap-2"><button className="btn-p flex-1">Lưu mật khẩu</button><button type="button" className="btn" onClick={() => { setOpen(false); setErr('') }}>Hủy</button></div>
    </form> : <button className="btn w-full" onClick={() => { setDone(false); setOpen(true) }}>Đổi mật khẩu</button>}
  </div>
}
