import { ChevronDown, Flame, Globe2, KeyRound, Laptop, Play, ShieldCheck, Smartphone, Trash2, Users } from 'lucide-react'
import { useState } from 'react'
import type { AccountCompletion, AccountRow, CompletionDetail, PointsAccount, SessionRow } from '../api/types'
import { CompletionBar, SourceBars } from '../components/charts'
import { useFeedback } from '../components/feedback'
import { Badge, Button, Card, Empty, ProgressBar } from '../components/ui'
import { latestBalances } from '../lib/derive'
import { formatGain, formatPoints, formatRelative } from '../lib/format'
import { LEVEL_LABEL, OUTCOME_LABEL, REASON_LABEL, label } from '../lib/i18n'
import { useConsole } from '../state/ConsoleProvider'
import { outcomeTone } from './Overview'

function Avatar({ email }: { email: string }) {
    const hue = [...email].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 360, 7)
    return (
        <span className="avatar" style={{ background: `oklch(0.42 0.06 ${hue})` }} aria-hidden="true">
            {email[0]?.toUpperCase()}
        </span>
    )
}

function DetailList({ title, items, omitted, tone }: { title: string; items: CompletionDetail[] | undefined; omitted?: number; tone: string }) {
    const { text } = useConsole()
    if (!items?.length) return null
    return (
        <div className="detail-group">
            <div className={`detail-title ${tone}`}>
                {title} <span className="num">{items.length + (omitted ?? 0)}</span>
            </div>
            {items.map((d, i) => (
                <div key={i} className="detail-row">
                    <span className="ellipsis">
                        {d.title ?? d.label}
                        {d.platform && <span className="faint"> · {d.platform === 'desktop' ? '电脑端' : '手机端'}</span>}
                    </span>
                    <span className="faint small ellipsis">{d.category === 'completed' ? '' : d.message ? text(d.message) : label(REASON_LABEL, d.reason)}</span>
                    <span className="num small">{d.pointsKnown ? formatGain(d.pointsGained ?? 0) : ''}</span>
                </div>
            ))}
            {omitted ? <div className="small faint">另有 {omitted} 项未列出</div> : null}
        </div>
    )
}

function CompletionDetails({ completion }: { completion: AccountCompletion }) {
    return (
        <div className="details">
            {completion.accountReason && <div className="banner warn small">{completion.accountReason}</div>}
            <DetailList title="未完成" items={completion.incomplete} omitted={completion.omitted.incomplete} tone="orange" />
            <DetailList title="已完成" items={completion.completed} omitted={completion.omitted.completed} tone="green" />
            <DetailList title="不可用" items={completion.unavailable} omitted={completion.omitted.unavailable} tone="steel" />
            <DetailList title="不适用" items={completion.notApplicable} omitted={completion.omitted.notApplicable} tone="muted" />
        </div>
    )
}

function SessionBadge({ row, platform }: { row: SessionRow | undefined; platform: 'desktop' | 'mobile' }) {
    const Icon = platform === 'desktop' ? Laptop : Smartphone
    const name = platform === 'desktop' ? '电脑端' : '手机端'
    return (
        <span className={`session ${row ? 'ok' : 'missing'}`} title={row ? `${name}会话保存于 ${formatRelative(row.updatedAt)}` : `${name}没有保存的会话`}>
            <Icon size={14} />
            {name}
            <span className="faint">{row ? formatRelative(row.updatedAt) : '未登录'}</span>
        </span>
    )
}

function AccountCard({ account: row, live, balance, sessions }: { account: AccountRow; live: PointsAccount | undefined; balance: number | undefined; sessions: SessionRow[] }) {
    // During a run the live observations are newer than the saved account statistics.
    const account: AccountRow = live
        ? {
              ...row,
              level: live.level ?? row.level,
              pointsProgress: live.pointsProgress ?? row.pointsProgress,
              pointsRemaining: live.pointsRemaining ?? row.pointsRemaining,
              streaks: live.streaks.length ? live.streaks : row.streaks,
              punchCards: live.punchCards.length ? live.punchCards : row.punchCards,
              streakProtection: live.streakProtection ?? row.streakProtection
          }
        : row
    const neverRan = account.runs === 0 && !live
    const { email, act, status } = useConsole()
    const { confirm } = useFeedback()
    const [open, setOpen] = useState(false)
    const idle = status?.state === 'idle'
    const completion = live?.completion ?? account.lastCompletion
    const outcome = live ? live.status : account.lastSuccess === null ? null : account.lastSuccess ? 'completed' : 'partial'
    const levelTotal = (account.pointsProgress ?? 0) + (account.pointsRemaining ?? 0)
    const streak = account.streaks[0]
    const earnable = live?.earnable
    const search = live?.searchSummary

    const regenerate = async () => {
        if (await confirm({ title: `重新登录 ${email(account.email)}？`, body: '会打开浏览器重新登录电脑端和手机端，并保存新的会话。', confirmText: '开始' }))
            act.regenerate({ accountIndex: account.index, platform: 'both', fresh: true })
    }
    const removeSessions = async () => {
        if (await confirm({ title: '删除保存的会话？', body: `将删除 ${email(account.email)} 的电脑端和手机端会话。下次运行需要重新登录，此操作不能撤销。`, confirmText: '删除', danger: true }))
            act.deleteSession(account.email)
    }

    return (
        <article className={`card account ${live?.status === 'running' ? 'is-running' : ''}`}>
            <header className="account-head">
                <Avatar email={account.email} />
                <div className="account-id">
                    <div className="account-email ellipsis">{email(account.email)}</div>
                    <div className="row small faint">
                        <span className="mono">#{account.index}</span>
                        <span className="row" title="地区">
                            <Globe2 size={12} />
                            {account.geoLocale ?? 'auto'}
                        </span>
                        {account.hasTotp && <span title="已配置两步验证密钥">2FA</span>}
                        {account.proxy && <span title={`代理 ${account.proxy.url}:${account.proxy.port}`}>代理</span>}
                    </div>
                </div>
                {outcome && (
                    <Badge tone={outcomeTone(outcome)} dot pulse={outcome === 'running'}>
                        {live ? label(OUTCOME_LABEL, outcome) : `上次${label(OUTCOME_LABEL, outcome)}`}
                    </Badge>
                )}
            </header>

            <div className="account-figures">
                <div>
                    <div className="eyebrow">余额</div>
                    <div className="num big">{balance === undefined ? '—' : formatPoints(balance)}</div>
                </div>
                <div>
                    <div className="eyebrow">{live ? '本次' : '上次'}</div>
                    <div className="num mid gold-text">{live ? formatGain(live.collected, live.pointsKnown) : neverRan ? '—' : formatGain(account.lastCollected)}</div>
                </div>
                <div>
                    <div className="eyebrow">累计（{account.runs} 次）</div>
                    <div className="num mid">{formatPoints(account.totalCollected ?? account.verifiedCollected)}</div>
                </div>
            </div>

            <div className="account-meta">
                <div className="meta-line">
                    <span>{LEVEL_LABEL(account.level)}</span>
                    {levelTotal > 0 && (
                        <>
                            <ProgressBar value={account.pointsProgress} max={levelTotal} />
                            <span className="small faint num">差 {formatPoints(account.pointsRemaining)}</span>
                        </>
                    )}
                </div>
                {earnable && !search && (
                    <div className="small muted">
                        今日可得：电脑搜索 <b className="num">{formatPoints(earnable.browser)}</b> · 手机搜索 <b className="num">{formatPoints(earnable.mobile)}</b> · 应用{' '}
                        <b className="num">{formatPoints(earnable.app)}</b>
                    </div>
                )}
                {earnable && search && (
                    <div className="quota">
                        <div>
                            <span className="small faint">电脑搜索</span>
                            <ProgressBar value={search?.desktop ?? 0} max={earnable.browser ?? 0} tone="green" />
                        </div>
                        <div>
                            <span className="small faint">手机搜索</span>
                            <ProgressBar value={search?.mobile ?? 0} max={earnable.mobile ?? 0} tone="green" />
                        </div>
                    </div>
                )}
                <div className="row wrap small">
                    {streak && (
                        <span className="chip" title="连胜">
                            <Flame size={13} color={streak.completedToday ? 'var(--orange)' : undefined} />
                            {streak.label ?? '连胜'} {streak.completedDays ?? '?'}/{streak.totalDays ?? '?'}
                            {streak.completedToday && ' · 今日已完成'}
                        </span>
                    )}
                    {account.streakProtection && (
                        <span className="chip" title="连胜保护">
                            <ShieldCheck size={13} />
                            {account.streakProtection.enabled ? `保护剩 ${account.streakProtection.remainingDays ?? '?'} 天` : '连胜保护未开启'}
                        </span>
                    )}
                    {account.successStreak > 1 && <span className="chip">连续成功 {account.successStreak} 次</span>}
                </div>
                {account.punchCards.length > 0 && (
                    <div className="punch">
                        {account.punchCards.map(p => (
                            <div key={p.offerId} className="punch-row">
                                <span className="ellipsis">{p.title ?? p.offerId}</span>
                                <span className="steps" aria-label={`${p.completedSteps ?? '?'}/${p.totalSteps ?? '?'}`}>
                                    {Array.from({ length: p.totalSteps ?? 0 }).map((_, i) => (
                                        <i key={i} className={i < (p.completedSteps ?? 0) ? 'done' : i >= (p.totalSteps ?? 0) - (p.lockedSteps ?? 0) ? 'locked' : ''} />
                                    ))}
                                </span>
                                <span className="num small faint">{p.complete ? '已完成' : `${p.completedSteps ?? '?'}/${p.totalSteps ?? '?'}`}</span>
                            </div>
                        ))}
                    </div>
                )}
                <div className="row wrap">
                    <SessionBadge row={sessions.find(s => s.platform === 'desktop')} platform="desktop" />
                    <SessionBadge row={sessions.find(s => s.platform === 'mobile')} platform="mobile" />
                </div>
            </div>

            {completion && (
                <div className="account-completion">
                    <button className="disclosure" onClick={() => setOpen(o => !o)} aria-expanded={open}>
                        <CompletionBar counts={completion.counts} compact />
                        <span className="small muted">
                            {completion.counts.completed} 完成
                            {completion.counts.incomplete > 0 && <b className="orange-text"> · {completion.counts.incomplete} 未完成</b>}
                        </span>
                        <ChevronDown size={15} className={open ? 'flip' : ''} />
                    </button>
                    {open && (
                        <>
                            <CompletionDetails completion={completion} />
                            {(live?.bySource || account.lastPointsBySource) && (
                                <div className="detail-group">
                                    <div className="detail-title">积分来源</div>
                                    <SourceBars bySource={live?.bySource ?? account.lastPointsBySource} />
                                </div>
                            )}
                        </>
                    )}
                </div>
            )}

            <footer className="account-actions">
                <Button size="sm" icon={<Play />} disabled={!idle} onClick={() => act.start({ accountIndex: account.index })}>
                    只运行此账号
                </Button>
                <Button size="sm" variant="ghost" icon={<KeyRound />} disabled={!idle} onClick={regenerate}>
                    重新登录
                </Button>
                <Button size="sm" variant="ghost" iconOnly title="删除保存的会话" aria-label="删除保存的会话" disabled={!idle || sessions.length === 0} onClick={removeSessions} icon={<Trash2 />} />
            </footer>
        </article>
    )
}

export function AccountsPage() {
    const { accounts, points, history, sessions } = useConsole()
    const balances = latestBalances(points, history)
    if (!accounts.length)
        return (
            <Card>
                <Empty icon={<Users />} title="没有配置账号">
                    在脚本目录的 .env 中添加 ACCOUNT_1_EMAIL 等账号设置，然后重启 API。
                </Empty>
            </Card>
        )
    return (
        <div className="account-grid">
            {accounts.map(a => (
                <AccountCard
                    key={a.index}
                    account={a}
                    live={points?.accounts.find(p => p.email === a.email)}
                    balance={balances.get(a.email)}
                    sessions={sessions?.sessions.filter(s => s.email === a.email) ?? []}
                />
            ))}
        </div>
    )
}
