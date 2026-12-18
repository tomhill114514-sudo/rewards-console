import type { LogEntry, Status } from './types'

export class ApiError extends Error {
    readonly status: number
    readonly code: string | null
    readonly body: unknown
    constructor(status: number, message: string, code: string | null = null, body: unknown = null) {
        super(message)
        this.name = 'ApiError'
        this.status = status
        this.code = code
        this.body = body
    }
}

export type WriteMethod = 'POST' | 'PUT' | 'PATCH' | 'DELETE'

export interface StreamHandlers {
    onHello(status: Status): void
    onStatus(status: Status & { reason?: string }): void
    onLog(entry: LogEntry): void
    onExit(exit: unknown): void
    onReset(): void
    onConnection(ok: boolean): void
}

export interface ApiClient {
    readonly mode: 'http' | 'demo'
    get<T>(path: string): Promise<T>
    getWithEtag<T>(path: string): Promise<{ data: T; etag: string | null }>
    getBlob(path: string): Promise<Blob>
    send<T>(method: WriteMethod, path: string, body?: unknown, headers?: Record<string, string>): Promise<T>
    subscribe(handlers: StreamHandlers): () => void
    fileUrl(path: string): string
}

export interface HttpClientOptions {
    baseUrl?: string
    token?: string
    fetchImpl?: typeof fetch
}

const RECONNECT_MS = 3000

export function createHttpClient({ baseUrl = '/api', token = '', fetchImpl }: HttpClientOptions = {}): ApiClient {
    const base = baseUrl.replace(/\/+$/, '')
    const doFetch: typeof fetch = fetchImpl ?? ((input, init) => fetch(input, init))
    const authHeaders = (): Record<string, string> => (token ? { Authorization: `Bearer ${token}` } : {})

    async function request(path: string, init: RequestInit): Promise<Response> {
        let res: Response
        try {
            res = await doFetch(`${base}${path}`, init)
        } catch (err) {
            throw new ApiError(0, `无法连接到 Control API（${err instanceof Error ? err.message : String(err)}）`)
        }
        if (!res.ok) {
            let body: unknown = null
            try {
                body = await res.json()
            } catch {
                /* Non-JSON error bodies (for example a proxy page) keep the status text. */
            }
            const record = (body ?? {}) as { error?: string; code?: string }
            throw new ApiError(res.status, record.error ?? `${res.status} ${res.statusText}`, record.code ?? null, body)
        }
        return res
    }

    function fileUrl(path: string) {
        const url = `${base}${path}`
        if (!token) return url
        return `${url}${url.includes('?') ? '&' : '?'}token=${encodeURIComponent(token)}`
    }

    return {
        mode: 'http',
        fileUrl,
        async get<T>(path: string) {
            const res = await request(path, { headers: authHeaders() })
            return (await res.json()) as T
        },
        async getWithEtag<T>(path: string) {
            const res = await request(path, { headers: authHeaders() })
            return { data: (await res.json()) as T, etag: res.headers.get('ETag') }
        },
        async getBlob(path: string) {
            const res = await request(path, { headers: authHeaders() })
            return res.blob()
        },
        async send<T>(method: WriteMethod, path: string, body?: unknown, headers: Record<string, string> = {}) {
            const res = await request(path, {
                method,
                headers: { ...authHeaders(), ...(body === undefined ? {} : { 'Content-Type': 'application/json' }), ...headers },
                body: body === undefined ? undefined : JSON.stringify(body)
            })
            const text = await res.text()
            return (text ? JSON.parse(text) : {}) as T
        },
        subscribe(handlers: StreamHandlers) {
            let source: EventSource | null = null
            let retry: ReturnType<typeof setTimeout> | undefined
            let closed = false
            const parse = (e: Event) => JSON.parse((e as MessageEvent<string>).data)
            const open = () => {
                if (closed) return
                const path = `/events?replay=500`
                source = new EventSource(fileUrl(path))
                source.onopen = () => handlers.onConnection(true)
                source.onerror = () => {
                    handlers.onConnection(false)
                    // The browser retries on its own unless the server refused the stream.
                    if (source?.readyState === EventSource.CLOSED) {
                        source = null
                        retry = setTimeout(open, RECONNECT_MS)
                    }
                }
                source.addEventListener('hello', e => handlers.onHello(parse(e)))
                source.addEventListener('status', e => handlers.onStatus(parse(e)))
                source.addEventListener('log', e => handlers.onLog(parse(e)))
                source.addEventListener('exit', e => handlers.onExit(parse(e)))
                source.addEventListener('reset', () => handlers.onReset())
            }
            open()
            return () => {
                closed = true
                clearTimeout(retry)
                source?.close()
            }
        }
    }
}
