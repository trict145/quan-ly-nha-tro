import { useState } from 'react'
import { auth, isCloud } from '../services'
import { forgetLocalAdmin } from '../services/localAuth'
import { Field } from '../components/ui'
import { Icon } from '../components/Icon'

export default function Login({ onDone, onGuest }: { onDone: () => void; onGuest: () => void }) {
  const setup = auth.needsSetup()
  const [email, setEmail] = useState(isCloud ? '' : 'admin'); const [pw, setPw] = useState(''); const [again, setAgain] = useState('')
  const [err, setErr] = useState(''); const [busy, setBusy] = useState(false); const [forgot, setForgot] = useState(false); const [, redraw] = useState(0)
  const submit = async () => {
    if (setup && pw.length < 8) return setErr('Mật khẩu cần ít nhất 8 ký tự.')
    if (setup && pw !== again) return setErr('Hai lần nhập mật khẩu chưa giống nhau.')
    setBusy(true); setErr('')
    try { await (setup ? auth.setup(email.trim(), pw) : auth.signIn(email.trim(), pw)); onDone() }
    catch (e) { setErr(e instanceof Error && e.message ? e.message : 'Không đăng nhập được.'); setBusy(false) }
  }
  return <div className="mx-auto max-w-sm space-y-4 px-4 py-8">
    <div className="text-center"><Icon name="key" size={72} className="mx-auto" /><h1 className="mt-2 text-2xl font-bold">{setup ? 'Tạo tài khoản Admin' : 'Đăng nhập Admin'}</h1><p className="text-mute">Quản lý nhà trọ</p></div>
    <form className="card space-y-3" onSubmit={e => { e.preventDefault(); submit() }}>
      <Field label={isCloud ? 'Email' : 'Tên đăng nhập'}><input className="inp" type={isCloud ? 'email' : 'text'} autoCapitalize="none" autoComplete="username" value={email} onChange={e => setEmail(e.target.value)} required /></Field>
      <Field label="Mật khẩu"><input className="inp" type="password" autoComplete={setup ? 'new-password' : 'current-password'} value={pw} onChange={e => setPw(e.target.value)} required /></Field>
      {setup && <Field label="Nhập lại mật khẩu"><input className="inp" type="password" autoComplete="new-password" value={again} onChange={e => setAgain(e.target.value)} required /></Field>}
      {err && <p className="text-bad">{err}</p>}
      <button className="btn-p w-full" disabled={busy}>{busy ? 'Đang kiểm tra…' : setup ? 'Tạo và vào' : 'Đăng nhập'}</button>
    </form>
    {!isCloud && setup && <button className="btn w-full" onClick={onGuest}>Xem thử, chưa đặt khóa</button>}
    {!isCloud && <p className="text-sm text-mute">Ở bản dùng thử, khóa này chỉ che màn hình trên thiết bị, không mã hóa dữ liệu.</p>}
    {!isCloud && !setup && (forgot ? <div className="card space-y-2"><p className="text-sm">Admin sẽ trở về mật khẩu tạm; người cầm máy có thể vào xem mọi tài khoản.</p><button className="btn-d" onClick={() => { forgetLocalAdmin(); setForgot(false); redraw(n => n + 1) }}>Đặt lại khóa</button></div>
      : <button className="w-full text-accent underline" onClick={() => setForgot(true)}>Quên mật khẩu?</button>)}
  </div>
}
