import { describe, expect, it } from 'vitest'
import { ApiError } from '../api/client'
import { describeError } from './errors'

describe('describeError', () => {
    it('explains an unreachable API', () => {
        expect(describeError(new ApiError(0, 'Failed to fetch'))).toContain('无法连接')
    })
    it('explains a missing or wrong token', () => {
        expect(describeError(new ApiError(401, 'Unauthorized'))).toContain('Token')
    })
    it('points to the config-write switch when writes are disabled', () => {
        const err = new ApiError(403, 'Config writes are disabled. Set API_ALLOW_CONFIG_WRITE=true to enable.')
        expect(describeError(err)).toContain('API_ALLOW_CONFIG_WRITE=true')
    })
    it('explains run conflicts by code', () => {
        expect(describeError(new ApiError(409, 'x', 'ALREADY_RUNNING'))).toBe('已有任务在运行，请等它结束或先停止。')
        expect(describeError(new ApiError(409, 'x', 'NOT_RUNNING'))).toBe('当前没有正在运行的任务。')
    })
    it('explains a stale config revision', () => {
        expect(describeError(new ApiError(412, 'Config revision changed'))).toBe('配置已在别处被修改，请重新加载后再保存。')
    })
    it('lists validation errors', () => {
        const err = new ApiError(422, 'Config validation failed', null, { errors: ['taskDelay.min: invalid duration'] })
        expect(describeError(err)).toBe('配置校验失败：taskDelay.min: invalid duration')
    })
    it('falls back to the message of plain errors', () => {
        expect(describeError(new Error('boom'))).toBe('boom')
    })
})
