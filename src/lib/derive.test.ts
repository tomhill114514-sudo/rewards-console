import { describe, expect, it } from 'vitest'
import type { HistoryRun, Points, Status } from '../api/types'
import { latestBalances, totalBalance } from './derive'

const points = (accounts: { email: string; balance: number | null }[]) => ({ accounts }) as unknown as Points
const run = (accounts: { email: string; currentBalance: number | null }[]) => ({ operation: 'rewards', accounts }) as unknown as HistoryRun

describe('latestBalances', () => {
    it('prefers the live balance from the current run', () => {
        const map = latestBalances(points([{ email: 'a', balance: 120 }]), [run([{ email: 'a', currentBalance: 100 }])])
        expect(map.get('a')).toBe(120)
    })
    it('falls back to the most recent history record that has a balance', () => {
        const map = latestBalances(points([{ email: 'a', balance: null }]), [
            run([{ email: 'b', currentBalance: 5 }]),
            run([{ email: 'a', currentBalance: null }]),
            run([{ email: 'a', currentBalance: 90 }]),
            run([{ email: 'a', currentBalance: 80 }])
        ])
        expect(map.get('a')).toBe(90)
        expect(map.get('b')).toBe(5)
    })
})

describe('totalBalance', () => {
    it('sums known balances of the configured accounts only', () => {
        const balances = new Map([
            ['a', 100],
            ['b', 50],
            ['gone', 999]
        ])
        expect(totalBalance(['a', 'b', 'c'], balances)).toEqual({ total: 150, known: 2 })
    })
    it('returns null when no balance is known', () => {
        expect(totalBalance(['a'], new Map())).toEqual({ total: null, known: 0 })
    })
})

describe('displayedRun', () => {
    it('is exercised through the overview; placeholder keeps the import honest', async () => {
        const { displayedRun } = await import('./derive')
        const status = { run: { runId: null } } as unknown as Status
        expect(displayedRun(status, [])).toBeNull()
        expect(displayedRun(status, [run([])])?.source).toBe('history')
        expect(displayedRun({ run: { runId: 'x' } } as unknown as Status, [])?.source).toBe('live')
    })
})
