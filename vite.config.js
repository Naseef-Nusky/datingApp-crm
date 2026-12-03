import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

// Production: set VITE_BASE_PATH=/crm/ when serving CRM at https://yourdomain.com/crm/
const base = process.env.VITE_BASE_PATH || '/'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const apiProxyTarget = env.VITE_DEV_PROXY_API || 'http://localhost:5001'

  return {
    base,
    plugins: [react()],
    server: {
      port: 5174,
      proxy: {
        // CRM "mobile DB" path → website, which proxies to mobile worker (MOBILE_DB_*)
        '/__crm_mobile': {
          target: apiProxyTarget,
          changeOrigin: true,
        },
        '/api': {
          target: apiProxyTarget,
          changeOrigin: true,
        },
      },
    },
  }
})
