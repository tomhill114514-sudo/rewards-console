// In-browser stand-in for the Control API. It simulates one rewards run with three
// made-up accounts so the console can be explored without the script running.
import { ApiError, type ApiClient, type StreamHandlers, type WriteMethod } from './client'
import { DEMO_CONFIG, DEMO_PLAN } from './demoData'
import type {
    AccountCompletion,
    AccountRow,
    CompletionDetail,
    Config,
    ExitInfo,
    HistoryAccount,
    HistoryRun,
    LogEntry,
    PointsAccount,
    ProcessState,
    Run,
    RunAccount,
    RunOptions,
    SessionRow,
    Status
} from './types'

interface DemoAccount {
    index: number
    email: string
    geo: string
    lang: string
    level: number
    balance: number
    lifetime: number
    /** Mobile searches this account manages before the run gives up (for a partial result). */
    mobileBatches: number
    hasTotp: boolean
}

const ACCOUNTS: DemoAccount[] = [
    { index: 1, email: 'xiaoyu.lin@example.com', geo: 'CN', lang: 'zh', level: 2, balance: 8432, lifetime: 41210, mobileBatches: 4, hasTotp: true },
    { index: 2, email: 'chen.mobile@example.com', geo: 'CN', lang: 'zh', level: 2, balance: 15210, lifetime: 66480, mobileBatches: 3, hasTotp: false },
    { index: 4, email: 'wei.zhang@example.com', geo: 'US', lang: 'en', level: 1, balance: 3977, lifetime: 9120, mobileBatches: 4, hasTotp: false }
]

const DAILY_SET = ['今日测验：你了解冬季极光吗？', '本周投票：最期待的假期', '图片之谜：这座桥在哪里？']

function seeded(seed: number) {
    let s = seed
    return () => {
        s = (s * 1664525 + 1013904223) % 4294967296
        return s / 4294967296
    }
}

const iso = (ms: number) => new Date(ms).toISOString()

function emptyCompletion(): AccountCompletion {
    return {
        counts: { completed: 0, incomplete: 0, unavailable: 0, notApplicable: 0 },
        completed: [],
        incomplete: [],
        unavailable: [],
        notApplicable: [],
        accountReason: null,
        omitted: {}
    }
}

function detail(activity: string, label: string, category: CompletionDetail['category'], extra: Partial<CompletionDetail> = {}): CompletionDetail {
    return {
        activity,
        label,
        platform: null,
        status: category === 'completed' ? 'confirmed' : category === 'incomplete' ? 'unconfirmed' : 'skipped',
        category,
        reason: category === 'completed' ? 'completed' : category === 'unavailable' ? 'offer-not-present' : 'quota-incomplete',
        message: '',
        pointsGained: null,
        pointsKnown: false,
        ...extra
    }
}

function addDetail(c: AccountCompletion, d: CompletionDetail) {
    const key = d.category === 'not-applicable' ? 'notApplicable' : d.category
    c.counts[key]++
    ;(c[key] ??= []).push(d)
}

function historyAccountFrom(a: RunAccount): HistoryAccount {
    return {
        email: a.email,
        level: a.level,
        pointsProgress: a.pointsProgress,
        pointsRemaining: a.pointsRemaining,
        lifetimeEarn: a.lifetimeEarn,
        accountUpdatedAt: a.accountUpdatedAt,
        resetAt: a.resetAt,
        resetAtSource: a.resetAtSource,
        streaks: a.streaks,
        punchCards: a.punchCards,
        streakProtection: a.streakProtection,
        edgeBrowsing: a.edgeBrowsing,
        status: a.status ?? 'failed',
        durationSeconds: a.durationSeconds,
        initialPoints: a.initialPoints,
        currentBalance: a.live.balance,
        collected: a.collectedPoints ?? a.live.gained,
        pointsKnown: a.pointsKnown,
        success: a.success,
        error: a.error,
        completion: a.completion,
        bySource: a.live.bySource
    }
}

function seedHistory(now: number): HistoryRun[] {
    const rand = seeded(20261218)
    const runs: HistoryRun[] = []
    for (let day = 1; day <= 12; day++) {
        const start = new Date(now - day * 86400_000)
        start.setHours(7, Math.floor(rand() * 20), 0, 0)
        const startedAt = start.getTime()
        if (day === 6) {
            runs.push({
                runId: `demo-regen-${day}`,
                operation: 'session-regeneration',
                sessionGeneration: { fresh: true, platforms: ['desktop', 'mobile'], steps: [] },
                startedAt: iso(startedAt - 3600_000),
                endedAt: iso(startedAt - 3600_000 + 95_000),
                exit: null,
                version: '5.0.0',
                status: 'completed',
                executionComplete: true,
                collected: null,
                pointsKnown: false,
                completion: null,
                accounts: []
            })
        }
        const partialDay = day === 3 || day === 9
        const accounts: HistoryAccount[] = ACCOUNTS.map((acc, i) => {
            const partial = partialDay && i === 1
            const collected = Math.round(170 + rand() * 140 - (partial ? 60 : 0))
            const completion = emptyCompletion()
            completion.counts = { completed: partial ? 9 : 11, incomplete: partial ? 1 : 0, unavailable: 1, notApplicable: 2 }
            if (partial) {
                addDetail(completion, detail('search', '手机端搜索', 'incomplete', { platform: 'mobile', message: '搜索额度未用完' }))
                completion.counts.incomplete = 1
            }
            const balance = acc.balance - day * 240 + collected
            return {
                email: acc.email,
                level: acc.level,
                pointsProgress: null,
                pointsRemaining: null,
                lifetimeEarn: acc.lifetime - day * 240,
                accountUpdatedAt: iso(startedAt),
                resetAt: null,
                resetAtSource: null,
                streaks: [],
                punchCards: [],
                streakProtection: null,
                edgeBrowsing: null,
                status: partial ? 'partial' : 'completed',
                durationSeconds: Math.round(420 + rand() * 300),
                initialPoints: balance - collected,
                currentBalance: balance,
                collected,
                pointsKnown: true,
                success: !partial,
                error: partial ? '手机端搜索未达到当日额度' : null,
                completion,
                bySource: { search: Math.min(150, collected - 40), dailySet: 30, read: 10 }
            }
        })
        const collected = accounts.reduce((sum, a) => sum + (a.collected ?? 0), 0)
        const endedAt = startedAt + accounts.reduce((s, a) => s + (a.durationSeconds ?? 0), 0) * 1000 + 240_000
        const status = partialDay ? 'partial' : 'completed'
        runs.push({
            runId: `demo-${day}`,
            operation: 'rewards',
            sessionGeneration: null,
            startedAt: iso(startedAt),
            endedAt: iso(endedAt),
            exit: { runId: `demo-${day}`, operation: 'rewards', code: 0, signal: null, at: iso(endedAt), status, executionComplete: true },
            version: '5.0.0',
            status,
            executionComplete: true,
            collected,
            pointsKnown: true,
            completion: {
                accounts: { completed: partialDay ? 2 : 3, partial: partialDay ? 1 : 0, failed: 0, skipped: 0, cancelled: 0, running: 0 },
                activities: { completed: partialDay ? 32 : 33, incomplete: partialDay ? 1 : 0, unavailable: 3, notApplicable: 6 },
                detailsKnown: true
            },
            accounts
        })
    }
    return runs
}

function emptyRun(runId: string | null): Run {
    return {
        runId,
        operation: 'rewards',
        sessionGeneration: null,
        completion: {
            accounts: { completed: 0, partial: 0, failed: 0, skipped: 0, cancelled: 0, running: 0 },
            activities: { completed: 0, incomplete: 0, unavailable: 0, notApplicable: 0 },
            detailsKnown: false
        },
        version: null,
        clusters: null,
        accountsTotal: null,
        accountsSeen: 0,
        collected: null,
        pointsKnown: false,
        totals: null,
        finished: false,
        executionComplete: false,
        status: 'running',
        pendingDelay: null,
        live: { currentAccount: null, currentBalance: null, gained: null, updatedAt: null },
        accounts: []
    }
}

function deepMerge(base: Config, patch: Config): Config {
    const out: Config = { ...base }
    for (const [k, v] of Object.entries(patch)) {
        const prev = out[k]
        out[k] =
            v && typeof v === 'object' && !Array.isArray(v) && prev && typeof prev === 'object' && !Array.isArray(prev)
                ? deepMerge(prev as Config, v as Config)
                : v
    }
    return out
}

export interface DemoOptions {
    /** Time multiplier; 2 runs the simulated run twice as fast as real time. */
    speed?: number
}

export function createDemoClient({ speed = 1 }: DemoOptions = {}): ApiClient {
    const now = Date.now()
    let state: ProcessState = 'idle'
    let run: Run = emptyRun(null)
    let runId: string | null = null
    let startedAt: string | null = null
    let lastExit: ExitInfo | null = null
    let history = seedHistory(now)
    let config: Config = structuredClone(DEMO_CONFIG)
    let revision = 1
    let logs: LogEntry[] = []
    let logSeq = 0
    let timers: ReturnType<typeof setTimeout>[] = []
    let sessions: SessionRow[] = ACCOUNTS.flatMap((a, i) =>
        (['desktop', 'mobile'] as const)
            .filter(p => !(i === 2 && p === 'mobile'))
            .map(platform => ({
                email: a.email,
                platform,
                updatedAt: iso(now - (i + 1) * 86400_000 * 2),
                hasStorageState: true,
                hasFingerprint: platform === 'desktop',
                cookieCount: 30 + i * 7
            }))
    )
    const subscribers = new Set<StreamHandlers>()

    const rev = () => `"demo-${revision}"`
    const later = (ms: number, fn: () => void) => timers.push(setTimeout(fn, ms / speed))
    const clearTimers = () => {
        timers.forEach(clearTimeout)
        timers = []
    }

    function getStatus(): Status {
        return {
            name: 'microsoft-rewards-script',
            version: '5.0.0',
            state,
            shuttingDown: false,
            runId: state === 'idle' ? null : runId,
            pid: state === 'idle' ? null : 4242,
            startedAt: state === 'idle' ? null : startedAt,
            operation: state === 'idle' ? (lastExit?.operation ?? null) : run.operation,
            command: 'node dist/index.js（演示）',
            lastExit,
            logCount: logs.length,
            logBufferSize: 2000,
            latestLogId: logSeq,
            run: summarize()
        }
    }

    function summarize(): Run {
        const accounts = run.accounts
        const completion = {
            accounts: { completed: 0, partial: 0, failed: 0, skipped: 0, cancelled: 0, running: 0 },
            activities: { completed: 0, incomplete: 0, unavailable: 0, notApplicable: 0 },
            detailsKnown: accounts.length > 0
        }
        for (const a of accounts) {
            completion.accounts[(a.status ?? 'running') as keyof typeof completion.accounts]++
            if (a.completion)
                for (const k of Object.keys(completion.activities) as (keyof typeof completion.activities)[])
                    completion.activities[k] += a.completion.counts[k]
        }
        const collected = accounts.length ? accounts.reduce((s, a) => s + a.live.gained, 0) : null
        const current = accounts.find(a => a.email === run.live.currentAccount)
        return {
            ...run,
            completion,
            accountsSeen: accounts.length,
            collected,
            pointsKnown: accounts.length > 0,
            live: { ...run.live, currentBalance: current?.live.balance ?? null, gained: collected },
            accounts: structuredClone(accounts)
        }
    }

    function emit<K extends keyof StreamHandlers>(kind: K, payload: Parameters<StreamHandlers[K]>[0]) {
        for (const s of subscribers) (s[kind] as (p: unknown) => void)(payload)
    }

    function log(level: LogEntry['level'], title: string, message: string, user: string | null = null, platform: LogEntry['platform'] = 'MAIN') {
        const entry: LogEntry = {
            id: ++logSeq,
            ts: new Date().toISOString(),
            receivedAt: new Date().toISOString(),
            level,
            color: null,
            user: user ?? 'main',
            platform,
            title,
            message,
            source: 'stdout',
            parsed: true
        }
        logs.push(entry)
        if (logs.length > 2000) logs.shift()
        emit('onLog', entry)
    }

    const pushStatus = (reason: string) => emit('onStatus', { reason, ...getStatus() })

    function credit(a: RunAccount, source: string, points: number) {
        a.live.gained += points
        a.live.bySource[source] = (a.live.bySource[source] ?? 0) + points
        a.live.balance = (a.initialPoints ?? 0) + a.live.gained
        a.live.lastUpdateTs = new Date().toISOString()
        run.live.updatedAt = a.live.lastUpdateTs
    }

    function finishRun(status: 'completed' | 'partial' | 'cancelled') {
        clearTimers()
        const endedAt = new Date().toISOString()
        for (const a of run.accounts) if (!a.status || a.status === 'running') a.status = 'cancelled'
        run.finished = true
        run.executionComplete = status !== 'cancelled'
        run.status = status
        run.pendingDelay = null
        const summary = summarize()
        run.totals =
            status === 'cancelled'
                ? null
                : {
                      accountsProcessed: run.accounts.length,
                      collected: summary.collected,
                      pointsKnown: true,
                      oldTotal: run.accounts.reduce((s, a) => s + (a.initialPoints ?? 0), 0),
                      newTotal: run.accounts.reduce((s, a) => s + (a.live.balance ?? 0), 0),
                      runtimeMinutes: Math.round((Date.now() - Date.parse(startedAt ?? endedAt)) / 600) / 100
                  }
        lastExit = { runId: runId!, operation: run.operation, code: status === 'cancelled' ? null : 0, signal: status === 'cancelled' ? 'SIGTERM' : null, at: endedAt, status, executionComplete: status !== 'cancelled' }
        history = [
            {
                runId: runId!,
                operation: run.operation,
                sessionGeneration: run.sessionGeneration,
                startedAt: startedAt!,
                endedAt,
                exit: lastExit,
                version: '5.0.0',
                status,
                executionComplete: status !== 'cancelled',
                collected: run.operation === 'rewards' ? summary.collected : null,
                pointsKnown: run.operation === 'rewards',
                completion: summary.completion,
                accounts: run.operation === 'rewards' ? run.accounts.map(historyAccountFrom) : []
            },
            ...history
        ].slice(0, 20)
        if (run.operation === 'rewards')
            log(status === 'cancelled' ? 'warn' : 'info', 'MAIN', status === 'cancelled' ? 'Run interrupted | 已按请求停止' : `Completed all accounts | accountsProcessed=${run.accounts.length} | pointsGained=${summary.collected}`)
        state = 'idle'
        pushStatus('exit')
        emit('onExit', lastExit)
    }

    function simulateAccount(acc: DemoAccount, position: number, total: number, done: () => void) {
        const user = acc.email
        const a: RunAccount = {
            email: acc.email,
            geoLocale: acc.geo,
            locale: acc.lang === 'zh' ? 'zh-CN' : 'en-US',
            level: null,
            pointsProgress: null,
            pointsRemaining: null,
            lifetimeEarn: null,
            accountUpdatedAt: null,
            resetAt: null,
            resetAtSource: null,
            initialPoints: null,
            finalPoints: null,
            collectedPoints: null,
            pointsKnown: true,
            earnable: null,
            appQuotaState: null,
            searchSummary: null,
            streaks: [],
            punchCards: [],
            streakProtection: null,
            edgeBrowsing: null,
            durationSeconds: null,
            status: 'running',
            success: null,
            error: null,
            live: { balance: null, gained: 0, bySource: {}, lastUpdateTs: null },
            completion: emptyCompletion()
        }
        run.accounts.push(a)
        run.live.currentAccount = acc.email
        run.pendingDelay = null
        const t0 = Date.now()
        log('info', 'MAIN', `Starting account: ${acc.email} | geoLocale: ${acc.geo}`, user)
        pushStatus('account-start')

        const steps: [number, () => void][] = []
        let t = 0
        const at = (dt: number, fn: () => void) => {
            t += dt
            steps.push([t, fn])
        }

        at(2000, () => log('info', 'LOGIN', '已从保存的会话恢复登录（电脑端）', user, 'DESKTOP'))
        at(2000, () => {
            const tomorrow = new Date()
            tomorrow.setHours(24, 0, 0, 0)
            Object.assign(a, {
                initialPoints: acc.balance,
                level: acc.level,
                lifetimeEarn: acc.lifetime,
                pointsProgress: acc.level === 2 ? 1480 : 380,
                pointsRemaining: acc.level === 2 ? 520 : 120,
                accountUpdatedAt: new Date().toISOString(),
                resetAt: tomorrow.toISOString(),
                resetAtSource: 'estimated',
                earnable: { mobile: 60, browser: 90, app: 30 },
                appQuotaState: 'available',
                streaks: [{ label: '每日连胜', completedToday: false, completedDays: 4 + position, totalDays: 7, dailyPoints: 10, updatedAt: new Date().toISOString() }],
                streakProtection: { enabled: true, remainingDays: 2, streakCounter: 18 + position * 9, updatedAt: new Date().toISOString() },
                punchCards: [
                    { offerId: `weekly_quest_${acc.index}`, title: '本周任务：探索冬季', completedSteps: 5, totalSteps: 8, lockedSteps: 2, pointsGained: null, pointsAvailable: 100, pointsKnown: false, complete: false },
                    { offerId: `holiday_${acc.index}`, title: '节日打卡', completedSteps: 2, totalSteps: 3, lockedSteps: 0, pointsGained: 20, pointsAvailable: 50, pointsKnown: true, complete: false }
                ]
            } satisfies Partial<RunAccount>)
            a.live.balance = acc.balance
            log('info', 'POINTS', `Earnable today | Mobile: 60 | Browser: 90 | App: 30 | ${acc.email} | locale: ${a.locale}`, user)
            pushStatus('account-info')
        })
        DAILY_SET.forEach((title, i) =>
            at(2000, () => {
                credit(a, 'dailySet', 10)
                addDetail(a.completion!, detail('daily-set', '每日任务集', 'completed', { title, pointsGained: 10, pointsKnown: true, balanceAfter: a.live.balance }))
                log('info', 'DAILY-SET', `每日任务 ${i + 1}/3 “${title}” 已完成 | pointsGained=10`, user, 'DESKTOP')
                pushStatus('activity')
            })
        )
        at(2500, () => {
            credit(a, 'promotions', 15)
            addDetail(a.completion!, detail('url-reward', '网页奖励', 'completed', { title: '浏览必应壁纸故事', pointsGained: 15, pointsKnown: true }))
            log('info', 'MORE-PROMOTIONS', '“浏览必应壁纸故事” 已完成 | pointsGained=15', user, 'DESKTOP')
            pushStatus('activity')
        })
        at(2500, () => {
            const card = a.punchCards[0]
            card.completedSteps = 6
            log('info', 'PUNCHCARD', `“${card.title}” 进度 6/8`, user, 'DESKTOP')
            pushStatus('punchcard')
        })
        for (let i = 1; i <= 6; i++)
            at(4000, () => {
                credit(a, 'search', 15)
                log('info', 'SEARCH-BING', `电脑端搜索 ${i * 5}/30 | batch pointsGained=15`, user, 'DESKTOP')
                pushStatus('points')
            })
        for (let i = 1; i <= 4; i++)
            at(4000, () => {
                if (i > acc.mobileBatches) {
                    log('warn', 'SEARCH-BING', `手机端搜索没有获得积分，已重试 ${i - acc.mobileBatches} 次`, user, 'MOBILE')
                    return
                }
                credit(a, 'search', 15)
                log('info', 'SEARCH-BING', `手机端搜索 ${i * 5}/20 | batch pointsGained=15`, user, 'MOBILE')
                pushStatus('points')
            })
        at(1500, () => {
            const partial = acc.mobileBatches < 4
            addDetail(a.completion!, detail('search', '电脑端搜索', 'completed', { platform: 'desktop', pointsGained: 90, pointsKnown: true }))
            addDetail(
                a.completion!,
                partial
                    ? detail('search', '手机端搜索', 'incomplete', { platform: 'mobile', message: '搜索额度未用完（还差 15 分）', pointsGained: 45, pointsKnown: true })
                    : detail('search', '手机端搜索', 'completed', { platform: 'mobile', pointsGained: 60, pointsKnown: true })
            )
            a.searchSummary = { mobile: acc.mobileBatches * 15, desktop: 90, bonus: 0, total: 90 + acc.mobileBatches * 15 }
            log('info', 'SEARCH-MANAGER', `Search summary | mobile=${a.searchSummary.mobile} | desktop=90 | bonus=0 | total=${a.searchSummary.total}`, user)
            pushStatus('search-summary')
        })
        at(3000, () => {
            credit(a, 'read', 30)
            addDetail(a.completion!, detail('read-to-earn', '阅读赚积分', 'completed', { pointsGained: 30, pointsKnown: true }))
            log('info', 'READ-TO-EARN', '已阅读 10 篇文章 | pointsGained=30', user, 'MOBILE')
            pushStatus('activity')
        })
        at(2000, () => {
            credit(a, 'checkIn', 5)
            addDetail(a.completion!, detail('daily-check-in', '每日签到', 'completed', { pointsGained: 5, pointsKnown: true }))
            addDetail(a.completion!, detail('visual-search', '视觉搜索', 'unavailable', { message: '当前账号数据中没有此活动' }))
            addDetail(a.completion!, detail('doBonusSearches', '额外搜索', 'not-applicable', { reason: 'disabled', message: '已在设置中关闭' }))
            a.streaks[0].completedToday = true
            a.streaks[0].completedDays = (a.streaks[0].completedDays ?? 0) + 1
            log('info', 'DAILY-CHECK-IN', 'Completed Daily Check-In | pointsGained=5', user, 'MOBILE')
            pushStatus('activity')
        })
        at(1500, () => {
            const partial = acc.mobileBatches < 4
            a.durationSeconds = Math.round((Date.now() - t0) / 1000) * speed
            a.collectedPoints = a.live.gained
            a.finalPoints = a.live.balance
            a.endedAt = new Date().toISOString()
            a.status = partial ? 'partial' : 'completed'
            a.success = !partial
            if (partial) {
                a.error = '手机端搜索未达到当日额度'
                a.completion!.accountReason = '手机端搜索未达到当日额度'
            }
            log(partial ? 'warn' : 'info', 'MAIN', `Completed account: ${acc.email} | pointsGained=${a.live.gained} | previousBalance=${acc.balance} | currentBalance=${a.live.balance}`, user)
            acc.balance = a.live.balance ?? acc.balance
            acc.lifetime += a.live.gained
            pushStatus('account-end')
            done()
        })

        for (const [ms, fn] of steps) later(ms, fn)
        void total
    }

    function startRewards(opts: RunOptions) {
        const selected = ACCOUNTS.filter(a =>
            opts.accountIndex ? a.index === opts.accountIndex : !(opts.excludedAccountIndexes ?? []).includes(a.index)
        )
        if (!selected.length) throw new ApiError(400, '至少需要保留一个账号。', 'BAD_REQUEST')
        runId = `demo-${Date.now().toString(36)}`
        startedAt = new Date().toISOString()
        run = emptyRun(runId)
        run.accountsTotal = selected.length
        run.version = '5.0.0'
        run.clusters = 1
        state = 'running'
        log('info', 'MAIN', `Starting Microsoft Rewards Script | v5.0.0 | Accounts: ${selected.length} | Clusters: 1`)
        pushStatus('start')
        const next = (i: number) => {
            if (i >= selected.length) {
                finishRun(run.accounts.some(a => a.status === 'partial') ? 'partial' : 'completed')
                return
            }
            if (i > 0) {
                const wait = 20
                run.pendingDelay = { seconds: wait, nextEmail: selected[i].email, sinceTs: new Date().toISOString() }
                run.live.currentAccount = null
                log('info', 'MAIN', `Waiting ${wait} seconds before starting the next account (${selected[i].email})`)
                pushStatus('account-delay')
                later(wait * 1000, () => simulateAccount(selected[i], i, selected.length, () => next(i + 1)))
            } else later(1200, () => simulateAccount(selected[i], i, selected.length, () => next(i + 1)))
        }
        next(0)
        return { started: true, runId, pid: 4242, startedAt, operation: 'rewards', selectedAccount: null, excludedAccounts: [] }
    }

    function startRegeneration(body: { accountIndex?: number; platform?: 'desktop' | 'mobile' | 'both' }) {
        const selected = ACCOUNTS.filter(a => !body.accountIndex || a.index === body.accountIndex)
        const platforms: ('desktop' | 'mobile')[] = body.platform && body.platform !== 'both' ? [body.platform] : ['desktop', 'mobile']
        runId = `demo-regen-${Date.now().toString(36)}`
        startedAt = new Date().toISOString()
        run = emptyRun(runId)
        run.operation = 'session-regeneration'
        run.sessionGeneration = {
            fresh: true,
            platforms,
            steps: selected.flatMap(a => platforms.map(platform => ({ email: a.email, platform, status: 'pending' as const, startedAt: null, endedAt: null, error: null })))
        }
        state = 'running'
        log('info', 'SESSION', `开始重新登录 ${selected.length} 个账号`)
        pushStatus('start')
        run.sessionGeneration.steps.forEach((step, i) => {
            later(i * 3000 + 500, () => {
                step.status = 'running'
                step.startedAt = new Date().toISOString()
                log('info', 'LOGIN', `正在登录（${step.platform === 'desktop' ? '电脑端' : '手机端'}）`, step.email, step.platform === 'desktop' ? 'DESKTOP' : 'MOBILE')
                pushStatus('session')
            })
            later(i * 3000 + 3000, () => {
                step.status = 'completed'
                step.endedAt = new Date().toISOString()
                sessions = sessions.filter(s => !(s.email === step.email && s.platform === step.platform))
                sessions.push({ email: step.email, platform: step.platform, updatedAt: step.endedAt, hasStorageState: true, hasFingerprint: true, cookieCount: 34 })
                log('info', 'LOGIN', '会话已保存', step.email, step.platform === 'desktop' ? 'DESKTOP' : 'MOBILE')
                pushStatus('session')
            })
        })
        later(run.sessionGeneration.steps.length * 3000 + 800, () => finishRun('completed'))
        return { regenerating: true, runId, platform: body.platform ?? 'both', fresh: true }
    }

    function stop() {
        if (state === 'idle') throw new ApiError(409, '当前没有正在运行的任务。', 'NOT_RUNNING')
        clearTimers()
        state = 'stopping'
        log('warn', 'CONTROLLER', '收到停止请求，正在结束当前任务…', 'API')
        pushStatus('stopping')
        later(1500, () => finishRun('cancelled'))
        return { stopping: true, force: false }
    }

    function accountRows(): AccountRow[] {
        const rewardRuns = history.filter(r => r.operation === 'rewards')
        return ACCOUNTS.map(acc => {
            const rows = rewardRuns.map(r => r.accounts.find(a => a.email === acc.email)).filter(Boolean) as HistoryAccount[]
            const live = run.accounts.find(a => a.email === acc.email)
            const last = rows[0]
            let streak = 0
            for (const r of rows) {
                if (!r.success) break
                streak++
            }
            const total = rows.reduce((s, r) => s + (r.collected ?? 0), 0)
            const source = live ?? last
            return {
                index: acc.index,
                email: acc.email,
                geoLocale: acc.geo,
                langCode: acc.lang,
                hasRecoveryEmail: acc.index === 1,
                hasTotp: acc.hasTotp,
                proxy: acc.index === 4 ? { url: 'http://127.0.0.1', port: 7890, hasCredentials: false } : null,
                level: source?.level ?? acc.level,
                pointsProgress: source?.pointsProgress ?? null,
                pointsRemaining: source?.pointsRemaining ?? null,
                lifetimeEarn: source?.lifetimeEarn ?? acc.lifetime,
                accountUpdatedAt: source?.accountUpdatedAt ?? null,
                resetAt: source?.resetAt ?? null,
                resetAtSource: source?.resetAtSource ?? null,
                runs: rows.length,
                totalCollected: total,
                pointsKnown: true,
                verifiedCollected: total,
                successStreak: streak,
                lastRunAt: rewardRuns[0]?.startedAt ?? null,
                lastCollected: last?.collected ?? null,
                lastSuccess: last?.success ?? null,
                lastError: last?.error ?? null,
                lastCompletion: last?.completion ?? null,
                lastPointsBySource: last?.bySource ?? null,
                streaks: live?.streaks.length ? live.streaks : [{ label: '每日连胜', completedToday: false, completedDays: 4, totalDays: 7 }],
                punchCards: live?.punchCards ?? [],
                streakProtection: live?.streakProtection ?? { enabled: true, remainingDays: 2, streakCounter: 18 + acc.index * 4 },
                edgeBrowsing: null,
                balance: live?.live.balance ?? acc.balance
            } as AccountRow & { balance: number }
        })
    }

    function points() {
        const s = summarize()
        const accounts: PointsAccount[] = s.accounts.map(a => ({
            email: a.email,
            level: a.level,
            pointsProgress: a.pointsProgress,
            pointsRemaining: a.pointsRemaining,
            lifetimeEarn: a.lifetimeEarn,
            accountUpdatedAt: a.accountUpdatedAt,
            resetAt: a.resetAt,
            resetAtSource: a.resetAtSource,
            collected: a.live.gained,
            pointsKnown: true,
            balance: a.live.balance,
            initialPoints: a.initialPoints,
            bySource: a.live.bySource,
            earnable: a.earnable,
            searchSummary: a.searchSummary,
            appQuotaState: a.appQuotaState,
            streaks: a.streaks,
            punchCards: a.punchCards,
            streakProtection: a.streakProtection,
            edgeBrowsing: a.edgeBrowsing,
            status: a.status ?? 'running',
            done: a.endedAt != null,
            success: a.success,
            error: a.error,
            completion: a.completion
        }))
        return {
            state,
            operation: s.operation,
            runId: state === 'idle' ? null : runId,
            running: state !== 'idle',
            live: state === 'running' || state === 'starting',
            startedAt: state === 'idle' ? null : startedAt,
            currentAccount: s.live.currentAccount,
            balance: s.live.currentBalance,
            collected: s.collected,
            pointsKnown: s.pointsKnown,
            completion: s.completion,
            updatedAt: s.live.updatedAt,
            finished: s.finished,
            totals: s.totals,
            accountsTotal: s.accountsTotal,
            accountsSeen: s.accountsSeen,
            accounts,
            lastExit
        }
    }

    function read(path: string): unknown {
        const url = new URL(path, 'http://demo')
        switch (url.pathname) {
            case '/':
            case '/health':
                return { ok: true, name: 'microsoft-rewards-script', version: '5.0.0', state, uptimeSec: Math.round((Date.now() - now) / 1000), authRequired: false }
            case '/status':
                return getStatus()
            case '/points':
                return points()
            case '/plan':
                return DEMO_PLAN
            case '/accounts': {
                const accounts = accountRows()
                return { accounts, count: accounts.length }
            }
            case '/history': {
                const limit = Number(url.searchParams.get('limit') ?? 20)
                return { runs: history.slice(0, limit), count: Math.min(limit, history.length), inMemoryOnly: false }
            }
            case '/logs': {
                const limit = Number(url.searchParams.get('limit') ?? 200)
                return { logs: logs.slice(-limit), latestLogId: logSeq, count: Math.min(limit, logs.length) }
            }
            case '/errors': {
                const errors = logs.filter(l => l.level === 'error' || l.level === 'warn')
                return { errors, accountErrors: [], count: errors.length }
            }
            case '/config':
                return { path: 'config.json（演示）', redacted: true, config: structuredClone(config), revision: rev() }
            case '/config/diff':
                return { addedKeys: [], upToDate: true }
            case '/schedule':
                return { enabled: false, cron: null, skipIfRunning: true, excludedAccountIndexes: [], updatedAt: null, timezone: 'Asia/Shanghai', source: 'env', supported: false, backend: null, writable: false }
            case '/sessions':
                return { databaseExists: true, sessions, count: sessions.length, accounts: new Set(sessions.map(s => s.email)).size }
            case '/diagnostics':
                return {
                    dir: 'diagnostics',
                    count: 1,
                    entries: [
                        {
                            name: '2026-12-15_07-12-44_wei.zhang',
                            createdAt: iso(now - 3 * 86400_000),
                            hasScreenshot: false,
                            hasHtml: true,
                            hasError: true,
                            error: 'TimeoutError: page.waitForSelector: Timeout 30000ms exceeded while waiting for the daily set card.'
                        }
                    ]
                }
        }
        throw new ApiError(404, `Not found: ${url.pathname}`)
    }

    function write(method: WriteMethod, path: string, body: unknown, headers: Record<string, string>): unknown {
        const b = (body ?? {}) as Record<string, unknown>
        if (method === 'POST' && (path === '/start' || path === '/restart')) {
            if (path === '/start' && state !== 'idle') throw new ApiError(409, '已有任务在运行。', 'ALREADY_RUNNING')
            if (path === '/restart' && state !== 'idle') {
                clearTimers()
                finishRun('cancelled')
            }
            return startRewards(b as RunOptions)
        }
        if (method === 'POST' && path === '/stop') return stop()
        if (method === 'POST' && path === '/sessions/regenerate') {
            if (state !== 'idle') throw new ApiError(409, '已有任务在运行。', 'ALREADY_RUNNING')
            return startRegeneration(b as { accountIndex?: number; platform?: 'desktop' | 'mobile' | 'both' })
        }
        if (method === 'DELETE' && path.startsWith('/sessions/')) {
            if (state !== 'idle') throw new ApiError(409, '运行期间不能删除会话。', 'RUN_ACTIVE')
            const email = decodeURIComponent(path.slice('/sessions/'.length))
            const removed = sessions.filter(s => s.email === email)
            if (!removed.length) throw new ApiError(404, '没有找到该账号的会话。', 'SESSION_NOT_FOUND')
            sessions = sessions.filter(s => s.email !== email)
            return { deleted: true, found: true, removed: removed.length, email, platforms: removed.map(s => s.platform) }
        }
        if ((method === 'PATCH' || method === 'PUT') && path === '/config') {
            const ifMatch = headers['If-Match'] ?? headers['if-match']
            if (ifMatch && ifMatch !== rev()) throw new ApiError(412, 'Config revision changed; reload before saving.')
            config = method === 'PATCH' ? deepMerge(config, b) : structuredClone(b)
            revision++
            log('info', 'CONTROLLER', `config.json updated via API (${method}); applies on the next run.`, 'API')
            return { ok: true, path: 'config.json', via: 'demo', appliesOnNextRun: true, warnings: [], config: structuredClone(config), revision: rev() }
        }
        if (path === '/schedule') throw new ApiError(403, 'Schedule writes are disabled. Set API_ALLOW_SCHEDULE_WRITE=true to enable.')
        throw new ApiError(404, `Not found: ${path}`)
    }

    const respond = <T>(fn: () => unknown) =>
        new Promise<T>((resolve, reject) => {
            try {
                resolve(structuredClone(fn()) as T)
            } catch (err) {
                reject(err)
            }
        })

    return {
        mode: 'demo',
        get: <T>(path: string) => respond<T>(() => read(path)),
        getWithEtag: async <T>(path: string) => ({ data: await respond<T>(() => read(path)), etag: path === '/config' ? rev() : null }),
        send: <T>(method: WriteMethod, path: string, body?: unknown, headers: Record<string, string> = {}) =>
            respond<T>(() => write(method, path, body, headers)),
        getBlob: async (path: string) => {
            throw new ApiError(404, `演示模式没有诊断文件：${path}`)
        },
        fileUrl: () => '#',
        subscribe(handlers) {
            subscribers.add(handlers)
            queueMicrotask(() => {
                if (!subscribers.has(handlers)) return
                handlers.onConnection(true)
                handlers.onHello(getStatus())
                for (const entry of logs.slice(-500)) handlers.onLog(entry)
            })
            return () => {
                subscribers.delete(handlers)
            }
        }
    }
}
