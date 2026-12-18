import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import type { ApiClient } from '../api/client'
import type {
    AccountRow,
    DiagnosticsResponse,
    HistoryRun,
    LogEntry,
    Plan,
    Points,
    RunOptions,
    Schedule,
    SessionsResponse,
    Status
} from '../api/types'
import { useFeedback } from '../components/feedback'
import { describeError } from '../lib/errors'
import { maskEmail, maskEmailsInText } from '../lib/format'
import { mergeLogs } from '../lib/logs'
import { createClient, loadConnection, saveConnection, type ConnectionSettings } from './connection'

import { ALL_KEYS, initialLoad, type DataKey } from './initialLoad'
type Phase = 'connecting' | 'ready' | 'offline'
type Theme = 'dark' | 'light'

interface ConsoleState {
    client: ApiClient
    settings: ConnectionSettings
    setSettings(s: ConnectionSettings): void
    phase: Phase
    connectError: string | null
    /** null while the live stream is opening, then whether it is connected. */
    streamOk: boolean | null
    reconnect(): void

    status: Status | null
    points: Points | null
    accounts: AccountRow[]
    history: HistoryRun[]
    plan: Plan | null
    planError: string | null
    sessions: SessionsResponse | null
    schedule: Schedule | null
    diagnostics: DiagnosticsResponse | null
    logs: LogEntry[]
    clearLogs(): void
    refresh(keys?: DataKey[]): Promise<void>

    act: {
        start(opts?: RunOptions): Promise<boolean>
        stop(force?: boolean): Promise<boolean>
        restart(opts?: RunOptions): Promise<boolean>
        regenerate(opts: RunOptions & { platform?: 'desktop' | 'mobile' | 'both'; fresh?: boolean }): Promise<boolean>
        deleteSession(email: string): Promise<boolean>
    }

    privacy: boolean
    togglePrivacy(): void
    theme: Theme
    toggleTheme(): void
    /** An email as it should be displayed (masked in privacy mode). */
    email(value: string | null | undefined): string
    /** Free text (log messages, errors) with emails masked in privacy mode. */
    text(value: string): string
}

const Ctx = createContext<ConsoleState | null>(null)

export function useConsole(): ConsoleState {
    const ctx = useContext(Ctx)
    if (!ctx) throw new Error('useConsole must be used inside ConsoleProvider')
    return ctx
}

const stored = <T,>(key: string, fallback: T): T => {
    try {
        const raw = localStorage.getItem(key)
        return raw === null ? fallback : (JSON.parse(raw) as T)
    } catch {
        return fallback
    }
}

export function ConsoleProvider({ children }: { children: ReactNode }) {
    const { toast } = useFeedback()
    const [settings, setSettingsState] = useState<ConnectionSettings>(loadConnection)
    const [attempt, setAttempt] = useState(0)
    const client = useMemo(() => createClient(settings), [settings])

    const [phase, setPhase] = useState<Phase>('connecting')
    const [connectError, setConnectError] = useState<string | null>(null)
    const [streamOk, setStreamOk] = useState<boolean | null>(null)

    const [status, setStatus] = useState<Status | null>(null)
    const [points, setPoints] = useState<Points | null>(null)
    const [accounts, setAccounts] = useState<AccountRow[]>([])
    const [history, setHistory] = useState<HistoryRun[]>([])
    const [plan, setPlan] = useState<Plan | null>(null)
    const [planError, setPlanError] = useState<string | null>(null)
    const [sessions, setSessions] = useState<SessionsResponse | null>(null)
    const [schedule, setSchedule] = useState<Schedule | null>(null)
    const [diagnostics, setDiagnostics] = useState<DiagnosticsResponse | null>(null)
    const [logs, setLogs] = useState<LogEntry[]>([])

    const [privacy, setPrivacy] = useState<boolean>(() => stored('rewards-console.privacy', false))
    const [theme, setTheme] = useState<Theme>(() => stored('rewards-console.theme', 'dark'))

    useEffect(() => {
        document.documentElement.dataset.theme = theme
        localStorage.setItem('rewards-console.theme', JSON.stringify(theme))
    }, [theme])
    useEffect(() => {
        document.documentElement.classList.toggle('privacy', privacy)
        localStorage.setItem('rewards-console.privacy', JSON.stringify(privacy))
    }, [privacy])

    const refresh = useCallback(
        async (keys: DataKey[] = ALL_KEYS) => {
            const loaders: Record<DataKey, () => Promise<void>> = {
                status: async () => setStatus(await client.get<Status>('/status')),
                points: async () => setPoints(await client.get<Points>('/points')),
                accounts: async () => setAccounts((await client.get<{ accounts: AccountRow[] }>('/accounts')).accounts),
                history: async () => setHistory((await client.get<{ runs: HistoryRun[] }>('/history?limit=50')).runs),
                plan: async () => {
                    try {
                        setPlan(await client.get<Plan>('/plan'))
                        setPlanError(null)
                    } catch (err) {
                        setPlanError(describeError(err))
                    }
                },
                sessions: async () => setSessions(await client.get<SessionsResponse>('/sessions')),
                schedule: async () => setSchedule(await client.get<Schedule>('/schedule')),
                diagnostics: async () => setDiagnostics(await client.get<DiagnosticsResponse>('/diagnostics'))
            }
            const results = await Promise.allSettled(keys.map(k => loaders[k]()))
            const failed = results.find(r => r.status === 'rejected') as PromiseRejectedResult | undefined
            if (failed) throw failed.reason
        },
        [client]
    )

    // Connect: check health, then load everything once.
    useEffect(() => {
        let cancelled = false
        setPhase('connecting')
        setConnectError(null)
        setLogs([])
        ;(async () => {
            try {
                const { partialError } = await initialLoad(client, refresh)
                if (cancelled) return
                setPhase('ready')
                if (partialError) toast('err', `部分数据读取失败：${describeError(partialError)}`)
            } catch (err) {
                if (!cancelled) {
                    setConnectError(describeError(err))
                    setPhase('offline')
                }
            }
        })()
        return () => {
            cancelled = true
        }
    }, [client, refresh, attempt, toast])

    // Live stream: status, logs and exits.
    const pointsTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
    const pendingLogs = useRef<LogEntry[]>([])
    const logTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
    useEffect(() => {
        if (phase !== 'ready') return
        const schedulePoints = () => {
            if (pointsTimer.current) return
            pointsTimer.current = setTimeout(() => {
                pointsTimer.current = null
                refresh(['points']).catch(() => {})
            }, 400)
        }
        const flushLogs = () => {
            logTimer.current = null
            const batch = pendingLogs.current
            pendingLogs.current = []
            setLogs(prev => mergeLogs(prev, batch))
        }
        const unsubscribe = client.subscribe({
            onConnection: setStreamOk,
            onHello: s => {
                setStatus(s)
                refresh(['points', 'accounts', 'history']).catch(() => {})
            },
            onStatus: ({ reason, ...s }) => {
                setStatus(s as Status)
                schedulePoints()
                if (reason === 'exit') refresh(['accounts', 'history', 'sessions']).catch(() => {})
            },
            onLog: entry => {
                pendingLogs.current.push(entry)
                if (!logTimer.current) logTimer.current = setTimeout(flushLogs, 120)
            },
            onExit: () => refresh(['status', 'points', 'accounts', 'history', 'sessions']).catch(() => {}),
            onReset: () => refresh(['status', 'points']).catch(() => {})
        })
        return () => {
            unsubscribe()
            setStreamOk(null)
            if (pointsTimer.current) clearTimeout(pointsTimer.current)
            if (logTimer.current) clearTimeout(logTimer.current)
            pointsTimer.current = logTimer.current = null
        }
    }, [client, phase, refresh])

    const perform = useCallback(
        async (fn: () => Promise<unknown>, ok: string) => {
            try {
                await fn()
                toast('ok', ok)
                refresh(['status', 'points']).catch(() => {})
                return true
            } catch (err) {
                toast('err', describeError(err))
                return false
            }
        },
        [refresh, toast]
    )

    const act = useMemo(
        () => ({
            start: (opts: RunOptions = {}) => perform(() => client.send('POST', '/start', opts), '已开始运行'),
            stop: (force = false) =>
                perform(() => client.send('POST', '/stop', { force, ...(status?.runId ? { runId: status.runId } : {}) }), force ? '正在强制停止…' : '正在停止…'),
            restart: (opts: RunOptions = {}) => perform(() => client.send('POST', '/restart', opts), '已重新开始运行'),
            regenerate: (opts: RunOptions & { platform?: 'desktop' | 'mobile' | 'both'; fresh?: boolean }) =>
                perform(() => client.send('POST', '/sessions/regenerate', opts), '已开始重新登录，请留意日志中的验证提示'),
            deleteSession: async (email: string) => {
                const ok = await perform(() => client.send('DELETE', `/sessions/${encodeURIComponent(email)}`), '已删除该账号保存的会话')
                if (ok) refresh(['sessions']).catch(() => {})
                return ok
            }
        }),
        [client, perform, refresh, status?.runId]
    )

    const value: ConsoleState = {
        client,
        settings,
        setSettings: s => {
            saveConnection(s)
            setSettingsState(s)
        },
        phase,
        connectError,
        streamOk,
        reconnect: () => setAttempt(n => n + 1),
        status,
        points,
        accounts,
        history,
        plan,
        planError,
        sessions,
        schedule,
        diagnostics,
        logs,
        clearLogs: () => setLogs([]),
        refresh,
        act,
        privacy,
        togglePrivacy: () => setPrivacy(p => !p),
        theme,
        toggleTheme: () => setTheme(t => (t === 'dark' ? 'light' : 'dark')),
        email: v => (!v ? '—' : privacy ? maskEmail(v) : v),
        text: v => (privacy ? maskEmailsInText(v) : v)
    }

    return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}
