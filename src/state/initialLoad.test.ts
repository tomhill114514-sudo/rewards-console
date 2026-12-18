import { describe, expect, it, vi } from 'vitest'
import { ApiError } from '../api/client'
import { initialLoad, type DataKey } from './initialLoad'

const okClient = { get: vi.fn(async () => ({ ok: true })) }

describe('initialLoad', () => {
    it('opens the console when an optional endpoint fails, and reports that failure', async () => {
        const calls: DataKey[][] = []
        const refresh = vi.fn(async (keys: DataKey[]) => {
            calls.push(keys)
            if (keys.includes('diagnostics')) throw new ApiError(500, 'diagnostics folder unreadable')
        })
        const result = await initialLoad(okClient, refresh)
        expect(calls[0]).toEqual(['status'])
        expect(calls[1]).toEqual(['points', 'accounts', 'history', 'plan', 'sessions', 'schedule', 'diagnostics'])
        expect((result.partialError as ApiError).status).toBe(500)
    })

    it('reports no partial error when everything loads', async () => {
        const result = await initialLoad(okClient, vi.fn(async () => {}))
        expect(result.partialError).toBeNull()
    })

    it('fails when the API cannot be reached', async () => {
        const client = { get: vi.fn(async () => Promise.reject(new ApiError(0, 'down'))) }
        const err = (await initialLoad(client, vi.fn(async () => {})).catch((e: unknown) => e)) as ApiError
        expect(err.status).toBe(0)
    })

    it('fails when the run status cannot be read', async () => {
        const refresh = vi.fn(async (keys: DataKey[]) => {
            if (keys.includes('status')) throw new ApiError(500, 'status broken')
        })
        const err = (await initialLoad(okClient, refresh).catch((e: unknown) => e)) as ApiError
        expect(err.status).toBe(500)
    })
})
