import { createHttpClient, type ApiClient } from '../api/client'
import { createDemoClient } from '../api/demo'

export type ConnectionMode = 'proxy' | 'direct' | 'demo'

export interface ConnectionSettings {
    /** proxy: through this page's own /api route to 127.0.0.1:3010; direct: a full URL; demo: simulated data. */
    mode: ConnectionMode
    url: string
    token: string
}

const KEY = 'rewards-console.connection'
export const DEFAULT_CONNECTION: ConnectionSettings = { mode: 'proxy', url: 'http://127.0.0.1:3010', token: '' }

export function loadConnection(): ConnectionSettings {
    try {
        const raw = localStorage.getItem(KEY)
        if (raw) return { ...DEFAULT_CONNECTION, ...JSON.parse(raw) }
    } catch {
        /* Corrupt storage falls back to defaults. */
    }
    return DEFAULT_CONNECTION
}

export function saveConnection(settings: ConnectionSettings): void {
    localStorage.setItem(KEY, JSON.stringify(settings))
}

export function createClient(settings: ConnectionSettings): ApiClient {
    if (settings.mode === 'demo') return createDemoClient({ speed: 2 })
    if (settings.mode === 'direct') return createHttpClient({ baseUrl: settings.url, token: settings.token })
    return createHttpClient({ baseUrl: '/api', token: settings.token })
}

export const MODE_LABEL: Record<ConnectionMode, string> = {
    proxy: '本机',
    direct: '直连',
    demo: '演示模式'
}
