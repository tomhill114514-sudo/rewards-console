import { describe, expect, it } from 'vitest'
import { formatDuration, formatPoints, formatRelative, maskEmail, maskEmailsInText } from './format'

describe('formatPoints', () => {
    it('shows 未知 for null instead of 0', () => {
        expect(formatPoints(null)).toBe('未知')
        expect(formatPoints(undefined)).toBe('未知')
    })
    it('shows 未知 when the amount is not verified', () => {
        expect(formatPoints(12, false)).toBe('未知')
    })
    it('groups thousands', () => {
        expect(formatPoints(12345)).toBe('12,345')
        expect(formatPoints(0)).toBe('0')
    })
})

describe('formatDuration', () => {
    it('formats minutes and seconds', () => {
        expect(formatDuration(75)).toBe('1分15秒')
        expect(formatDuration(42)).toBe('42秒')
    })
    it('formats hours and minutes', () => {
        expect(formatDuration(3725)).toBe('1小时2分')
    })
    it('returns a dash for null', () => {
        expect(formatDuration(null)).toBe('—')
    })
})

describe('formatRelative', () => {
    const now = Date.parse('2026-12-18T12:00:00Z')
    it('handles recent and older timestamps', () => {
        expect(formatRelative('2026-12-18T11:59:40Z', now)).toBe('刚刚')
        expect(formatRelative('2026-12-18T11:57:00Z', now)).toBe('3 分钟前')
        expect(formatRelative('2026-12-18T10:00:00Z', now)).toBe('2 小时前')
        expect(formatRelative(null, now)).toBe('—')
    })
})

describe('maskEmail', () => {
    it('keeps two leading characters and the domain', () => {
        expect(maskEmail('demo.one@example.com')).toBe('de•••@example.com')
    })
    it('leaves non-emails alone', () => {
        expect(maskEmail('API')).toBe('API')
    })
})

describe('maskEmailsInText', () => {
    it('masks every email inside a log message', () => {
        expect(maskEmailsInText('Starting account: xiaoyu.lin@example.com | then wei.zhang@example.com')).toBe(
            'Starting account: xi•••@example.com | then we•••@example.com'
        )
    })
    it('leaves text without emails unchanged', () => {
        expect(maskEmailsInText('电脑端搜索 5/30 | batch pointsGained=15')).toBe('电脑端搜索 5/30 | batch pointsGained=15')
    })
})
