export type DataKey = 'status' | 'points' | 'accounts' | 'history' | 'plan' | 'sessions' | 'schedule' | 'diagnostics'

export const ALL_KEYS: DataKey[] = ['status', 'points', 'accounts', 'history', 'plan', 'sessions', 'schedule', 'diagnostics']
const OPTIONAL_KEYS = ALL_KEYS.filter(k => k !== 'status')

/**
 * First load after connecting. Only /health and /status decide whether the console can open;
 * a failing optional endpoint (history file, diagnostics folder, …) is reported, not fatal.
 */
export async function initialLoad(
    client: { get(path: string): Promise<unknown> },
    refresh: (keys: DataKey[]) => Promise<void>
): Promise<{ partialError: unknown | null }> {
    await client.get('/health')
    await refresh(['status'])
    try {
        await refresh(OPTIONAL_KEYS)
        return { partialError: null }
    } catch (err) {
        return { partialError: err }
    }
}
