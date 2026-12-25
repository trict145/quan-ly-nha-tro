import { useCallback, useEffect, useRef, useState } from 'react'
import type { AppState } from '../types'
import { buildWorkbook } from '../lib/excel'
import { accessToken, isCloud } from './index'
import { SOLO, phoneLabel } from '../solo'

export type DriveStatus = { at: number; ok: boolean; auto: boolean; error?: string }
type Cfg = { auto: boolean; key: string; status: DriveStatus | null; sig: string }
const keyOf = (scope: string) => scope === 'main' ? 'nha-tro-drive' : `nha-tro-drive:${scope}`
const sharedKey = () => { try { return localStorage.getItem('nha-tro-drive-key') ?? '' } catch { return '' } }
const read = (KEY: string): Cfg => { const cfg = readOwn(KEY); return { ...cfg, key: cfg.key || sharedKey() } }
const readOwn = (KEY: string): Cfg => { try { return { auto: false, key: '', status: null, sig: '', ...JSON.parse(localStorage.getItem(KEY) ?? '{}') } } catch { return { auto: false, key: '', status: null, sig: '' } } }

/** Bản xem thử trong Claude không có máy chủ /api */
export const isPreview = () => !!(window as any).claude

const ERR: Record<string, string> = {
  unauthorized: 'Mã sao lưu chưa đúng, hoặc phiên đăng nhập đã hết.', bad_secret: 'Mã bí mật trong Apps Script không khớp với Vercel.',
  not_configured: 'Vercel chưa khai báo biến môi trường sao lưu.', too_large: 'Dữ liệu quá lớn để gửi tự động.',
  drive_failed: 'Google Drive chưa nhận được.', network: 'Kiểm tra mạng rồi thử lại.', preview: 'Bản xem thử không gửi được. Chỉ chạy sau khi đưa lên Vercel.'
}
export const errorText = (e?: string) => ERR[e ?? ''] ?? ERR.network

/** Chữ ký phần dữ liệu cần theo dõi: tiền điện và khách thuê */
export const signature = (s: AppState) => {
  const t = JSON.stringify([s.readings, s.tenants, s.stays, s.rentBills]); let h = 5381
  for (let i = 0; i < t.length; i++) h = ((h << 5) + h + t.charCodeAt(i)) | 0
  return `${t.length}.${h}`
}
const b64 = (buf: ArrayBuffer) => { const u = new Uint8Array(buf); let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode(...u.subarray(i, i + 0x8000)); return btoa(s) }

async function send(s: AppState, key: string, label: string): Promise<string | undefined> {
  if (isPreview()) return 'preview'
  try {
    const token = isCloud ? await accessToken() : ''
    const r = await fetch('/api/backup-drive', {
      method: 'POST', signal: AbortSignal.timeout(40000),
      headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : { 'x-backup-key': encodeURIComponent(key) }) },
      // Không gửi ảnh CCCD lên Drive
      body: JSON.stringify({ json: JSON.stringify({ app: 'quan-ly-nha-tro', state: s, photos: {}, noPhotos: true }), xlsx: b64(buildWorkbook(s)), label: SOLO ? phoneLabel() : label })
    })
    const out = await r.json().catch(() => null)
    return r.ok && out?.ok ? undefined : (out?.error ?? (r.status === 413 ? 'too_large' : 'network'))
  } catch { return 'network' }
}

export type Drive = ReturnType<typeof useDriveBackup>
export function useDriveBackup(s: AppState | null, scope: string) {
  const KEY = keyOf(scope)
  const [cfg, setCfg] = useState(() => read(KEY))
  const [busy, setBusy] = useState(false)
  const latest = useRef(s); latest.current = s
  const cfgRef = useRef(cfg); cfgRef.current = cfg
  const running = useRef(false)
  const patch = useCallback((p: Partial<Cfg>) => setCfg(c => {
    const n = { ...c, ...p }; try { localStorage.setItem(KEY, JSON.stringify(n)) } catch { /* bỏ qua */ } return n
  }), [])
  const backup = useCallback(async (auto: boolean) => {
    const data = latest.current
    if (!data || running.current) return
    running.current = true; setBusy(true)
    const error = await send(data, cfgRef.current.key, scope)
    running.current = false; setBusy(false)
    patch({ status: { at: Date.now(), ok: !error, auto, error }, ...(error ? {} : { sig: signature(data) }) })
  }, [patch])

  const sig = s && cfg.auto ? signature(s) : ''
  const pending = !!sig && sig !== cfg.sig && !!s && !s.sample && s.rooms.length > 0
  // Gom nhiều lần chốt liên tiếp thành một lần gửi; gửi lại khi có mạng
  useEffect(() => {
    if (!pending || busy) return
    const failed = cfg.status && !cfg.status.ok && Date.now() - cfg.status.at < 60000
    const t = setTimeout(() => backup(true), failed ? 60000 : 10000)
    const online = () => backup(true)
    addEventListener('online', online)
    return () => { clearTimeout(t); removeEventListener('online', online) }
  }, [pending, sig, busy, cfg.status, backup])

  return { auto: cfg.auto, key: cfg.key, status: cfg.status, busy, pending, backup, setAuto: (auto: boolean) => patch({ auto }), setKey: (key: string) => { try { localStorage.setItem('nha-tro-drive-key', key) } catch { /* bỏ qua */ } patch({ key }) } }
}
