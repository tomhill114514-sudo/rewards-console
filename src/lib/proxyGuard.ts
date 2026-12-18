interface Upstream {
    on(event: 'close', listener: () => void): unknown
}
interface BrowserResponse {
    writableEnded: boolean
    destroy(): void
}
interface ProxyEvents {
    on(event: 'proxyRes', listener: (upstream: Upstream, req: unknown, res: BrowserResponse) => void): unknown
}

/**
 * The dev/preview proxy keeps the browser's side of a stream open when the API process dies,
 * so EventSource never learns the connection is gone. Close the browser's side as well.
 */
export function closeWhenUpstreamCloses(proxy: ProxyEvents): void {
    proxy.on('proxyRes', (upstream, _req, res) => {
        upstream.on('close', () => {
            if (!res.writableEnded) res.destroy()
        })
    })
}
