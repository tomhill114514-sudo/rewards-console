import http from 'node:http'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { createConsoleServer } from './server.mjs'

const listen = server => new Promise(resolve => server.listen(0, '127.0.0.1', () => resolve(server.address().port)))
const close = server => new Promise(resolve => (server.listening ? server.close(() => resolve()) : resolve()))

let root, upstream, consoleServer, seen
beforeEach(async () => {
    root = fs.mkdtempSync(path.join(os.tmpdir(), 'console-dist-'))
    fs.writeFileSync(path.join(root, 'index.html'), '<!doctype html><title>console</title>')
    seen = []
    upstream = http.createServer((req, res) => {
        seen.push({ url: req.url, origin: req.headers.origin })
        if (req.url.startsWith('/events')) {
            res.writeHead(200, { 'Content-Type': 'text/event-stream' })
            res.write('event: hello\ndata: {}\n\n')
            return
        }
        res.writeHead(200, { 'Content-Type': 'application/json' })
        res.end('{"ok":true}')
    })
})
afterEach(async () => {
    upstream.closeAllConnections?.()
    consoleServer?.closeAllConnections?.()
    await close(upstream)
    await close(consoleServer)
    fs.rmSync(root, { recursive: true, force: true })
})

async function start(target) {
    consoleServer = createConsoleServer({ root, target })
    return `http://127.0.0.1:${await listen(consoleServer)}`
}

describe('release server', () => {
    it('serves the built page', async () => {
        const base = await start('http://127.0.0.1:9')
        const res = await fetch(`${base}/`)
        expect(res.status).toBe(200)
        expect(res.headers.get('content-type')).toContain('text/html')
        expect(await res.text()).toContain('<title>console</title>')
    })

    it('forwards /api to the Control API without the /api prefix or the browser Origin', async () => {
        const base = await start(`http://127.0.0.1:${await listen(upstream)}`)
        const res = await fetch(`${base}/api/health?x=1`, { headers: { Origin: 'http://127.0.0.1:3000' } })
        expect(await res.json()).toEqual({ ok: true })
        expect(seen[0]).toEqual({ url: '/health?x=1', origin: undefined })
    })

    it('answers 502 with a JSON error when the Control API is not running', async () => {
        const base = await start('http://127.0.0.1:9')
        const res = await fetch(`${base}/api/status`)
        expect(res.status).toBe(502)
        expect((await res.json()).error).toBeTruthy()
    })

    it('ends the browser event stream when the Control API goes away', async () => {
        const base = await start(`http://127.0.0.1:${await listen(upstream)}`)
        const res = await fetch(`${base}/api/events`)
        const reader = res.body.getReader()
        await reader.read()
        upstream.closeAllConnections()
        const outcome = await Promise.race([
            reader.read().then(
                r => (r.done ? 'ended' : 'data'),
                () => 'ended'
            ),
            new Promise(resolve => setTimeout(() => resolve('still open'), 2000))
        ])
        expect(outcome).toBe('ended')
    })

    it('does not serve files outside the build folder', async () => {
        fs.writeFileSync(path.join(path.dirname(root), 'outside-secret.txt'), 'nope')
        const base = await start('http://127.0.0.1:9')
        const res = await fetch(`${base}/..%2Foutside-secret.txt`)
        expect(await res.text()).not.toContain('nope')
        fs.rmSync(path.join(path.dirname(root), 'outside-secret.txt'))
    })
})
