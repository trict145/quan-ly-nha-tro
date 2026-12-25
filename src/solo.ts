/** Bản một máy: không đăng nhập, cài được lên màn hình chính, chạy khi mất mạng */
export const SOLO = import.meta.env.VITE_SOLO === '1'
export function startSolo() {
  if (!SOLO) return
  navigator.serviceWorker?.register('/sw.js').catch(() => {})
  navigator.storage?.persist?.().catch(() => {}) // xin trình duyệt đừng tự dọn dữ liệu
}

const NAME = 'nha-tro-may', ID = 'nha-tro-may-id'
const read = (k: string) => { try { return localStorage.getItem(k) ?? '' } catch { return '' } }
const write = (k: string, v: string) => { try { localStorage.setItem(k, v) } catch { /* bỏ qua */ } }
export const phoneName = () => read(NAME)
export const setPhoneName = (v: string) => write(NAME, v.trim())
/** Nhãn đưa vào tên tệp trên Drive: tên máy (bỏ dấu) + mã riêng, để nhiều máy không lẫn nhau */
export function phoneLabel() {
  let id = read(ID)
  if (!id) { id = Math.random().toString(36).slice(2, 6).padEnd(4, '0'); write(ID, id) }
  const name = phoneName().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').replace(/[^a-z0-9]/gi, '')
  return (name.slice(0, 16) || 'May') + id
}
