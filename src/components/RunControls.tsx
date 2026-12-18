import { ChevronDown, KeyRound, Play, RotateCcw, Square, User, Users, Zap } from 'lucide-react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useConsole } from '../state/ConsoleProvider'
import { useFeedback } from './feedback'
import { Button } from './ui'

function Menu({ trigger, children }: { trigger: (toggle: () => void, open: boolean) => ReactNode; children: (close: () => void) => ReactNode }) {
    const [open, setOpen] = useState(false)
    const ref = useRef<HTMLDivElement>(null)
    useEffect(() => {
        if (!open) return
        const onDown = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false)
        const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
        window.addEventListener('mousedown', onDown)
        window.addEventListener('keydown', onKey)
        return () => {
            window.removeEventListener('mousedown', onDown)
            window.removeEventListener('keydown', onKey)
        }
    }, [open])
    return (
        <div ref={ref} style={{ position: 'relative' }}>
            {trigger(() => setOpen(o => !o), open)}
            {open && (
                <div className="popover" style={{ right: 0, top: 'calc(100% + 6px)' }} role="menu">
                    {children(() => setOpen(false))}
                </div>
            )}
        </div>
    )
}

export function RunControls() {
    const { status, accounts, act, email } = useConsole()
    const { confirm } = useFeedback()
    const [busy, setBusy] = useState<string | null>(null)
    const state = status?.state ?? 'idle'
    const disabled = !status || status.shuttingDown

    const doing = async (key: string, fn: () => Promise<unknown>) => {
        setBusy(key)
        try {
            await fn()
        } finally {
            setBusy(null)
        }
    }

    const regenerate = async (accountIndex?: number) => {
        const who = accountIndex ? email(accounts.find(a => a.index === accountIndex)?.email) : '所有账号'
        const ok = await confirm({
            title: `重新登录 ${who}？`,
            body: '会打开浏览器逐个重新登录并保存会话，不会做积分任务。需要验证时，请留意实时日志里的提示（例如 Authenticator 数字）。',
            confirmText: '开始重新登录'
        })
        if (ok) doing('regen', () => act.regenerate({ ...(accountIndex ? { accountIndex } : {}), platform: 'both', fresh: true }))
    }

    if (state === 'idle') {
        return (
            <div className="run-controls">
                <Button variant="primary" size="lg" icon={<Play />} loading={busy === 'start'} disabled={disabled} onClick={() => doing('start', () => act.start())}>
                    开始运行
                </Button>
                <Menu
                    trigger={(toggle, open) => (
                        <Button size="lg" iconOnly aria-label="更多运行选项" aria-expanded={open} disabled={disabled} onClick={toggle} icon={<ChevronDown />} />
                    )}
                >
                    {close => (
                        <>
                            <div className="menu-title">运行积分任务</div>
                            <button className="menu-item" role="menuitem" onClick={() => (close(), doing('start', () => act.start()))}>
                                <Users size={15} /> 全部账号
                            </button>
                            {accounts.map(a => (
                                <button key={a.index} className="menu-item" role="menuitem" onClick={() => (close(), doing('start', () => act.start({ accountIndex: a.index })))}>
                                    <User size={15} /> 只运行 <span className="mono faint">#{a.index}</span> {email(a.email)}
                                </button>
                            ))}
                            <div className="menu-sep" />
                            <button className="menu-item" role="menuitem" onClick={() => (close(), regenerate())}>
                                <KeyRound size={15} /> 重新登录所有账号
                            </button>
                        </>
                    )}
                </Menu>
            </div>
        )
    }

    const stop = async (force: boolean) => {
        const ok = await confirm({
            title: force ? '强制停止？' : '停止当前任务？',
            body: force ? '会立即结束脚本进程，正在进行的任务可能不会被记录。' : '脚本会在当前步骤结束后停止，已获得的积分会保留。',
            confirmText: force ? '强制停止' : '停止',
            danger: true
        })
        if (ok) doing('stop', () => act.stop(force))
    }

    return (
        <div className="run-controls">
            <Button variant="danger" size="lg" icon={<Square />} loading={busy === 'stop' || state === 'stopping'} disabled={disabled} onClick={() => stop(false)}>
                {state === 'stopping' ? '正在停止' : '停止'}
            </Button>
            <Menu trigger={(toggle, open) => <Button size="lg" iconOnly aria-label="更多操作" aria-expanded={open} disabled={disabled} onClick={toggle} icon={<ChevronDown />} />}>
                {close => (
                    <>
                        {status?.operation === 'rewards' && state === 'running' && (
                            <button
                                className="menu-item"
                                role="menuitem"
                                onClick={async () => {
                                    close()
                                    if (await confirm({ title: '重新开始运行？', body: '会停止当前运行，并立即重新开始所有账号。', confirmText: '重新开始' }))
                                        doing('restart', () => act.restart())
                                }}
                            >
                                <RotateCcw size={15} /> 重新开始
                            </button>
                        )}
                        <button className="menu-item danger-text" role="menuitem" onClick={() => (close(), stop(true))}>
                            <Zap size={15} /> 强制停止
                        </button>
                    </>
                )}
            </Menu>
        </div>
    )
}

export { Menu }
