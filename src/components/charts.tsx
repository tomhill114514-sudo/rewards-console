import { useEffect, useRef, useState } from 'react'
import type { CompletionCounts, HistoryRun } from '../api/types'
import { formatDateTime, formatGain, formatPoints } from '../lib/format'
import { OUTCOME_LABEL, SOURCE_LABEL, label } from '../lib/i18n'

/** Smoothly animates a number toward its latest value. */
export function useAnimatedNumber(target: number | null, ms = 700): number | null {
    const [shown, setShown] = useState(target)
    const from = useRef(target ?? 0)
    useEffect(() => {
        if (target === null) {
            setShown(null)
            return
        }
        const start = performance.now()
        const origin = from.current
        let frame = 0
        const step = (now: number) => {
            const t = Math.min(1, (now - start) / ms)
            const eased = 1 - Math.pow(1 - t, 4)
            const v = origin + (target - origin) * eased
            setShown(v)
            if (t < 1) frame = requestAnimationFrame(step)
            else from.current = target
        }
        frame = requestAnimationFrame(step)
        return () => cancelAnimationFrame(frame)
    }, [target, ms])
    return shown
}

export function Ring({ value, max, size = 64, stroke = 6 }: { value: number; max: number; size?: number; stroke?: number }) {
    const r = (size - stroke) / 2
    const c = 2 * Math.PI * r
    const pct = max > 0 ? Math.min(1, value / max) : 0
    return (
        <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="ring" aria-hidden="true">
            <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--surface-3)" strokeWidth={stroke} />
            <circle
                cx={size / 2}
                cy={size / 2}
                r={r}
                fill="none"
                stroke="var(--gold)"
                strokeWidth={stroke}
                strokeLinecap="round"
                strokeDasharray={c}
                strokeDashoffset={c * (1 - pct)}
                transform={`rotate(-90 ${size / 2} ${size / 2})`}
                style={{ transition: 'stroke-dashoffset .6s var(--ease)' }}
            />
        </svg>
    )
}

const SEGMENTS: { key: keyof CompletionCounts; name: string; color: string }[] = [
    { key: 'completed', name: '已完成', color: 'var(--green)' },
    { key: 'incomplete', name: '未完成', color: 'var(--orange)' },
    { key: 'unavailable', name: '不可用', color: 'var(--steel)' },
    { key: 'notApplicable', name: '不适用', color: 'var(--text-3)' }
]

/** Task outcome split as one segmented bar with a labelled legend (status is never color-only). */
export function CompletionBar({ counts, compact }: { counts: CompletionCounts | null | undefined; compact?: boolean }) {
    const total = counts ? SEGMENTS.reduce((s, seg) => s + counts[seg.key], 0) : 0
    return (
        <div className="completion">
            <div className="completion-bar" role="img" aria-label={SEGMENTS.map(s => `${s.name} ${counts?.[s.key] ?? 0}`).join('，')}>
                {total === 0 && <span className="completion-empty" />}
                {counts &&
                    SEGMENTS.filter(s => counts[s.key] > 0).map(s => (
                        <span key={s.key} title={`${s.name} ${counts[s.key]}`} style={{ flexGrow: counts[s.key], background: s.color }} />
                    ))}
            </div>
            {!compact && (
                <div className="legend">
                    {SEGMENTS.map(s => (
                        <span key={s.key} className="legend-item">
                            <i style={{ background: s.color }} />
                            {s.name}
                            <b className="num">{counts?.[s.key] ?? 0}</b>
                        </span>
                    ))}
                </div>
            )}
        </div>
    )
}

/** Verified points by source as single-hue horizontal bars. */
export function SourceBars({ bySource }: { bySource: Record<string, number> | null | undefined }) {
    const rows = Object.entries(bySource ?? {})
        .filter(([, v]) => v > 0)
        .sort((a, b) => b[1] - a[1])
    if (!rows.length) return <p className="small faint">暂无已确认来源的积分</p>
    const max = rows[0][1]
    return (
        <div className="source-bars">
            {rows.map(([k, v]) => (
                <div key={k} className="source-row">
                    <span className="source-name">{label(SOURCE_LABEL, k)}</span>
                    <span className="source-track">
                        <span style={{ width: `${(v / max) * 100}%` }} />
                    </span>
                    <span className="num source-val">{formatPoints(v)}</span>
                </div>
            ))}
        </div>
    )
}

/** Points collected per rewards run, oldest on the left. One series: the title names it, no legend. */
export function RunBars({ runs, height = 190 }: { runs: HistoryRun[]; height?: number }) {
    const data = runs.filter(r => r.operation === 'rewards').slice(0, 20).reverse()
    const [hover, setHover] = useState<number | null>(null)
    const wrap = useRef<HTMLDivElement>(null)
    const [width, setWidth] = useState(600)
    useEffect(() => {
        const el = wrap.current
        if (!el) return
        const ro = new ResizeObserver(([e]) => setWidth(Math.max(240, e.contentRect.width)))
        ro.observe(el)
        return () => ro.disconnect()
    }, [])

    if (!data.length) return <p className="small faint">还没有已完成的积分任务记录。</p>

    const pad = { top: 14, right: 8, bottom: 26, left: 40 }
    const innerW = width - pad.left - pad.right
    const innerH = height - pad.top - pad.bottom
    const max = Math.max(50, ...data.map(r => r.collected ?? 0))
    const niceMax = Math.ceil(max / 100) * 100
    const ticks = [0, niceMax / 2, niceMax]
    const slot = innerW / data.length
    const barW = Math.max(6, Math.min(28, slot - 6))
    const y = (v: number) => pad.top + innerH - (v / niceMax) * innerH
    const hovered = hover !== null ? data[hover] : null

    return (
        <div className="run-bars" ref={wrap} onMouseLeave={() => setHover(null)}>
            <svg width={width} height={height} role="img" aria-label="每次运行收获的积分">
                {ticks.map(t => (
                    <g key={t}>
                        <line x1={pad.left} x2={width - pad.right} y1={y(t)} y2={y(t)} stroke="var(--line)" />
                        <text x={pad.left - 8} y={y(t) + 4} textAnchor="end" className="axis">
                            {formatPoints(t)}
                        </text>
                    </g>
                ))}
                {data.map((r, i) => {
                    const cx = pad.left + slot * i + slot / 2
                    const known = r.collected !== null && r.pointsKnown !== false
                    const v = known ? (r.collected as number) : niceMax * 0.04
                    const top = y(v)
                    const h = pad.top + innerH - top
                    const rad = Math.min(4, h)
                    const x = cx - barW / 2
                    const d = `M${x},${top + h} V${top + rad} Q${x},${top} ${x + rad},${top} H${x + barW - rad} Q${x + barW},${top} ${x + barW},${top + rad} V${top + h} Z`
                    const fill = !known ? 'var(--surface-hover)' : r.status === 'completed' ? 'var(--gold)' : 'color-mix(in oklab, var(--gold) 55%, var(--surface-3))'
                    const date = new Date(r.startedAt)
                    const showLabel = data.length <= 12 || i % Math.ceil(data.length / 10) === 0 || i === data.length - 1
                    return (
                        <g key={r.runId} opacity={hover === null || hover === i ? 1 : 0.45} style={{ transition: 'opacity .15s' }}>
                            <path d={d} fill={fill} />
                            {r.status !== 'completed' && known && <circle cx={cx} cy={top - 7} r={2.5} fill="var(--orange)" />}
                            {showLabel && (
                                <text x={cx} y={height - 8} textAnchor="middle" className="axis">
                                    {date.getMonth() + 1}/{date.getDate()}
                                </text>
                            )}
                            <rect x={pad.left + slot * i} y={pad.top} width={slot} height={innerH} fill="transparent" onMouseEnter={() => setHover(i)} />
                        </g>
                    )
                })}
            </svg>
            {hovered && hover !== null && (
                <div
                    className="chart-tip"
                    style={{ left: Math.min(width - 170, Math.max(0, pad.left + slot * hover + slot / 2 - 80)), top: 0 }}
                >
                    <div className="small faint">{formatDateTime(hovered.startedAt)}</div>
                    <div className="num tip-value">{formatGain(hovered.collected, hovered.pointsKnown)}</div>
                    <div className="small muted">
                        {label(OUTCOME_LABEL, hovered.status)} · {hovered.accounts.length} 个账号
                    </div>
                </div>
            )}
        </div>
    )
}
