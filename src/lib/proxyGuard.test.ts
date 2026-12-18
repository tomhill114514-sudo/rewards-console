import { EventEmitter } from 'node:events'
import { describe, expect, it, vi } from 'vitest'
import { closeWhenUpstreamCloses } from './proxyGuard'

function setup(writableEnded: boolean) {
    const proxy = new EventEmitter()
    closeWhenUpstreamCloses(proxy)
    const upstream = new EventEmitter()
    const res = { writableEnded, destroy: vi.fn() }
    proxy.emit('proxyRes', upstream, {}, res)
    return { upstream, res }
}

describe('closeWhenUpstreamCloses', () => {
    it('closes the browser response when the API connection drops mid-stream', () => {
        const { upstream, res } = setup(false)
        upstream.emit('close')
        expect(res.destroy).toHaveBeenCalledTimes(1)
    })

    it('leaves responses that already finished alone', () => {
        const { upstream, res } = setup(true)
        upstream.emit('close')
        expect(res.destroy).not.toHaveBeenCalled()
    })
})
