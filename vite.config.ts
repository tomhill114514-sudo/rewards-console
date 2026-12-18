import type { ProxyOptions } from 'vite'
import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import { closeWhenUpstreamCloses } from './src/lib/proxyGuard'

// The Control API started with `npm run api` in the Microsoft-Rewards-Script folder.
const API_TARGET = process.env.MRS_API_URL || 'http://127.0.0.1:3010'

// Browser requests go to /api on this server and are forwarded to the Control API.
// Dropping the Origin header keeps a token-less local API from rejecting the page
// when it is opened as 127.0.0.1:3000 instead of localhost:3000.
const proxy: Record<string, ProxyOptions> = {
    '/api': {
        target: API_TARGET,
        changeOrigin: true,
        rewrite: path => path.replace(/^\/api/, '') || '/',
        configure: p => {
            p.on('proxyReq', req => req.removeHeader('origin'))
            closeWhenUpstreamCloses(p)
        }
    }
}

export default defineConfig({
    plugins: [react()],
    server: { port: 3000, strictPort: true, proxy },
    preview: { port: 3000, strictPort: true, proxy },
    test: { environment: 'node' }
})
