import { describe, expect, it } from 'vitest'
import { ApiError, createHttpClient } from './client'

type Call = { url: string; init: RequestInit }

function fakeFetch(respond: (call: Call) => Response | Promise<Response>) {
    const calls: Call[] = []
    const impl = async (url: string | URL | Request, init: RequestInit = {}) => {
        const call = { url: String(url), init }
        calls.push(call)
        return respond(call)
    }
    return { calls, impl: impl as typeof fetch }
}

const json = (status: number, body: unknown, headers: Record<string, string> = {}) =>
    new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', ...headers } })

describe('createHttpClient', () => {
    it('sends the token as a Bearer header', async () => {
        const f = fakeFetch(() => json(200, { ok: true }))
        const client = createHttpClient({ baseUrl: 'http://127.0.0.1:3010', token: 'abc', fetchImpl: f.impl })
        await client.get('/health')
        expect(f.calls[0].url).toBe('http://127.0.0.1:3010/health')
        expect(new Headers(f.calls[0].init.headers).get('Authorization')).toBe('Bearer abc')
    })

    it('omits the Authorization header without a token', async () => {
        const f = fakeFetch(() => json(200, {}))
        const client = createHttpClient({ baseUrl: '/api', token: '', fetchImpl: f.impl })
        await client.get('/status')
        expect(f.calls[0].url).toBe('/api/status')
        expect(new Headers(f.calls[0].init.headers).has('Authorization')).toBe(false)
    })

    it('passes If-Match and a JSON body on writes', async () => {
        const f = fakeFetch(() => json(200, { ok: true }))
        const client = createHttpClient({ baseUrl: '/api', fetchImpl: f.impl })
        await client.send('PATCH', '/config', { headless: true }, { 'If-Match': '"r1"' })
        const headers = new Headers(f.calls[0].init.headers)
        expect(f.calls[0].init.method).toBe('PATCH')
        expect(headers.get('If-Match')).toBe('"r1"')
        expect(headers.get('Content-Type')).toBe('application/json')
        expect(f.calls[0].init.body).toBe('{"headless":true}')
    })

    it('returns the ETag with getWithEtag', async () => {
        const f = fakeFetch(() => json(200, { revision: 'r9' }, { ETag: '"r9"' }))
        const client = createHttpClient({ baseUrl: '/api', fetchImpl: f.impl })
        const { data, etag } = await client.getWithEtag<{ revision: string }>('/config')
        expect(data.revision).toBe('r9')
        expect(etag).toBe('"r9"')
    })

    it('maps an HTTP error body to ApiError with status and code', async () => {
        const f = fakeFetch(() => json(409, { error: 'A run is already active.', code: 'ALREADY_RUNNING' }))
        const client = createHttpClient({ baseUrl: '/api', fetchImpl: f.impl })
        const err = (await client.send('POST', '/start', {}).catch((e: unknown) => e)) as ApiError
        expect(err).toBeInstanceOf(ApiError)
        expect(err.status).toBe(409)
        expect(err.code).toBe('ALREADY_RUNNING')
        expect(err.message).toBe('A run is already active.')
    })

    it('maps a network failure to ApiError with status 0', async () => {
        const f = fakeFetch(() => {
            throw new TypeError('Failed to fetch')
        })
        const client = createHttpClient({ baseUrl: '/api', fetchImpl: f.impl })
        const err = (await client.get('/health').catch((e: unknown) => e)) as ApiError
        expect(err).toBeInstanceOf(ApiError)
        expect(err.status).toBe(0)
    })

    it('downloads files with the Authorization header', async () => {
        const f = fakeFetch(() => new Response('PNGDATA', { status: 200 }))
        const client = createHttpClient({ baseUrl: '/api', token: 'abc', fetchImpl: f.impl })
        const blob = await client.getBlob('/diagnostics/run1/screenshot.png')
        expect(await blob.text()).toBe('PNGDATA')
        expect(f.calls[0].url).toBe('/api/diagnostics/run1/screenshot.png')
        expect(new Headers(f.calls[0].init.headers).get('Authorization')).toBe('Bearer abc')
    })

    it('builds download URLs with the token only for direct connections', () => {
        const direct = createHttpClient({ baseUrl: 'http://h:3010/', token: 't k', fetchImpl: fetch })
        expect(direct.fileUrl('/events')).toBe('http://h:3010/events?token=t%20k')
        const proxied = createHttpClient({ baseUrl: '/api', fetchImpl: fetch })
        expect(proxied.fileUrl('/events')).toBe('/api/events')
    })
})
