import { AlertTriangle, ArrowRight, Clock, Coins, Hourglass, KeyRound, ListChecks, Sparkles } from 'lucide-react'
import { useEffect, useState } from 'react'
import type { HistoryRun, Run } from '../api/types'
import { CompletionBar, Ring, RunBars, useAnimatedNumber } from '../components/charts'
import { RunControls } from '../components/RunControls'
import { Badge, Card, Empty, type Tone } from '../components/ui'
import { displayedRun, latestBalances, totalBalance } from '../lib/derive'
import { formatClock, formatDuration, formatGain, formatPoints, formatRelative } from '../lib/format'
import { OUTCOME_LABEL, WORKER_LABEL, label } from '../lib/i18n'
import { useConsole } from '../state/ConsoleProvider'

export function useNow(ms = 1000): number {
    const [now, setNow] = useState(Date.now())
    useEffect(() => {
        const t = setInterval(() => setNow(Date.now()), ms)
        return () => clearInterval(t)
    }, [ms])
    return now
}

export const outcomeTone = (s: string | null | undefined): Tone =>
    s === 'completed' || s === 'complete' ? 'green' : s === 'partial' || s === 'interrupted' ? 'orange' : s === 'failed' ? 'red' : s === 'running' ? 'gold' : 'muted'

function Hero() {
    const { status, history, accounts, points, email } = useConsole()
    const now = useNow()
    const shown = displayedRun(status, history)
    const state = status?.state ?? 'idle'
    const active = state !== 'idle'
    const live = shown?.source === 'live' ? (shown.run as Run) : null
    const past = shown?.source === 'history' ? (shown.run as HistoryRun) : null
    const regen = (live ?? past)?.operation === 'session-regeneration'

    const collected = live ? live.collected : past ? past.collected : null
    const known = live ? live.pointsKnown : (past?.pointsKnown ?? false)
    const animated = useAnimatedNumber(collected !== null && known ? collected : null)

    const balances = latestBalances(points, history)
    const { total } = totalBalance(
        accounts.map(a => a.email),
        balances
    )
    const animatedTotal = useAnimatedNumber(total)

    const accountsTotal = live?.accountsTotal ?? accounts.length
    const finishedAccounts = live ? live.accounts.filter(a => a.status && a.status !== 'running').length : 0
    const processed = live ? finishedAccounts : (past?.accounts.length ?? 0)
    const noRun = !live && !past
    const startedAt = status?.startedAt ? Date.parse(status.startedAt) : null
    // A finished run stays in /status; its timing lives in the matching history entry.
    const record = past ?? history.find(h => h.runId === live?.runId)
    const delay = live?.pendingDelay
    const delayLeft = delay ? Math.max(0, delay.seconds - Math.floor((now - Date.parse(delay.sinceTs)) / 1000)) : 0

    let headline: string
    let detail: React.ReactNode
    if (active && regen && live?.sessionGeneration) {
        const steps = live.sessionGeneration.steps
        const done = steps.filter(s => s.status === 'completed' || s.status === 'failed').length
        const cur = steps.find(s => s.status === 'running')
        headline = '正在重新登录'
        detail = (
            <>
                已完成 {done}/{steps.length} 项{cur && <> · 正在登录 {email(cur.email)}（{cur.platform === 'desktop' ? '电脑端' : '手机端'}）</>}
            </>
        )
    } else if (active) {
        headline = state === 'stopping' ? '正在停止' : '正在运行'
        detail = delay ? (
            <span className="row">
                <Hourglass size={14} /> {delayLeft} 秒后开始下一个账号 {email(delay.nextEmail)}
            </span>
        ) : live?.live.currentAccount ? (
            <>正在处理 {email(live.live.currentAccount)}</>
        ) : (
            '正在启动脚本…'
        )
    } else if (status?.lastExit || past) {
        const exit = status?.lastExit
        const outcome = exit?.status ?? past?.status
        const at = exit?.at ?? past?.endedAt ?? past?.startedAt
        headline = '空闲'
        detail = (
            <>
                上次{regen ? '重新登录' : '运行'} {formatRelative(at)} · <Badge tone={outcomeTone(outcome)}>{label(OUTCOME_LABEL, outcome)}</Badge>
            </>
        )
    } else {
        headline = '空闲'
        detail = '还没有运行记录。点击“开始运行”开始第一次积分任务。'
    }

    return (
        <section className={`card hero ${active ? 'is-active' : ''}`}>
            <div className="hero-main">
                <div className="hero-state">
                    <h2>{headline}</h2>
                    <div className="muted">{detail}</div>
                </div>
                <RunControls />
            </div>
            <div className="hero-stats">
                <div className="hero-figure">
                    <div className="eyebrow">
                        <Sparkles size={14} /> {active ? '本次已获得' : '上次运行获得'}
                    </div>
                    <div className="figure num">
                        {regen || noRun ? <span className="faint">—</span> : animated === null ? <span className="faint unknown">未知</span> : formatGain(animated)}
                        {!regen && animated !== null && <span className="unit">分</span>}
                    </div>
                </div>
                <div className="hero-cell">
                    <Ring value={processed} max={accountsTotal || 1} size={52} stroke={5} />
                    <div>
                        <div className="eyebrow">账号进度</div>
                        <div className="num cell-value">
                            {processed}
                            <span className="faint">/{accountsTotal}</span>
                        </div>
                    </div>
                </div>
                <div className="hero-cell">
                    <Clock size={20} className="cell-icon" />
                    <div>
                        <div className="eyebrow">{active ? '已运行' : '上次用时'}</div>
                        <div className="num cell-value">
                            {active && startedAt
                                ? formatDuration((now - startedAt) / 1000)
                                : record?.endedAt
                                  ? formatDuration((Date.parse(record.endedAt) - Date.parse(record.startedAt)) / 1000)
                                  : '—'}
                        </div>
                    </div>
                </div>
                <div className="hero-cell">
                    <Coins size={20} className="cell-icon gold" />
                    <div>
                        <div className="eyebrow">全部账号余额</div>
                        <div className="num cell-value">{animatedTotal === null ? '未知' : formatPoints(animatedTotal)}</div>
                    </div>
                </div>
            </div>
            {live && live.operation === 'rewards' && live.accounts.length > 0 && (
                <div className="lane">
                    {live.accounts.map(a => (
                        <div key={a.email} className={`lane-item ${a.email === live.live.currentAccount ? 'current' : ''}`}>
                            <div className="row ellipsis">
                                <span className="ellipsis">{email(a.email)}</span>
                            </div>
                            <div className="row" style={{ justifyContent: 'space-between' }}>
                                <Badge tone={outcomeTone(a.status)} dot pulse={a.status === 'running'}>
                                    {label(OUTCOME_LABEL, a.status)}
                                </Badge>
                                <span className="num gain">{formatGain(a.live.gained)}</span>
                            </div>
                        </div>
                    ))}
                    {Array.from({ length: Math.max(0, (live.accountsTotal ?? 0) - live.accounts.length) }).map((_, i) => (
                        <div key={i} className="lane-item waiting">
                            <span className="faint">{active ? '等待中' : '未运行'}</span>
                        </div>
                    ))}
                </div>
            )}
        </section>
    )
}

function CompletionCard() {
    const { status, history, email, text } = useConsole()
    const shown = displayedRun(status, history)
    const run = shown?.run
    const counts = run?.completion?.activities
    const incomplete = (run?.accounts ?? []).flatMap(a => (a.completion?.incomplete ?? []).map(d => ({ ...d, email: a.email, reason: a.completion?.accountReason })))
    return (
        <Card title="任务完成情况" sub={shown?.source === 'live' ? '本次运行' : '上次运行'} actions={<a className="link small" href="#/accounts">账号详情 <ArrowRight size={13} /></a>}>
            {run?.operation === 'session-regeneration' ? (
                <Empty icon={<KeyRound />} title="上次任务是重新登录">没有积分任务数据。</Empty>
            ) : !counts ? (
                <Empty icon={<ListChecks />} title="暂无数据">运行一次后会显示每个任务的结果。</Empty>
            ) : (
                <div className="stack" style={{ gap: 16 }}>
                    <CompletionBar counts={counts} />
                    {incomplete.length > 0 ? (
                        <div className="issue-list">
                            {incomplete.slice(0, 5).map((d, i) => (
                                <div key={i} className="issue">
                                    <AlertTriangle size={15} />
                                    <div>
                                        <div>
                                            <strong>{d.title ?? d.label}</strong>
                                            {d.platform && <span className="chip">{d.platform === 'desktop' ? '电脑端' : '手机端'}</span>}
                                        </div>
                                        <div className="small muted">
                                            {email(d.email)} · {d.message ? text(d.message) : d.reason}
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </div>
                    ) : (
                        <p className="small muted">没有未完成的任务。</p>
                    )}
                </div>
            )}
        </Card>
    )
}

function RecentLogs() {
    const { logs, email, text } = useConsole()
    const recent = logs.filter(l => l.level !== 'debug').slice(-8).reverse()
    return (
        <Card title="最近日志" actions={<a className="link small" href="#/logs">全部日志 <ArrowRight size={13} /></a>} flush>
            {recent.length === 0 ? (
                <Empty title="暂无日志">开始运行后，脚本的输出会实时出现在这里。</Empty>
            ) : (
                <div className="mini-log">
                    {recent.map(l => (
                        <div key={l.id} className={`mini-log-row lvl-${l.level}`}>
                            <span className="num faint">{formatClock(l.ts ?? l.receivedAt ?? null)}</span>
                            <span className="ellipsis">
                                {l.user && l.user.includes('@') && <span className="faint">{email(l.user)} · </span>}
                                {text(l.message)}
                            </span>
                        </div>
                    ))}
                </div>
            )}
        </Card>
    )
}

function PlanCard() {
    const { plan, planError } = useConsole()
    if (!plan)
        return (
            <Card title="执行计划">
                <Empty title="无法读取执行计划">{planError}</Empty>
            </Card>
        )
    return (
        <Card title="执行计划" sub="下次运行将按此执行" actions={<a className="link small" href="#/settings">修改 <ArrowRight size={13} /></a>}>
            <dl className="kv">
                <dt>运行方式</dt>
                <dd>{plan.mode === 'api' ? 'API 模式（登录后用接口完成任务）' : '浏览器模式（模拟点击网页）'}</dd>
                <dt>已开启任务</dt>
                <dd>
                    <div className="chips">
                        {plan.enabledWorkers.map(w => (
                            <span key={w} className="chip">
                                {WORKER_LABEL[w]?.name ?? w}
                            </span>
                        ))}
                    </div>
                </dd>
                <dt>搜索词</dt>
                <dd>{plan.queryLocale === 'account' ? '按账号所在地区' : '英文 / 美国'}</dd>
            </dl>
            {plan.configWarnings.length > 0 && (
                <div className="banner warn" style={{ marginTop: 14 }}>
                    <AlertTriangle />
                    <div>{plan.configWarnings.join('；')}</div>
                </div>
            )}
        </Card>
    )
}

export function OverviewPage() {
    const { history } = useConsole()
    return (
        <>
            <Hero />
            <div className="grid cols-2">
                <CompletionCard />
                <Card title="每次运行获得的积分" sub="最近 20 次">
                    <RunBars runs={history} />
                </Card>
            </div>
            <div className="grid cols-2">
                <RecentLogs />
                <PlanCard />
            </div>
        </>
    )
}
