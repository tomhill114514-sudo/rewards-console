import { ArrowDownToLine, Eraser, Pause, Play, ScrollText, Search } from 'lucide-react'
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Button, Empty, Segmented } from '../components/ui'
import { formatClock } from '../lib/format'
import { filterLogs } from '../lib/logs'
import { useConsole } from '../state/ConsoleProvider'
import type { LogEntry } from '../api/types'

const LEVEL_TAG: Record<string, string> = { debug: '调试', info: '信息', warn: '警告', error: '错误' }
const PLATFORM_TAG: Record<string, string> = { DESKTOP: '电脑', MOBILE: '手机', MAIN: '' }

export function LogsPage() {
    const { logs, clearLogs, accounts, email, text } = useConsole()
    const [level, setLevel] = useState<'debug' | 'info' | 'warn' | 'error'>('info')
    const [account, setAccount] = useState('')
    const [query, setQuery] = useState('')
    const [paused, setPaused] = useState<LogEntry[] | null>(null)
    const [follow, setFollow] = useState(true)
    const box = useRef<HTMLDivElement>(null)

    const source = paused ?? logs
    const rows = useMemo(() => filterLogs(source, { level, account: account || null, query }), [source, level, account, query])
    const counts = useMemo(() => ({ warn: logs.filter(l => l.level === 'warn').length, error: logs.filter(l => l.level === 'error').length }), [logs])

    useLayoutEffect(() => {
        if (follow && box.current) box.current.scrollTop = box.current.scrollHeight
    }, [rows, follow])

    useEffect(() => {
        const el = box.current
        if (!el) return
        const onScroll = () => setFollow(el.scrollHeight - el.scrollTop - el.clientHeight < 40)
        el.addEventListener('scroll', onScroll, { passive: true })
        return () => el.removeEventListener('scroll', onScroll)
    }, [])

    return (
        <section className="card logs-card">
            <div className="log-toolbar">
                <Segmented<'debug' | 'info' | 'warn' | 'error'>
                    value={level}
                    onChange={setLevel}
                    options={[
                        { value: 'debug', label: '全部' },
                        { value: 'info', label: '信息' },
                        { value: 'warn', label: <>警告 {counts.warn + counts.error > 0 && <span className="num faint">{counts.warn + counts.error}</span>}</> },
                        { value: 'error', label: <>错误 {counts.error > 0 && <span className="num" style={{ color: 'var(--red)' }}>{counts.error}</span>}</> }
                    ]}
                />
                <select className="select" value={account} onChange={e => setAccount(e.target.value)} aria-label="按账号筛选">
                    <option value="">所有来源</option>
                    {accounts.map(a => (
                        <option key={a.index} value={a.email}>
                            {email(a.email)}
                        </option>
                    ))}
                </select>
                <label className="search">
                    <Search size={15} />
                    <input className="input" placeholder="搜索日志…" value={query} onChange={e => setQuery(e.target.value)} />
                </label>
                <div className="spacer" />
                <span className="small faint num">
                    {rows.length} / {source.length} 行
                </span>
                <Button size="sm" icon={paused ? <Play /> : <Pause />} onClick={() => setPaused(p => (p ? null : logs))}>
                    {paused ? '继续' : '暂停'}
                </Button>
                <Button size="sm" variant="ghost" icon={<Eraser />} onClick={clearLogs} title="只清空本页显示，不影响脚本">
                    清屏
                </Button>
            </div>
            <div className="log-box" ref={box} role="log" aria-live="off">
                {rows.length === 0 ? (
                    <Empty icon={<ScrollText />} title={source.length ? '没有符合筛选条件的日志' : '暂无日志'}>
                        {source.length ? '试试放宽级别或清空搜索。' : '脚本运行时，输出会实时出现在这里。'}
                    </Empty>
                ) : (
                    rows.map(l => (
                        <div key={l.id} className={`log-row lvl-${l.level}`}>
                            <span className="log-time">{formatClock(l.ts ?? l.receivedAt ?? null)}</span>
                            <span className="log-level">{LEVEL_TAG[l.level] ?? l.level}</span>
                            <span className="log-src">
                                {l.platform && PLATFORM_TAG[l.platform] ? <i>{PLATFORM_TAG[l.platform]}</i> : null}
                                {l.title}
                            </span>
                            <span className="log-msg">
                                {l.user && l.user.includes('@') && <span className="log-user">{email(l.user)}</span>}
                                {text(l.message)}
                            </span>
                        </div>
                    ))
                )}
            </div>
            {!follow && rows.length > 0 && (
                <button className="jump" onClick={() => box.current && (box.current.scrollTop = box.current.scrollHeight)}>
                    <ArrowDownToLine size={14} /> 跳到最新
                </button>
            )}
        </section>
    )
}
