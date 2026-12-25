/** Bản một máy: không đăng nhập, cài được lên màn hình chính, chạy khi mất mạng */
export const SOLO = import.meta.env.VITE_SOLO === '1'
export function startSolo() {
  if (!SOLO) return
  navigator.serviceWorker?.register('/sw.js').catch(() => {})
  navigator.storage?.persist?.().catch(() => {}) // xin trình duyệt đừng tự dọn dữ liệu
}
