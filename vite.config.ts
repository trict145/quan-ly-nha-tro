import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import { viteSingleFile } from 'vite-plugin-singlefile'
// Bản xem thử: gộp một tệp HTML. Trên Vercel: tách tệp để áp CSP chặt.
declare const process: { env: Record<string, string | undefined> }
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, '.', 'VITE_')
  return { plugins: [react(), ...(env.VITE_SUPABASE_URL || process.env.VERCEL ? [] : [viteSingleFile()])] }
})
