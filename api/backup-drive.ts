// Vercel Function: trình duyệt -> /api/backup-drive -> Google Apps Script -> Drive
// Biến môi trường (KHÔNG có tiền tố VITE_ nên không lộ ra trình duyệt):
//   GOOGLE_DRIVE_WEBHOOK_URL, BACKUP_SECRET
import { createHash, timingSafeEqual } from 'node:crypto'

declare const process: { env: Record<string, string | undefined> }
const MAX = 4_200_000 // Vercel nhận tối đa 4,5 MB mỗi yêu cầu

const reply = (status: number, body: object) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } })
const same = (a: string, b: string) => timingSafeEqual(createHash('sha256').update(a).digest(), createHash('sha256').update(b).digest())

/** Bản cloud: chấp nhận Admin đã đăng nhập Supabase */
async function isAdmin(token: string) {
  const url = process.env.VITE_SUPABASE_URL, key = process.env.VITE_SUPABASE_ANON_KEY
  if (!url || !key || !token) return false
  const r = await fetch(`${url}/rest/v1/rpc/is_admin`, { method: 'POST', headers: { apikey: key, authorization: `Bearer ${token}`, 'content-type': 'application/json' }, body: '{}' })
  return r.ok && (await r.json()) === true
}

export async function POST(request: Request): Promise<Response> {
  const webhook = process.env.GOOGLE_DRIVE_WEBHOOK_URL, secret = process.env.BACKUP_SECRET
  if (!webhook || !secret) return reply(503, { ok: false, error: 'not_configured' })
  try {
    const cloud = !!process.env.VITE_SUPABASE_URL
    const allowed = cloud
      ? await isAdmin(request.headers.get('authorization')?.replace(/^Bearer /, '') ?? '')
      : same(request.headers.get('x-backup-key') ?? '', encodeURIComponent(secret))
    if (!allowed) return reply(401, { ok: false, error: 'unauthorized' })

    const text = await request.text()
    if (text.length > MAX) return reply(413, { ok: false, error: 'too_large' })
    let json: unknown, xlsx: unknown, label: unknown
    try { ({ json, xlsx, label } = JSON.parse(text)) } catch { return reply(400, { ok: false, error: 'bad_request' }) }
    if (typeof json !== 'string' || typeof xlsx !== 'string') return reply(400, { ok: false, error: 'bad_request' })

    // Máy chủ tự đặt tên tệp (giờ Việt Nam), không nhận tên từ trình duyệt
    const stamp = new Date(Date.now() + 7 * 3600_000).toISOString().slice(0, 19).replace('T', '_').replace(/:/g, '-')
    const who = typeof label === 'string' ? label.replace(/[^a-z0-9]/gi, '').slice(0, 20) : ''
    const base = `QuanLyNhaTro_${who ? `${who}_` : ''}${stamp}`
    const r = await fetch(webhook, {
      method: 'POST', headers: { 'content-type': 'application/json' }, redirect: 'follow', signal: AbortSignal.timeout(25_000),
      body: JSON.stringify({ secret, files: [
        { fileName: `${base}.json`, mimeType: 'application/json', base64: btoa(Array.from(new TextEncoder().encode(json), b => String.fromCharCode(b)).join('')) },
        { fileName: `${base}.xlsx`, mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', base64: xlsx }
      ] })
    })
    const out = await r.json().catch(() => null) as { ok?: boolean; fileName?: string; savedAt?: string; error?: string } | null
    if (!out?.ok) return reply(502, { ok: false, error: out?.error === 'bad_secret' ? 'bad_secret' : 'drive_failed' })
    return reply(200, { ok: true, fileName: out.fileName, savedAt: out.savedAt })
  } catch {
    return reply(502, { ok: false, error: 'drive_failed' })
  }
}
