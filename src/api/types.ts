// Response shapes of the Microsoft-Rewards-Script Control API (v5, docs/control-api.md).
// Unknown values are null; fields may be added by newer versions.

export type ProcessState = 'idle' | 'starting' | 'running' | 'stopping'
export type Operation = 'rewards' | 'session-regeneration'
export type RunOutcome = 'running' | 'completed' | 'partial' | 'interrupted' | 'cancelled' | 'failed'
export type AccountOutcome = 'running' | 'completed' | 'partial' | 'skipped' | 'failed' | 'cancelled'
export type LogLevel = 'debug' | 'info' | 'warn' | 'error'
export type Platform = 'desktop' | 'mobile'

export interface LogEntry {
    id: number
    ts: string | null
    receivedAt?: string | null
    level: LogLevel | string
    color?: string | null
    user: string | null
    platform: 'MAIN' | 'DESKTOP' | 'MOBILE' | null | string
    title: string | null
    message: string
    source?: string
    parsed?: boolean
    raw?: string
    runId?: string
    consoleAllowed?: boolean
    data?: unknown
}

export interface CompletionCounts {
    completed: number
    incomplete: number
    unavailable: number
    notApplicable: number
}

export interface CompletionDetail {
    activity: string
    label: string
    platform: Platform | null
    status: 'confirmed' | 'unconfirmed' | 'skipped' | 'failed' | string
    category: 'completed' | 'incomplete' | 'unavailable' | 'not-applicable'
    reason: string
    message: string
    pointsGained?: number | null
    pointsKnown?: boolean
    balanceBefore?: number | null
    balanceAfter?: number | null
    title?: string
    offerId?: string
}

export interface AccountCompletion {
    counts: CompletionCounts
    completed?: CompletionDetail[]
    incomplete: CompletionDetail[]
    unavailable: CompletionDetail[]
    notApplicable: CompletionDetail[]
    accountReason: string | null
    omitted: Partial<CompletionCounts>
}

export interface RunCompletion {
    accounts: Record<'completed' | 'partial' | 'failed' | 'skipped' | 'cancelled' | 'running', number>
    activities: CompletionCounts
    detailsKnown: boolean
}

export interface Streak {
    partner?: string | null
    label: string | null
    completedToday: boolean | null
    completedDays: number | null
    currentDay?: number | null
    totalDays: number | null
    isEnabled?: boolean | null
    dailyPoints?: number | null
    resetAt?: string | null
    updatedAt?: string | null
}

export interface PunchCard {
    offerId: string
    title: string | null
    completedSteps: number | null
    totalSteps: number | null
    lockedSteps: number | null
    pointsGained: number | null
    pointsAvailable: number | null
    pointsKnown: boolean
    complete: boolean
}

export interface StreakProtection {
    enabled: boolean | null
    remainingDays: number | null
    streakCounter: number | null
    updatedAt?: string | null
}

export interface EdgeBrowsing {
    status: 'pending' | 'running' | 'complete' | 'partial' | 'skipped' | 'failed' | 'cancelled'
    targetMinutes: number | null
    reportsCompleted: number | null
    reportsTotal: number | null
    estimatedRemainingMinutes: number | null
    elapsedMinutes: number | null
    updatedAt?: string | null
}

export interface Earnable {
    mobile: number | null
    browser: number | null
    app: number | null
}

export interface SearchSummary {
    mobile: number | null
    desktop: number | null
    bonus: number | null
    apiReport?: number | null
    total: number | null
}

export interface Membership {
    level: number | null
    pointsProgress: number | null
    pointsRemaining: number | null
    lifetimeEarn: number | null
    accountUpdatedAt: string | null
    resetAt: string | null
    resetAtSource: 'service' | 'estimated' | null
}

export interface Features {
    streaks: Streak[]
    punchCards: PunchCard[]
    streakProtection: StreakProtection | null
    edgeBrowsing: EdgeBrowsing | null
}

export interface RunAccount extends Membership, Features {
    email: string
    geoLocale: string | null
    locale: string | null
    initialPoints: number | null
    finalPoints: number | null
    collectedPoints: number | null
    pointsKnown: boolean
    earnable: Earnable | null
    appQuotaState: 'pending' | 'available' | 'unavailable' | 'disabled' | null
    searchSummary: SearchSummary | null
    durationSeconds: number | null
    endedAt?: string | null
    status?: AccountOutcome
    success: boolean | null
    error: string | null
    live: { balance: number | null; gained: number; bySource: Record<string, number>; lastUpdateTs: string | null }
    completion: AccountCompletion | null
}

export interface SessionStep {
    email: string
    platform: Platform
    status: 'pending' | 'running' | 'completed' | 'failed' | 'cancelled'
    startedAt: string | null
    endedAt: string | null
    error: string | null
}

export interface RunTotals {
    accountsProcessed: number
    collected: number | null
    pointsKnown: boolean
    oldTotal: number
    newTotal: number
    runtimeMinutes: number
}

export interface Run {
    runId: string | null
    operation: Operation
    sessionGeneration: { fresh: boolean; platforms: Platform[]; steps: SessionStep[] } | null
    completion: RunCompletion
    version: string | null
    clusters: number | null
    accountsTotal: number | null
    accountsSeen: number
    collected: number | null
    pointsKnown: boolean
    totals: RunTotals | null
    finished: boolean
    executionComplete: boolean
    status: RunOutcome
    pendingDelay: { seconds: number; nextEmail: string | null; sinceTs: string } | null
    live: { currentAccount: string | null; currentBalance: number | null; gained: number | null; updatedAt: string | null }
    accounts: RunAccount[]
}

export interface ExitInfo {
    runId: string
    operation: Operation
    code: number | null
    signal: string | null
    at: string
    status: RunOutcome
    executionComplete: boolean | null
    error?: string
}

export interface Status {
    name: string
    version: string
    state: ProcessState
    shuttingDown: boolean
    runId: string | null
    pid: number | null
    startedAt: string | null
    operation: Operation | null
    command: string
    lastExit: ExitInfo | null
    logCount: number
    logBufferSize: number
    latestLogId: number
    run: Run
}

export interface PointsAccount extends Membership, Features {
    email: string
    collected: number | null
    pointsKnown: boolean
    balance: number | null
    initialPoints: number | null
    bySource: Record<string, number>
    earnable: Earnable | null
    searchSummary: SearchSummary | null
    appQuotaState: RunAccount['appQuotaState']
    status: AccountOutcome
    done: boolean
    success: boolean | null
    error: string | null
    completion: AccountCompletion | null
}

export interface Points {
    state: ProcessState
    operation: Operation
    runId: string | null
    running: boolean
    live: boolean
    startedAt: string | null
    currentAccount: string | null
    balance: number | null
    collected: number | null
    pointsKnown: boolean
    completion: RunCompletion
    updatedAt: string | null
    finished: boolean
    totals: RunTotals | null
    accountsTotal: number | null
    accountsSeen: number
    accounts: PointsAccount[]
    lastExit: ExitInfo | null
}

export interface AccountRow extends Membership, Features {
    index: number
    email: string
    geoLocale: string | null
    langCode: string | null
    hasRecoveryEmail: boolean
    hasTotp: boolean
    proxy: { url: string; port: number; hasCredentials: boolean } | null
    runs: number
    totalCollected: number | null
    pointsKnown: boolean
    verifiedCollected: number
    successStreak: number
    lastRunAt: string | null
    lastCollected: number | null
    lastSuccess: boolean | null
    lastError: string | null
    lastCompletion: AccountCompletion | null
    lastPointsBySource: Record<string, number> | null
}

export interface HistoryAccount extends Membership, Features {
    email: string
    status: AccountOutcome
    durationSeconds: number | null
    initialPoints: number | null
    currentBalance: number | null
    collected: number | null
    pointsKnown: boolean
    success: boolean | null
    error: string | null
    completion: AccountCompletion | null
    bySource: Record<string, number> | null
}

export interface HistoryRun {
    runId: string
    operation: Operation
    sessionGeneration: Run['sessionGeneration']
    startedAt: string
    endedAt: string | null
    exit: ExitInfo | null
    version: string | null
    status: RunOutcome
    executionComplete: boolean | null
    collected: number | null
    pointsKnown: boolean
    completion: RunCompletion | null
    accounts: HistoryAccount[]
}

export interface Plan {
    [key: string]: unknown
    version: number
    mode: 'browser' | 'api'
    enabledWorkers: string[]
    appApiWorkers: string[]
    unsupportedWorkers: string[]
    pointClaims: string
    edgeBrowsing: string
    globalTimeout: string
    desktopSession: string
    mobileSession: string
    searchQuota: string
    queryLocale: string
    queryEngines: string[]
    changesApply: string
    configWarnings: string[]
}

export type Config = Record<string, unknown>

export interface ConfigResponse {
    path: string
    redacted: boolean
    config: Config
    revision: string
}

export interface ConfigWriteResponse {
    ok: true
    warnings: string[]
    config: Config
    revision: string
    appliesOnNextRun: true
}

export interface Schedule {
    enabled: boolean
    cron: string | null
    skipIfRunning: boolean
    excludedAccountIndexes: number[]
    updatedAt: string | null
    timezone: string
    source: 'env' | 'override'
    supported: boolean
    backend: string | null
    writable: boolean
}

export interface SessionRow {
    email: string
    platform: Platform
    updatedAt: string | null
    hasStorageState: boolean
    hasFingerprint: boolean
    cookieCount: number | null
}

export interface SessionsResponse {
    databaseExists: boolean
    sessions: SessionRow[]
    count: number
    accounts: number
}

export interface DiagnosticEntry {
    name: string
    createdAt: string
    hasScreenshot: boolean
    hasHtml: boolean
    hasError: boolean
    error: string | null
}

export interface DiagnosticsResponse {
    dir: string
    count: number
    entries: DiagnosticEntry[]
}

export interface RunOptions {
    accountIndex?: number
    excludedAccountIndexes?: number[]
}
