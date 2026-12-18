import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ApiError } from './client'
import { createDemoClient } from './demo'
import type { AccountRow, ConfigResponse, ConfigWriteResponse, HistoryRun, LogEntry, Points, Schedule, Status } from './types'

beforeEach(() => vi.useFakeTimers())
afterEach(() => vi.useRealTimers())

describe('createDemoClient', () => {
    it('starts idle with three accounts and saved history', async () => {
        const demo = createDemoClient()
        expect((await demo.get<Status>('/status')).state).toBe('idle')
        expect((await demo.get<{ accounts: AccountRow[] }>('/accounts')).accounts).toHaveLength(3)
        const history = await demo.get<{ runs: HistoryRun[] }>('/history')
        expect(history.runs.length).toBeGreaterThanOrEqual(8)
        expect(history.runs.some(r => r.status === 'partial')).toBe(true)
    })

    it('rejects a second start while a run is active', async () => {
        const demo = createDemoClient()
        await demo.send('POST', '/start', {})
        expect((await demo.get<Status>('/status')).state).toBe('running')
        const err = (await demo.send('POST', '/start', {}).catch((e: unknown) => e)) as ApiError
        expect(err).toBeInstanceOf(ApiError)
        expect(err.status).toBe(409)
        expect(err.code).toBe('ALREADY_RUNNING')
    })

    it('streams logs and points while running, then finishes', async () => {
        const demo = createDemoClient({ speed: 1 })
        const logs: LogEntry[] = []
        let exited = false
        demo.subscribe({
            onHello() {},
            onStatus() {},
            onLog: l => logs.push(l),
            onExit: () => (exited = true),
            onReset() {},
            onConnection() {}
        })
        await demo.send('POST', '/start', {})
        await vi.advanceTimersByTimeAsync(30_000)
        const mid = await demo.get<Points>('/points')
        expect(mid.accounts.length).toBeGreaterThan(0)
        expect(logs.length).toBeGreaterThan(3)
        await vi.advanceTimersByTimeAsync(10 * 60_000)
        expect(exited).toBe(true)
        expect((await demo.get<Status>('/status')).state).toBe('idle')
        const history = await demo.get<{ runs: HistoryRun[] }>('/history')
        expect(history.runs[0].status).toMatch(/completed|partial/)
    })

    it('stops an active run when asked', async () => {
        const demo = createDemoClient()
        await demo.send('POST', '/start', {})
        await demo.send('POST', '/stop', {})
        await vi.advanceTimersByTimeAsync(5_000)
        const status = await demo.get<Status>('/status')
        expect(status.state).toBe('idle')
        expect(status.lastExit?.status).toBe('cancelled')
    })

    it('applies config patches and changes the revision', async () => {
        const demo = createDemoClient()
        const before = await demo.get<ConfigResponse>('/config')
        const res = await demo.send<ConfigWriteResponse>('PATCH', '/config', { headless: true }, { 'If-Match': before.revision })
        expect(res.config.headless).toBe(true)
        expect(res.revision).not.toBe(before.revision)
        const stale = (await demo.send('PATCH', '/config', { headless: false }, { 'If-Match': before.revision }).catch((e: unknown) => e)) as ApiError
        expect(stale.status).toBe(412)
    })

    it('reports scheduling as unsupported, like a local Windows install', async () => {
        const demo = createDemoClient()
        expect((await demo.get<Schedule>('/schedule')).supported).toBe(false)
    })
})
