import type { HistoryRun, Points, Run, Status } from '../api/types'

/** The run the overview should describe: the live/just-finished one, else the latest saved one. */
export function displayedRun(
    status: Status | null,
    history: HistoryRun[]
): { source: 'live'; run: Run } | { source: 'history'; run: HistoryRun } | null {
    if (status?.run?.runId) return { source: 'live', run: status.run }
    if (history[0]) return { source: 'history', run: history[0] }
    return null
}

/** Latest known points balance per account email. */
export function latestBalances(points: Points | null, history: HistoryRun[]): Map<string, number> {
    const map = new Map<string, number>()
    for (const a of points?.accounts ?? []) if (a.balance !== null) map.set(a.email, a.balance)
    for (const run of history)
        for (const a of run.accounts ?? []) if (!map.has(a.email) && a.currentBalance !== null && a.currentBalance !== undefined) map.set(a.email, a.currentBalance)
    return map
}

export function totalBalance(emails: string[], balances: Map<string, number>): { total: number | null; known: number } {
    let total = 0
    let known = 0
    for (const e of emails) {
        const b = balances.get(e)
        if (b !== undefined) {
            total += b
            known++
        }
    }
    return { total: known ? total : null, known }
}
