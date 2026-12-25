import type { AppState } from '../types'
import type { Repo } from '../services/types'
/** Mỗi tài khoản một cơ sở dữ liệu riêng; tài khoản đầu tiên ('main') giữ dữ liệu cũ */
export const dbName = (accountId: string) => accountId === 'main' ? 'quan-ly-nha-tro' : `quan-ly-nha-tro-${accountId}`
function create(name: string) {
  let dbp: Promise<IDBDatabase> | null = null
  const open = () => dbp ??= new Promise<IDBDatabase>((ok, no) => {
    const r = indexedDB.open(name, 1)
    r.onupgradeneeded = () => { r.result.createObjectStore('kv'); r.result.createObjectStore('photos') }
    r.onsuccess = () => { r.result.onversionchange = () => { r.result.close(); dbp = null }; ok(r.result) }; r.onerror = () => no(r.error)
  })
  async function run<T>(store: string, mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
    const db = await open()
    return new Promise((ok, no) => {
      const tx = db.transaction(store, mode); const req = fn(tx.objectStore(store))
      tx.oncomplete = () => ok(req.result); tx.onerror = () => no(tx.error); tx.onabort = () => no(tx.error)
    })
  }
  const repo: Repo = {
    load: async () => (await run('kv', 'readonly', s => s.get('state'))) ?? null,
    save: async v => { await run('kv', 'readwrite', s => s.put(v, 'state')) },
    getPhoto: async id => (await run('photos', 'readonly', s => s.get(id))) ?? null,
    putPhoto: async (id, d) => { await run('photos', 'readwrite', s => s.put(d, id)) },
    delPhoto: async id => { await run('photos', 'readwrite', s => s.delete(id)) },
    replaceAll: async (state, photos) => {
      const db = await open()
      await new Promise<void>((ok, no) => {
        const tx = db.transaction(['kv', 'photos'], 'readwrite')
        tx.objectStore('photos').clear()
        for (const [k, v] of Object.entries(photos)) tx.objectStore('photos').put(v, k)
        tx.objectStore('kv').put(state, 'state')
        tx.oncomplete = () => ok(); tx.onerror = () => no(tx.error); tx.onabort = () => no(tx.error)
      })
    }
  }
  return repo
}
const cache = new Map<string, Repo>()
export const repoFor = (accountId: string) => { let r = cache.get(accountId); if (!r) cache.set(accountId, r = create(dbName(accountId))); return r }
export const dropData = (accountId: string) => { cache.delete(accountId); indexedDB.deleteDatabase(dbName(accountId)) }
let current = repoFor('main')
export const openAccountData = (accountId: string) => { current = repoFor(accountId) }
/** Chế độ lưu trên máy: chuyển tiếp tới kho của tài khoản đang mở */
export const localRepo: Repo = {
  load: () => current.load(), save: v => current.save(v), getPhoto: id => current.getPhoto(id),
  putPhoto: (id, d) => current.putPhoto(id, d), delPhoto: id => current.delPhoto(id), replaceAll: (v, p) => current.replaceAll(v, p)
}
