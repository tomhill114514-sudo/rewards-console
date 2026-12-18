import { Loader2, PlayCircle, Plug, RefreshCw, TerminalSquare } from 'lucide-react'
import { useState } from 'react'
import { BrandMark } from '../components/Shell'
import { Banner, Button, Segmented } from '../components/ui'
import type { ConnectionMode, ConnectionSettings } from '../state/connection'
import { useConsole } from '../state/ConsoleProvider'

export function ConnectionForm({ onSaved }: { onSaved?(): void }) {
    const { settings, setSettings } = useConsole()
    const [draft, setDraft] = useState<ConnectionSettings>(settings)
    const set = (patch: Partial<ConnectionSettings>) => setDraft(d => ({ ...d, ...patch }))

    return (
        <form
            className="connect-form"
            onSubmit={e => {
                e.preventDefault()
                setSettings({ ...draft })
                onSaved?.()
            }}
        >
            <label className="field">
                <span>连接方式</span>
                <Segmented<ConnectionMode>
                    value={draft.mode}
                    onChange={mode => set({ mode })}
                    options={[
                        { value: 'proxy', label: '本机（推荐）' },
                        { value: 'direct', label: '自定义地址' },
                        { value: 'demo', label: '演示模式' }
                    ]}
                />
            </label>
            {draft.mode === 'proxy' && <p className="small faint">通过本页面自带的代理连接 http://127.0.0.1:3010，无需改 CORS 设置。</p>}
            {draft.mode === 'direct' && (
                <label className="field">
                    <span>API 地址</span>
                    <input className="input mono" value={draft.url} onChange={e => set({ url: e.target.value })} placeholder="http://127.0.0.1:3010" />
                    <span className="small faint">直连时，API 的 .env 需要设置 API_TOKEN，或把 API_CORS_ORIGIN 设为本页地址。</span>
                </label>
            )}
            {draft.mode !== 'demo' && (
                <label className="field">
                    <span>API Token（可选）</span>
                    <input className="input mono" type="password" autoComplete="off" value={draft.token} onChange={e => set({ token: e.target.value })} placeholder="未设置 API_TOKEN 时留空" />
                    <span className="small faint">只保存在这台电脑的浏览器里。</span>
                </label>
            )}
            {draft.mode === 'demo' && <p className="small faint">使用 3 个虚构账号的模拟数据，可以体验开始、停止和改设置，不会连接脚本。</p>}
            <div className="row" style={{ justifyContent: 'flex-end' }}>
                <Button type="submit" variant="primary" icon={<Plug />}>
                    保存并连接
                </Button>
            </div>
        </form>
    )
}

export function ConnectPage() {
    const { phase, connectError, reconnect, settings, setSettings } = useConsole()
    const connecting = phase === 'connecting'

    return (
        <div className="connect">
            <div className="connect-card">
                <div className="row" style={{ gap: 12 }}>
                    <BrandMark className="brand-mark lg" />
                    <div>
                        <h2>Rewards 控制台</h2>
                        <p className="muted small">Microsoft-Rewards-Script 的图形界面</p>
                    </div>
                </div>

                {connecting ? (
                    <div className="row muted" style={{ padding: '18px 0' }}>
                        <Loader2 className="spin" size={18} /> 正在连接 Control API…
                    </div>
                ) : (
                    <>
                        <Banner tone="error" icon={<Plug />}>
                            <strong>连接失败</strong>
                            <div>{connectError}</div>
                        </Banner>
                        <div className="howto">
                            <div className="row small muted">
                                <TerminalSquare size={15} /> 在脚本目录中启动 API：
                            </div>
                            <code className="cmd">npm run api</code>
                        </div>
                        <div className="row" style={{ gap: 8 }}>
                            <Button variant="primary" icon={<RefreshCw />} onClick={reconnect}>
                                重试
                            </Button>
                            {settings.mode !== 'demo' && (
                                <Button icon={<PlayCircle />} onClick={() => setSettings({ ...settings, mode: 'demo' })}>
                                    先看看演示
                                </Button>
                            )}
                        </div>
                        <details className="connect-more">
                            <summary>连接设置</summary>
                            <ConnectionForm />
                        </details>
                    </>
                )}
            </div>
        </div>
    )
}
