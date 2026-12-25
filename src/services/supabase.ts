import type { SupabaseClient } from '@supabase/supabase-js'
import type { AppState } from '../types'
import type { Auth, Repo } from './types'
import { TABLES, diff, fromRow } from './mapping'

const BUCKET = 'cccd', PAGE = 1000
const check = <T extends { error: any }>(r: T) => { if (r.error) throw new Error(r.error.message); return r }
const chunk = <T,>(a: T[], n = 500) => Array.from({ length: Math.ceil(a.length / n) }, (_, i) => a.slice(i * n, i * n + n))

export function supabaseServices(db: SupabaseClient): { repo: Repo; auth: Auth } {
  let saved: AppState | null = null            // bản đã nằm trên máy chủ
  let queue: Promise<void> = Promise.resolve() // ghi tuần tự, tránh ghi đè lộn thứ tự
  const uid = async () => {
    const id = (await db.auth.getSession()).data.session?.user.id
    if (!id) throw new Error('Phiên đăng nhập đã hết.')
    return id
  }
  const path = async (key: string) => `${await uid()}/${key}.jpg`
  async function readAll(table: string) {
    const out: any[] = []
    for (let from = 0; ; from += PAGE) {
      const { data } = check(await db.from(table).select('*').order('id').range(from, from + PAGE - 1))
      out.push(...data!); if (data!.length < PAGE) return out
    }
  }
  async function push(next: AppState) {
    const changes = diff(saved, next)
    for (const c of [...changes].reverse()) for (const ids of chunk(c.remove, 100)) check(await db.from(c.table).delete().in('id', ids))
    for (const c of changes) for (const rows of chunk(c.upsert)) check(await db.from(c.table).upsert(rows, { onConflict: 'owner,id' }))
    if (!saved || saved.unitPrice !== next.unitPrice) check(await db.from('settings').upsert({ unit_price: next.unitPrice }, { onConflict: 'owner' }))
    saved = next
  }
  const repo: Repo = {
    async load() {
      const lists = await Promise.all(TABLES.map(async t => [t.key, (await readAll(t.table)).map(r => fromRow(t.cols, r))] as const))
      const { data } = check(await db.from('settings').select('unit_price').maybeSingle())
      const data_ = Object.fromEntries(lists) as any
      if (!data_.areas.length) { saved = null; return null }
      return (saved = { version: 1, layoutVertical: true, sample: false, unitPrice: Number(data?.unit_price ?? 3500), ...data_ })
    },
    save(s) { const run = queue.then(() => push(s)); queue = run.catch(() => {}); return run },
    async getPhoto(key) {
      const { data, error } = await db.storage.from(BUCKET).download(await path(key))
      if (error) return null
      return new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result as string); r.onerror = no; r.readAsDataURL(data) })
    },
    async putPhoto(key, dataUrl) {
      const blob = await (await fetch(dataUrl)).blob()
      check(await db.storage.from(BUCKET).upload(await path(key), blob, { contentType: 'image/jpeg', upsert: true }))
    },
    async delPhoto(key) { check(await db.storage.from(BUCKET).remove([await path(key)])) },
    async replaceAll(state, photos) {
      const old = (saved?.tenants ?? []).flatMap(t => [t.cccdFront, t.cccdBack]).filter(Boolean) as string[]
      for (const [k, v] of Object.entries(photos)) await repo.putPhoto(k, v)
      await repo.save({ ...state, sample: false })
      const keep = new Set(state.tenants.flatMap(t => [t.cccdFront, t.cccdBack]))
      for (const k of old) if (!keep.has(k)) await repo.delPhoto(k)
    }
  }
  const auth: Auth = {
    needsSetup: () => false,
    current: async () => { const u = (await db.auth.getSession()).data.session?.user; return u ? { email: u.email ?? '' } : null },
    async signIn(email, password) {
      const { error } = await db.auth.signInWithPassword({ email, password })
      if (error) throw new Error('Email hoặc mật khẩu chưa đúng.')
      const { data } = await db.rpc('is_admin')
      if (!data) { await db.auth.signOut(); throw new Error('Tài khoản này chưa được cấp quyền quản trị.') }
    },
    setup: async () => { throw new Error('Tài khoản Admin được tạo trong Supabase.') },
    signOut: async () => { saved = null; queue = Promise.resolve(); await db.auth.signOut() }
  }
  return { repo, auth }
}
