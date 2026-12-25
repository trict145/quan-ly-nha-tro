import type { Auth } from './types'
import { dropData } from './localRepo'
// Tài khoản lưu trên máy. Chỉ che giao diện, KHÔNG mã hóa dữ liệu.
const KEY = 'nha-tro-accounts', OLD = 'nha-tro-admin', SES = 'nha-tro-session'
export type Account = { id: string; name: string; username: string; role: 'admin' | 'user'; salt?: string; hash?: string }
// Mật khẩu tạm của Admin (theo yêu cầu chủ trọ, phải đổi trước khi nhập dữ liệu thật)
const TMP_USER = 'admin', TMP_PASS = '123123'

const hex = (b: ArrayBuffer | Uint8Array) => Array.from(new Uint8Array(b as ArrayBuffer), x => x.toString(16).padStart(2, '0')).join('')
async function derive(pw: string, salt: string) {
  const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(pw), 'PBKDF2', false, ['deriveBits'])
  return hex(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: new TextEncoder().encode(salt), iterations: 150000 }, k, 256))
}
const secret = async (pw: string) => { const salt = hex(crypto.getRandomValues(new Uint8Array(16))); return { salt, hash: await derive(pw, salt) } }

let memory: Account[] | null = null
export function listAccounts(): Account[] {
  try { const v = JSON.parse(localStorage.getItem(KEY) ?? 'null'); if (v) return v } catch { /* bỏ qua */ }
  if (memory) return memory
  // Lần đầu: giữ Admin cũ (nếu có), dữ liệu đang có thuộc tài khoản 'main'
  let old: { email: string; salt: string; hash: string } | null = null
  try { old = JSON.parse(localStorage.getItem(OLD) ?? 'null') } catch { /* bỏ qua */ }
  const first: Account[] = [
    { id: 'admin', name: 'Quản trị', username: old?.email ?? TMP_USER, role: 'admin', salt: old?.salt, hash: old?.hash },
    { id: 'main', name: 'Nhà trọ của tôi', username: 'chutro', role: 'user' }
  ]
  write(first)
  return first
}
function write(a: Account[]) { memory = a; try { localStorage.setItem(KEY, JSON.stringify(a)) } catch { /* bỏ qua */ } }
const patch = (id: string, p: Partial<Account>) => write(listAccounts().map(a => a.id === id ? { ...a, ...p } : a))

const session = (v?: string | null) => {
  try { if (v === undefined) return sessionStorage.getItem(SES); v === null ? sessionStorage.removeItem(SES) : sessionStorage.setItem(SES, v) } catch { /* bỏ qua */ }
  return v ?? null
}
const token = (a: Account) => `${a.id}:${a.hash ?? TMP_PASS}`
const signedIn = () => listAccounts().find(a => token(a) === session())

export async function createAccount(name: string, username: string, password: string) {
  const u = username.trim().toLowerCase()
  if (!name.trim()) throw new Error('Hãy nhập tên tài khoản.')
  if (!/^[a-z0-9._-]{3,30}$/.test(u)) throw new Error('Tên đăng nhập 3–30 ký tự, viết liền, không dấu.')
  if (listAccounts().some(a => a.username.toLowerCase() === u)) throw new Error('Tên đăng nhập này đã có.')
  if (password.length < 6) throw new Error('Mật khẩu cần ít nhất 6 ký tự.')
  const s = await secret(password)
  write([...listAccounts(), { id: Math.random().toString(36).slice(2, 10), name: name.trim(), username: u, role: 'user', ...s }])
}
export async function resetPassword(id: string, password: string) {
  if (password.length < 6) throw new Error('Mật khẩu cần ít nhất 6 ký tự.')
  patch(id, await secret(password))
}
export function removeAccount(id: string) {
  if (id === 'admin') return
  write(listAccounts().filter(a => a.id !== id))
  dropData(id)
  try { localStorage.removeItem(id === 'main' ? 'nha-tro-drive' : `nha-tro-drive:${id}`) } catch { /* bỏ qua */ }
}

export const localAuth: Auth = {
  needsSetup: () => false,
  current: async () => { const a = signedIn(); return a ? { email: a.username, id: a.id, role: a.role, name: a.name } : null },
  async usingTemporary() { const a = signedIn(); return !!a && a.role === 'admin' && (!a.hash || await derive(TMP_PASS, a.salt!) === a.hash) },
  async setup() { throw new Error('Tài khoản do Admin tạo.') },
  async signIn(username, password) {
    const a = listAccounts().find(x => x.username.toLowerCase() === username.toLowerCase())
    const ok = a && (a.hash ? await derive(password, a.salt!) === a.hash : a.role === 'admin' && password === TMP_PASS)
    if (!a || !ok) throw new Error('Tên đăng nhập hoặc mật khẩu chưa đúng.')
    session(token(a))
  },
  async changePassword(oldPassword, newPassword) {
    const a = signedIn()
    if (!a || !(a.hash ? await derive(oldPassword, a.salt!) === a.hash : oldPassword === TMP_PASS)) throw new Error('Mật khẩu hiện tại chưa đúng.')
    await resetPassword(a.id, newPassword)
    session(token(listAccounts().find(x => x.id === a.id)!))
  },
  signOut: async () => { session(null) }
}
/** Quên mật khẩu: chỉ đưa Admin về mật khẩu tạm, không xóa tài khoản hay dữ liệu */
export const forgetLocalAdmin = () => { patch('admin', { username: TMP_USER, salt: undefined, hash: undefined }); session(null) }
