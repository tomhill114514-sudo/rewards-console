import { describe, expect, it } from 'vitest'
import { filterLogs, mergeLogs } from './logs'

const log = (id: number, level = 'info', user: string | null = null, message = '') => ({
    id,
    level,
    user,
    message,
    title: null,
    platform: null,
    ts: null
})

describe('mergeLogs', () => {
    it('deduplicates by id and sorts ascending', () => {
        const merged = mergeLogs([log(2), log(1)], [log(2), log(3)])
        expect(merged.map(l => l.id)).toEqual([1, 2, 3])
    })
    it('keeps only the newest entries up to the cap', () => {
        const merged = mergeLogs([log(1), log(2)], [log(3)], 2)
        expect(merged.map(l => l.id)).toEqual([2, 3])
    })
})

describe('filterLogs', () => {
    const logs = [
        log(1, 'debug', 'a@x.com', 'trace'),
        log(2, 'info', 'a@x.com', 'Starting account'),
        log(3, 'warn', 'b@x.com', 'Slow page'),
        log(4, 'error', 'b@x.com', 'Login failed')
    ]
    it('filters by minimum level', () => {
        expect(filterLogs(logs, { level: 'warn' }).map(l => l.id)).toEqual([3, 4])
    })
    it('filters by account', () => {
        expect(filterLogs(logs, { level: 'debug', account: 'a@x.com' }).map(l => l.id)).toEqual([1, 2])
    })
    it('filters by case-insensitive query', () => {
        expect(filterLogs(logs, { level: 'debug', query: 'LOGIN' }).map(l => l.id)).toEqual([4])
    })
})
