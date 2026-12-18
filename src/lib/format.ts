const numberFormat = new Intl.NumberFormat('en-US')

/** Points as shown to the user. Unknown or unverified amounts are never shown as 0. */
export function formatPoints(value: number | null | undefined, known = true): string {
    if (value === null || value === undefined || !Number.isFinite(value) || known === false) return '未知'
    return numberFormat.format(Math.round(value))
}

/** Signed gain such as "+125"; unknown stays "未知". */
export function formatGain(value: number | null | undefined, known = true): string {
    const text = formatPoints(value, known)
    return text !== '未知' && (value as number) > 0 ? `+${text}` : text
}

export function formatDuration(seconds: number | null | undefined): string {
    if (seconds === null || seconds === undefined || !Number.isFinite(seconds)) return '—'
    const total = Math.max(0, Math.round(seconds))
    const h = Math.floor(total / 3600)
    const m = Math.floor((total % 3600) / 60)
    const s = total % 60
    if (h > 0) return `${h}小时${m}分`
    if (m > 0) return `${m}分${s}秒`
    return `${s}秒`
}

export function formatRelative(iso: string | null | undefined, now = Date.now()): string {
    if (!iso) return '—'
    const t = Date.parse(iso)
    if (!Number.isFinite(t)) return '—'
    const diff = Math.round((now - t) / 1000)
    if (diff < 60) return '刚刚'
    if (diff < 3600) return `${Math.floor(diff / 60)} 分钟前`
    if (diff < 86400) return `${Math.floor(diff / 3600)} 小时前`
    if (diff < 172800) return '昨天'
    const d = new Date(t)
    return `${d.getMonth() + 1}月${d.getDate()}日`
}

export function formatClock(iso: string | null | undefined): string {
    if (!iso) return '—'
    const d = new Date(iso)
    if (Number.isNaN(d.getTime())) return '—'
    return d.toLocaleTimeString('zh-CN', { hour12: false })
}

export function formatDateTime(iso: string | null | undefined): string {
    if (!iso) return '—'
    const d = new Date(iso)
    if (Number.isNaN(d.getTime())) return '—'
    const pad = (n: number) => String(n).padStart(2, '0')
    return `${d.getMonth() + 1}月${d.getDate()}日 ${pad(d.getHours())}:${pad(d.getMinutes())}`
}

export function maskEmail(email: string): string {
    const at = email.indexOf('@')
    if (at < 1) return email
    return `${email.slice(0, Math.min(2, at))}•••${email.slice(at)}`
}

const EMAIL_IN_TEXT = /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g

/** Masks every email address inside free text such as a log message. */
export function maskEmailsInText(text: string): string {
    return text.replace(EMAIL_IN_TEXT, maskEmail)
}
