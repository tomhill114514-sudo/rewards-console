#!/usr/bin/env node
// Serves the built console and forwards /api to the script's Control API.
// No dependencies: run it with `node server.mjs` next to the dist folder.
//
//   PORT         port for the console (default 3000)
//   MRS_API_URL  Control API address (default http://127.0.0.1:3010)
//
// It listens on 127.0.0.1 only: anyone who can reach it can start and stop the script.
import fs from 'node:fs'
import http from 'node:http'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const TYPES = {
    '.html': 'text/html; charset=utf-8',
    '.js': 'text/javascript; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.svg': 'image/svg+xml',
    '.png': 'image/png',
    '.ico': 'image/x-icon',
    '.json': 'application/json; charset=utf-8',
    '.woff2': 'font/woff2',
    '.woff': 'font/woff',
    '.txt': 'text/plain; charset=utf-8'
}

function sendJson(res, status, body) {
    res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' })
    res.end(JSON.stringify(body))
}

function proxy(req, res, target) {
    const url = new URL(req.url.replace(/^\/api/, '') || '/', target)
    const headers = { ...req.headers, host: url.host }
    // The Control API only trusts requests without an Origin (or from localhost:3000).
    delete headers.origin
    const upstream = http.request(url, { method: req.method, headers }, upstreamRes => {
        res.writeHead(upstreamRes.statusCode ?? 502, upstreamRes.headers)
        upstreamRes.pipe(res)
        // If the API process dies mid-stream, end the browser's side too so EventSource reconnects.
        upstreamRes.on('close', () => {
            if (!res.writableEnded) res.destroy()
        })
    })
    upstream.on('error', err => {
        if (res.headersSent) res.destroy()
        else sendJson(res, 502, { error: `无法连接到 Control API（${url.origin}）：${err.message}`, code: 'UPSTREAM_UNAVAILABLE' })
    })
    // The browser left (for example it closed the log stream): drop the API request as well.
    res.on('close', () => {
        if (!res.writableEnded) upstream.destroy()
    })
    req.pipe(upstream)
}

function serveFile(req, res, root) {
    let pathname
    try {
        pathname = decodeURIComponent(new URL(req.url, 'http://x').pathname)
    } catch {
        return sendJson(res, 400, { error: 'bad path' })
    }
    const file = path.resolve(root, `.${pathname}`)
    if (file !== root && !file.startsWith(root + path.sep)) return sendJson(res, 404, { error: 'not found' })
    const target = fs.existsSync(file) && fs.statSync(file).isFile() ? file : path.join(root, 'index.html')
    if (!fs.existsSync(target)) return sendJson(res, 500, { error: 'dist/index.html 不存在，请先运行 npm run build' })
    const immutable = target.includes(`${path.sep}assets${path.sep}`)
    res.writeHead(200, {
        'Content-Type': TYPES[path.extname(target).toLowerCase()] ?? 'application/octet-stream',
        'Cache-Control': immutable ? 'public, max-age=31536000, immutable' : 'no-cache'
    })
    fs.createReadStream(target).pipe(res)
}

export function createConsoleServer({ root, target }) {
    const dist = path.resolve(root)
    return http.createServer((req, res) => {
        if (req.url === '/api' || req.url.startsWith('/api/') || req.url.startsWith('/api?')) return proxy(req, res, target)
        if (req.method !== 'GET' && req.method !== 'HEAD') return sendJson(res, 405, { error: 'method not allowed' })
        serveFile(req, res, dist)
    })
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
    const here = path.dirname(fileURLToPath(import.meta.url))
    const port = Number(process.env.PORT) || 3000
    const target = process.env.MRS_API_URL || 'http://127.0.0.1:3010'
    const server = createConsoleServer({ root: path.join(here, 'dist'), target })
    server.on('error', err => {
        console.error(err.code === 'EADDRINUSE' ? `端口 ${port} 已被占用，可以设置 PORT 换一个端口。` : err.message)
        process.exit(1)
    })
    server.listen(port, '127.0.0.1', () => {
        console.log(`Rewards 控制台：http://localhost:${port}`)
        console.log(`Control API：${target}（请确认已在脚本目录运行 npm run api）`)
    })
}
