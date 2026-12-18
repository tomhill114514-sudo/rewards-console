import { ChevronRight, History as HistoryIcon, KeyRound } from 'lucide-react'
import { Fragment, useMemo, useState } from 'react'
import type { HistoryRun } from '../api/types'
import { CompletionBar, RunBars } from '../components/charts'
import { Badge, Card, Empty } from '../components/ui'
import { formatDateTime, formatDuration, formatGain, formatPoints } from '../lib/format'
import { OPERATION_LABEL, OUTCOME_LABEL, label } from '../lib/i18n'
import { useConsole } from '../state/ConsoleProvider'
import { outcomeTone } from './Overview'

function Stat({ label: name, value, sub }: { label: string; value: string; sub?: string }) {
    return (
        <div className="card stat">
            <div className="eyebrow">{name}</div>
            <div className="num stat-value">{value}</div>
            {sub && <div className="small faint">{sub}</div>}
        </div>
    )
}

const duration = (r: HistoryRun) => (r.endedAt ? (Date.parse(r.endedAt) - Date.parse(r.startedAt)) / 1000 : null)

export function HistoryPage() {
    const { history, email } = useConsole()
    const [open, setOpen] = useState<string | null>(null)
    const rewards = history.filter(r => r.operation === 'rewards')

    const stats = useMemo(() => {
        const known = rewards.filter(r => r.collected !== null && r.pointsKnown)
        const weekAgo = Date.now() - 7 * 86400_000
        const week = known.filter(r => Date.parse(r.startedAt) >= weekAgo)
        const ok = rewards.filter(r => r.status === 'completed').length
        return {
            avg: known.length ? Math.round(known.reduce((s, r) => s + (r.collected ?? 0), 0) / known.length) : null,
            week: week.length ? week.reduce((s, r) => s + (r.collected ?? 0), 0) : null,
            weekRuns: week.length,
            rate: rewards.length ? Math.round((ok / rewards.length) * 100) : null
        }
    }, [rewards])

    if (!history.length)
        return (
            <Card>
                <Empty icon={<HistoryIcon />} title="还没有运行记录">每次运行结束后会保存一条记录（保存在脚本的 config/run-history.json）。</Empty>
            </Card>
        )

    return (
        <>
            <div className="grid cols-4">
                <Stat label="最近 7 天获得" value={stats.week === null ? '—' : formatGain(stats.week)} sub={`${stats.weekRuns} 次运行`} />
                <Stat label="平均每次" value={stats.avg === null ? '—' : formatPoints(stats.avg)} sub="仅统计已确认的积分" />
                <Stat label="完全成功率" value={stats.rate === null ? '—' : `${stats.rate}%`} sub={`共 ${rewards.length} 次积分任务`} />
                <Stat label="最近一次" value={formatDateTime(history[0].startedAt)} sub={label(OUTCOME_LABEL, history[0].status)} />
            </div>
            <Card title="每次运行获得的积分" sub="柱子变浅表示部分完成，悬停查看详情">
                <RunBars runs={history} height={220} />
            </Card>
            <Card title="运行记录" flush>
                <table className="table">
                    <thead>
                        <tr>
                            <th style={{ width: 28 }} />
                            <th>开始时间</th>
                            <th>类型</th>
                            <th>结果</th>
                            <th>任务</th>
                            <th className="right">用时</th>
                            <th className="right">获得积分</th>
                        </tr>
                    </thead>
                    <tbody>
                        {history.map(r => {
                            const expanded = open === r.runId
                            const canExpand = r.accounts.length > 0 || (r.sessionGeneration?.steps.length ?? 0) > 0
                            return (
                                <Fragment key={r.runId}>
                                    <tr className={canExpand ? 'clickable' : ''} onClick={() => canExpand && setOpen(expanded ? null : r.runId)}>
                                        <td>{canExpand && <ChevronRight size={15} className={`chev ${expanded ? 'open' : ''}`} />}</td>
                                        <td className="num">{formatDateTime(r.startedAt)}</td>
                                        <td>
                                            {r.operation === 'session-regeneration' ? (
                                                <span className="row">
                                                    <KeyRound size={13} /> {label(OPERATION_LABEL, r.operation)}
                                                </span>
                                            ) : (
                                                `${label(OPERATION_LABEL, r.operation)} · ${r.accounts.length} 个账号`
                                            )}
                                        </td>
                                        <td>
                                            <Badge tone={outcomeTone(r.status)}>{label(OUTCOME_LABEL, r.status)}</Badge>
                                        </td>
                                        <td style={{ width: 180 }}>{r.completion?.activities && <CompletionBar counts={r.completion.activities} compact />}</td>
                                        <td className="right num muted">{formatDuration(duration(r))}</td>
                                        <td className="right num strong">{r.operation === 'rewards' ? formatGain(r.collected, r.pointsKnown) : '—'}</td>
                                    </tr>
                                    {expanded && (
                                        <tr className="sub-row">
                                            <td />
                                            <td colSpan={6}>
                                                <div className="sub-table">
                                                    {r.accounts.map(a => (
                                                        <div key={a.email} className="sub-line">
                                                            <span className="ellipsis">{email(a.email)}</span>
                                                            <Badge tone={outcomeTone(a.status)}>{label(OUTCOME_LABEL, a.status)}</Badge>
                                                            <span className="small faint ellipsis">{a.error ?? ''}</span>
                                                            <span className="num muted">{formatDuration(a.durationSeconds)}</span>
                                                            <span className="num muted">余额 {formatPoints(a.currentBalance)}</span>
                                                            <span className="num strong">{formatGain(a.collected, a.pointsKnown)}</span>
                                                        </div>
                                                    ))}
                                                    {r.sessionGeneration?.steps.map((s, i) => (
                                                        <div key={i} className="sub-line">
                                                            <span className="ellipsis">{email(s.email)}</span>
                                                            <span>{s.platform === 'desktop' ? '电脑端' : '手机端'}</span>
                                                            <Badge tone={outcomeTone(s.status)}>{label(OUTCOME_LABEL, s.status)}</Badge>
                                                            <span className="small faint ellipsis">{s.error ?? ''}</span>
                                                        </div>
                                                    ))}
                                                </div>
                                            </td>
                                        </tr>
                                    )}
                                </Fragment>
                            )
                        })}
                    </tbody>
                </table>
            </Card>
        </>
    )
}
