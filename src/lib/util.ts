export const uid = () => Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-4)
const p2 = (n: number) => String(n).padStart(2, '0')
export const today = () => { const d = new Date(); return `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}` }
export const thisPeriod = () => today().slice(0, 7)
export const shiftPeriod = (p: string, n: number) => {
  const [y, m] = p.split('-').map(Number); const d = new Date(y, m - 1 + n, 1)
  return `${d.getFullYear()}-${p2(d.getMonth() + 1)}`
}
export const fmtPeriod = (p: string) => `${p.slice(5)}/${p.slice(0, 4)}`
export const fmtDate = (s?: string) => (s ? s.split('-').reverse().join('/') : '—')
export const money = (n: number) => Math.round(n).toLocaleString('vi-VN') + 'đ'
export const calcTotal = (oldK: number, newK: number, price: number, extra: number) => Math.round((newK - oldK) * price + extra)
export const csv = (rows: (string | number)[][]) =>
  '\uFEFF' + rows.map(r => r.map(v => {
    let s = String(v); if (typeof v === 'string' && /^[=+\-@]/.test(s)) s = "'" + s
    return `"${s.replace(/"/g, '""')}"`
  }).join(',')).join('\r\n')

export async function saveFile(filename: string, text: string | ArrayBuffer, type: string): Promise<string> {
  const c = (window as any).claude
  try {
    if (c?.use) {
      const d = await c.use('downloads')
      if (!d) return 'Màn hình này không cho tải tệp.'
      await d.save({ filename, data: text })
    } else {
      const a = document.createElement('a')
      a.href = URL.createObjectURL(new Blob([text], { type })); a.download = filename; a.click()
      setTimeout(() => URL.revokeObjectURL(a.href), 1000)
    }
    return `Đã xuất ${filename}`
  } catch { return 'Chưa tải được tệp (bạn đã hủy hoặc trình duyệt chặn).' }
}

/** Thu nhỏ ảnh (cạnh dài tối đa 1200px) và nén JPEG trước khi lưu */
export async function compressImage(file: File, max = 1200, q = 0.72): Promise<string> {
  const url = URL.createObjectURL(file)
  try {
    const img = new Image()
    await new Promise((ok, no) => { img.onload = ok; img.onerror = no; img.src = url })
    const k = Math.min(1, max / Math.max(img.width, img.height))
    const cv = document.createElement('canvas')
    cv.width = Math.round(img.width * k); cv.height = Math.round(img.height * k)
    cv.getContext('2d')!.drawImage(img, 0, 0, cv.width, cv.height)
    return cv.toDataURL('image/jpeg', q)
  } finally { URL.revokeObjectURL(url) }
}
