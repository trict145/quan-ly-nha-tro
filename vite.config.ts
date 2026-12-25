import { defineConfig, loadEnv, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import { viteSingleFile } from 'vite-plugin-singlefile'
declare const process: { env: Record<string, string | undefined> }

/** Bản một máy: thêm manifest, biểu tượng và service worker lưu sẵn mọi tệp để chạy khi mất mạng */
const offline = (): Plugin => ({
  name: 'offline', enforce: 'post',
  transformIndexHtml: () => [
    ['link', { rel: 'manifest', href: '/manifest.webmanifest' }],
    ['link', { rel: 'apple-touch-icon', href: '/icon-180.png' }],
    ['meta', { name: 'apple-mobile-web-app-capable', content: 'yes' }],
    ['meta', { name: 'mobile-web-app-capable', content: 'yes' }],
    ['meta', { name: 'apple-mobile-web-app-title', content: 'Nhà trọ' }],
    ['meta', { name: 'theme-color', content: '#f4f7fb' }]
  ].map(([tag, attrs]) => ({ tag: tag as string, attrs: attrs as Record<string, string>, injectTo: 'head' as const })),
  generateBundle(_, bundle) {
    const files = ['/', '/manifest.webmanifest', '/icon-180.png', '/icon-192.png', '/icon-512.png',
      ...Object.keys(bundle).filter(f => f !== 'index.html').map(f => '/' + f)]
    const version = Date.now().toString(36)
    this.emitFile({ type: 'asset', fileName: 'sw.js', source: `const CACHE='nha-tro-${version}',FILES=${JSON.stringify(files)}
self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(FILES)).then(()=>self.skipWaiting())))
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==CACHE).map(x=>caches.delete(x)))).then(()=>clients.claim())))
self.addEventListener('fetch',e=>{const u=new URL(e.request.url)
  if(e.request.method!=='GET'||u.origin!==location.origin||u.pathname.startsWith('/api/'))return
  e.respondWith(caches.match(e.request.mode==='navigate'?'/':e.request,{ignoreVary:true}).then(r=>r||fetch(e.request)))})
` })
  }
})

// Bản xem thử: gộp một tệp HTML. Trên Vercel: tách tệp để áp CSP chặt.
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, '.', 'VITE_')
  return { plugins: [react(), ...(env.VITE_SOLO === '1' ? [offline()] : env.VITE_SUPABASE_URL || process.env.VERCEL ? [] : [viteSingleFile()])] }
})
