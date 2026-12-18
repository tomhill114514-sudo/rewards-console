import { Eye, EyeOff, History, LayoutDashboard, Moon, ScrollText, Settings2, Sun, Users, Wifi, WifiOff } from 'lucide-react'
import type { ReactNode } from 'react'
import { STATE_LABEL, label } from '../lib/i18n'
import { MODE_LABEL } from '../state/connection'
import { useConsole } from '../state/ConsoleProvider'
import { Badge, Button } from './ui'

export type Route = 'overview' | 'accounts' | 'logs' | 'history' | 'settings'

export const ROUTES: { id: Route; title: string; icon: ReactNode }[] = [
    { id: 'overview', title: '总览', icon: <LayoutDashboard size={17} /> },
    { id: 'accounts', title: '账号', icon: <Users size={17} /> },
    { id: 'logs', title: '实时日志', icon: <ScrollText size={17} /> },
    { id: 'history', title: '运行历史', icon: <History size={17} /> },
    { id: 'settings', title: '设置', icon: <Settings2 size={17} /> }
]

export function BrandMark({ className = 'brand-mark' }: { className?: string }) {
    return (
        <svg className={className} viewBox="0 0 32 32" aria-hidden="true">
            <rect x="1" y="1" width="30" height="30" rx="9" fill="var(--surface-3)" stroke="var(--line-strong)" />
            <circle cx="16" cy="16" r="8.5" fill="none" stroke="var(--gold)" strokeWidth="2.2" />
            <path d="M16 10.6 17.4 14.6 21.4 16 17.4 17.4 16 21.4 14.6 17.4 10.6 16 14.6 14.6Z" fill="var(--gold)" />
        </svg>
    )
}

export function StatePill() {
    const { status, streamOk } = useConsole()
    const state = status?.state ?? 'idle'
    // Without the live stream the last known state may be stale; say so instead of guessing.
    if (streamOk === false)
        return (
            <Badge tone="orange" dot>
                连接中断
            </Badge>
        )
    const tone = state === 'running' || state === 'starting' ? 'green' : state === 'stopping' ? 'orange' : 'muted'
    const regen = status?.operation === 'session-regeneration' && state !== 'idle'
    return (
        <Badge tone={tone} dot pulse={state === 'running'}>
            {regen ? '重新登录中' : label(STATE_LABEL, state)}
        </Badge>
    )
}

export function Shell({ route, children, actions }: { route: Route; children: ReactNode; actions?: ReactNode }) {
    const { settings, streamOk, privacy, togglePrivacy, theme, toggleTheme, status, logs } = useConsole()
    const current = ROUTES.find(r => r.id === route)!
    const warnings = logs.filter(l => l.level === 'error').length

    return (
        <div className="shell">
            <aside className="sidebar">
                <div className="brand">
                    <BrandMark />
                    <div className="brand-text">
                        <div className="brand-name">Rewards 控制台</div>
                        <div className="brand-sub">Microsoft-Rewards-Script</div>
                    </div>
                </div>
                <nav className="stack" aria-label="主导航">
                    {ROUTES.map(r => (
                        <a key={r.id} href={`#/${r.id}`} className={`nav-item ${r.id === route ? 'active' : ''}`} aria-current={r.id === route ? 'page' : undefined}>
                            {r.icon}
                            <span>{r.title}</span>
                            {r.id === 'logs' && warnings > 0 && (
                                <span className="nav-badge">
                                    <Badge tone="red">{warnings}</Badge>
                                </span>
                            )}
                        </a>
                    ))}
                </nav>
                <div className="sidebar-foot">
                    <div className="row">
                        {streamOk === false ? <WifiOff size={14} color="var(--orange)" /> : <Wifi size={14} color={streamOk ? 'var(--green)' : 'var(--text-3)'} />}
                        <span>{streamOk === null ? '正在连接实时数据…' : streamOk ? '实时连接正常' : '实时连接重连中…'}</span>
                    </div>
                    <div className="row">
                        <span>{MODE_LABEL[settings.mode]}</span>
                        <span>·</span>
                        <span className="mono">v{status?.version ?? '?'}</span>
                    </div>
                </div>
            </aside>
            <div className="main">
                <header className="topbar">
                    <h1>{current.title}</h1>
                    <StatePill />
                    {settings.mode === 'demo' && <Badge tone="gold">演示数据</Badge>}
                    <div className="spacer" />
                    {actions}
                    <Button variant="ghost" iconOnly title={privacy ? '显示邮箱' : '隐私模式：隐藏邮箱'} aria-pressed={privacy} onClick={togglePrivacy} icon={privacy ? <EyeOff /> : <Eye />} />
                    <Button variant="ghost" iconOnly title={theme === 'dark' ? '切换到浅色' : '切换到深色'} onClick={toggleTheme} icon={theme === 'dark' ? <Sun /> : <Moon />} />
                </header>
                <main className="content" key={route}>
                    {children}
                </main>
            </div>
        </div>
    )
}
