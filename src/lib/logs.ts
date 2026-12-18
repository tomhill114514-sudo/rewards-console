export interface LogLike {
    id: number
    level: string
    user: string | null
    message: string
    title?: string | null
}

const SEVERITY: Record<string, number> = { debug: 0, info: 1, warn: 2, error: 3 }

export const severity = (level: string): number => SEVERITY[level] ?? 1

/** Merge newly received log rows into the list: unique by id, ascending, newest `cap` kept. */
export function mergeLogs<T extends { id: number }>(prev: T[], incoming: T[], cap = 2000): T[] {
    if (!incoming.length) return prev
    const byId = new Map<number, T>()
    for (const row of prev) byId.set(row.id, row)
    for (const row of incoming) byId.set(row.id, row)
    const merged = [...byId.values()].sort((a, b) => a.id - b.id)
    return merged.length > cap ? merged.slice(merged.length - cap) : merged
}

export interface LogFilter {
    level?: string
    account?: string | null
    query?: string
}

export function filterLogs<T extends LogLike>(logs: T[], { level = 'info', account, query }: LogFilter): T[] {
    const min = severity(level)
    const q = query?.trim().toLowerCase()
    return logs.filter(
        l =>
            severity(l.level) >= min &&
            (!account || l.user === account) &&
            (!q || `${l.title ?? ''} ${l.message}`.toLowerCase().includes(q))
    )
}
