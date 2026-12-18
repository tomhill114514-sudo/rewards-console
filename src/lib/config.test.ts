import { describe, expect, it } from 'vitest'
import { countChanges, diffPatch, getPath, isDuration, setPath } from './config'

const base = {
    headless: false,
    taskDelay: { min: '15sec', max: '30sec' },
    searchSettings: { queryEngines: ['google', 'local'], searchDelay: { min: '30sec', max: '1min' } }
}

describe('getPath / setPath', () => {
    it('reads nested values', () => {
        expect(getPath(base, 'searchSettings.searchDelay.max')).toBe('1min')
        expect(getPath(base, 'missing.key')).toBeUndefined()
    })
    it('writes without mutating the original', () => {
        const next = setPath(base, 'taskDelay.min', '20sec')
        expect(getPath(next, 'taskDelay.min')).toBe('20sec')
        expect(base.taskDelay.min).toBe('15sec')
        expect(next.searchSettings).toBe(base.searchSettings)
    })
})

describe('diffPatch', () => {
    it('returns only changed leaves, nested', () => {
        const draft = setPath(setPath(base, 'taskDelay.min', '20sec'), 'headless', true)
        expect(diffPatch(base, draft)).toEqual({ headless: true, taskDelay: { min: '20sec' } })
    })
    it('treats arrays as whole values', () => {
        const draft = setPath(base, 'searchSettings.queryEngines', ['google'])
        expect(diffPatch(base, draft)).toEqual({ searchSettings: { queryEngines: ['google'] } })
    })
    it('is empty when nothing changed', () => {
        expect(diffPatch(base, structuredClone(base))).toEqual({})
        expect(countChanges(base, structuredClone(base))).toBe(0)
    })
    it('counts changed leaves', () => {
        const draft = setPath(setPath(base, 'taskDelay.min', '20sec'), 'taskDelay.max', '40sec')
        expect(countChanges(base, draft)).toBe(2)
    })
})

describe('isDuration', () => {
    it('accepts the formats the script understands', () => {
        for (const v of ['30sec', '1min', '2h', '500ms', '1.5min', '45s']) expect(isDuration(v)).toBe(true)
    })
    it('rejects anything else', () => {
        for (const v of ['', 'soon', '10 minutes ago', 'min']) expect(isDuration(v)).toBe(false)
    })
})
