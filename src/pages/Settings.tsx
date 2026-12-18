import { AlertTriangle, CalendarClock, Check, Copy, FileWarning, Image, Info, Loader2, Lock, RefreshCw, Save, Undo2 } from 'lucide-react'
import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import type { Config, ConfigResponse, ConfigWriteResponse } from '../api/types'
import { ApiError } from '../api/client'
import { useFeedback } from '../components/feedback'
import { Banner, Button, Card, Empty, Segmented, Toggle } from '../components/ui'
import { countChanges, diffPatch, getPath, isDuration, setPath } from '../lib/config'
import { describeError } from '../lib/errors'
import { formatDateTime } from '../lib/format'
import { WORKER_LABEL } from '../lib/i18n'
import { useConsole } from '../state/ConsoleProvider'
import { ConnectionForm } from './Connect'

interface FieldProps {
    draft: Config
    original: Config
    set(path: string, value: unknown): void
    disabled: boolean
}

function Row({ title, hint, changed, children }: { title: ReactNode; hint?: ReactNode; changed?: boolean; children: ReactNode }) {
    return (
        <div className={`setting ${changed ? 'changed' : ''}`}>
            <div className="setting-text">
                <div className="setting-title">{title}</div>
                {hint && <div className="small faint">{hint}</div>}
            </div>
            <div className="setting-control">{children}</div>
        </div>
    )
}

function ToggleRow({ path, title, hint, draft, original, set, disabled, danger }: FieldProps & { path: string; title: string; hint?: ReactNode; danger?: boolean }) {
    const value = getPath(draft, path) === true
    return (
        <Row title={title} hint={hint} changed={value !== (getPath(original, path) === true)}>
            {danger && value && <AlertTriangle size={15} color="var(--orange)" />}
            <Toggle checked={value} onChange={v => set(path, v)} disabled={disabled} label={title} />
        </Row>
    )
}

function RangeRow({ path, title, hint, draft, original, set, disabled }: FieldProps & { path: string; title: string; hint?: string }) {
    const min = String(getPath(draft, `${path}.min`) ?? '')
    const max = String(getPath(draft, `${path}.max`) ?? '')
    const changed = min !== getPath(original, `${path}.min`) || max !== getPath(original, `${path}.max`)
    return (
        <Row title={title} hint={hint} changed={changed}>
            <input className={`input mono dur ${isDuration(min) ? '' : 'invalid'}`} value={min} onChange={e => set(`${path}.min`, e.target.value)} disabled={disabled} aria-label={`${title}最短`} />
            <span className="faint">到</span>
            <input className={`input mono dur ${isDuration(max) ? '' : 'invalid'}`} value={max} onChange={e => set(`${path}.max`, e.target.value)} disabled={disabled} aria-label={`${title}最长`} />
        </Row>
    )
}

function NumberRow({ path, title, hint, min = 0, max = 999, draft, original, set, disabled }: FieldProps & { path: string; title: string; hint?: string; min?: number; max?: number }) {
    const value = getPath(draft, path) as number
    return (
        <Row title={title} hint={hint} changed={value !== getPath(original, path)}>
            <input
                className="input mono num-input"
                type="number"
                min={min}
                max={max}
                value={Number.isFinite(value) ? value : ''}
                onChange={e => set(path, e.target.value === '' ? min : Number(e.target.value))}
                disabled={disabled}
                aria-label={title}
            />
        </Row>
    )
}

const DURATION_PATHS = [
    'accountDelay.min',
    'accountDelay.max',
    'taskDelay.min',
    'taskDelay.max',
    'searchSettings.searchDelay.min',
    'searchSettings.searchDelay.max',
    'searchSettings.readDelay.min',
    'searchSettings.readDelay.max',
    'globalTimeout',
    'searchSettings.searchResultVisitTime'
]

function ConfigEditor() {
    const { client, refresh } = useConsole()
    const { toast, confirm } = useFeedback()
    const [original, setOriginal] = useState<Config | null>(null)
    const [draft, setDraft] = useState<Config | null>(null)
    const [revision, setRevision] = useState<string | null>(null)
    const [loadError, setLoadError] = useState<string | null>(null)
    const [saving, setSaving] = useState(false)
    const [writeBlocked, setWriteBlocked] = useState<string | null>(null)
    const [stale, setStale] = useState(false)
    const [warnings, setWarnings] = useState<string[]>([])

    const load = useCallback(async () => {
        setLoadError(null)
        try {
            const { data, etag } = await client.getWithEtag<ConfigResponse>('/config')
            setOriginal(data.config)
            setDraft(data.config)
            setRevision(etag ?? data.revision)
            setStale(false)
        } catch (err) {
            setLoadError(describeError(err))
        }
    }, [client])

    useEffect(() => {
        load()
    }, [load])

    const changes = useMemo(() => (original && draft ? countChanges(original, draft) : 0), [original, draft])
    const invalid = useMemo(() => (draft ? DURATION_PATHS.filter(p => typeof getPath(draft, p) === 'string' && !isDuration(getPath(draft, p) as string)) : []), [draft])

    if (loadError)
        return (
            <Card title="脚本配置">
                <Banner tone="error" icon={<FileWarning />}>
                    无法读取 config.json：{loadError}
                </Banner>
            </Card>
        )
    if (!original || !draft)
        return (
            <Card title="脚本配置">
                <div className="row muted">
                    <Loader2 className="spin" size={16} /> 正在读取配置…
                </div>
            </Card>
        )

    const set = (path: string, value: unknown) => setDraft(d => setPath(d!, path, value))
    const f: FieldProps = { draft, original, set, disabled: saving }

    const save = async () => {
        setSaving(true)
        try {
            const patch = diffPatch(original, draft)
            const res = await client.send<ConfigWriteResponse>('PATCH', '/config', patch, revision ? { 'If-Match': revision } : {})
            setOriginal(res.config)
            setDraft(res.config)
            setRevision(res.revision)
            setWarnings(res.warnings ?? [])
            setWriteBlocked(null)
            toast('ok', '已保存，下次运行生效')
            refresh(['plan']).catch(() => {})
        } catch (err) {
            if (err instanceof ApiError && err.status === 403) setWriteBlocked(describeError(err))
            else if (err instanceof ApiError && err.status === 412) setStale(true)
            toast('err', describeError(err))
        } finally {
            setSaving(false)
        }
    }

    const reload = async () => {
        if (changes && !(await confirm({ title: '放弃未保存的修改？', body: `有 ${changes} 处修改将被丢弃，并重新读取 config.json。`, confirmText: '放弃并重新读取', danger: true }))) return
        load()
    }

    const mode = getPath(draft, 'rewardsMode') as string
    const workers = Object.keys((getPath(draft, 'workers') as Config) ?? {})

    return (
        <>
            {writeBlocked && (
                <Banner tone="warn" icon={<Lock />}>
                    <strong>保存失败：</strong>
                    {writeBlocked}
                </Banner>
            )}
            {stale && (
                <Banner tone="warn" icon={<RefreshCw />}>
                    <strong>配置已在别处被修改。</strong> 你的修改还在页面上；重新读取会丢弃它们。{' '}
                    <button className="link-btn" onClick={reload}>
                        重新读取
                    </button>
                </Banner>
            )}
            {warnings.length > 0 && (
                <Banner tone="info" icon={<Info />}>
                    保存时脚本给出了提示：{warnings.join('；')}
                </Banner>
            )}

            <div className="grid cols-2 settings-grid">
                <Card title="运行方式">
                    <Row title="完成任务的方式" hint={mode === 'api' ? '登录后关闭浏览器，用接口完成任务，速度快' : '打开浏览器模拟点击网页，更接近真人操作'} changed={mode !== getPath(original, 'rewardsMode')}>
                        <Segmented
                            value={mode}
                            onChange={v => set('rewardsMode', v)}
                            options={[
                                { value: 'browser', label: '浏览器' },
                                { value: 'api', label: 'API' }
                            ]}
                        />
                    </Row>
                    <ToggleRow {...f} path="headless" title="隐藏浏览器窗口" hint="开启后浏览器在后台运行，不弹出窗口" />
                    <NumberRow {...f} path="clusters" title="同时运行的账号数" hint="大于 1 时多个账号并行，资源占用更高" min={1} max={10} />
                    <ToggleRow {...f} path="searchSettings.parallelSearching" title="电脑和手机搜索同时进行" />
                    <ToggleRow {...f} path="errorDiagnostics" title="出错时保存诊断截图" hint="保存在脚本的 diagnostics 文件夹" />
                </Card>

                <Card title="节奏" sub="格式如 30sec、1min、2h">
                    <RangeRow {...f} path="accountDelay" title="账号之间等待" />
                    <RangeRow {...f} path="taskDelay" title="任务之间等待" />
                    <RangeRow {...f} path="searchSettings.searchDelay" title="每次搜索间隔" />
                    <RangeRow {...f} path="searchSettings.readDelay" title="阅读文章间隔" />
                    {invalid.length > 0 && <p className="small" style={{ color: 'var(--red)', marginTop: 8 }}>有 {invalid.length} 个时间格式不正确，修正后才能保存。</p>}
                </Card>

                <Card title="任务开关" className="span-2">
                    <div className="worker-grid">
                        {workers.map(w => (
                            <ToggleRow key={w} {...f} path={`workers.${w}`} title={WORKER_LABEL[w]?.name ?? w} hint={WORKER_LABEL[w]?.hint} />
                        ))}
                        <ToggleRow {...f} path="activities.searchOnBing" title="在必应上探索" hint="搜索指定关键词的活动" />
                        <ToggleRow {...f} path="activities.urlReward" title="网页奖励" hint="打开指定网页即可获得的活动" />
                    </div>
                </Card>

                <Card title="搜索">
                    <ToggleRow {...f} path="searchSettings.useAccountLocale" title="按账号地区选择搜索词" hint="关闭则使用英文 / 美国的搜索词" />
                    <ToggleRow {...f} path="searchSettings.runOnZeroPoints" title="没有可得积分时也搜索" />
                    <ToggleRow {...f} path="searchSettings.clickRandomResults" title="随机点击搜索结果" />
                    <ToggleRow {...f} path="searchSettings.scrollRandomResults" title="随机滚动结果页" />
                    <NumberRow {...f} path="searchSettings.maxBonusSearches" title="额外搜索上限" min={0} max={500} />
                </Card>

                <Card title="其他">
                    <ToggleRow {...f} path="ensureStreakProtection" title="自动开启连胜保护" />
                    <ToggleRow {...f} path="autoClaimPunchcardRewards" title="自动领取打卡奖励" />
                    <ToggleRow {...f} path="skipNonPointTasks" title="跳过没有积分的任务" />
                    <ToggleRow {...f} path="continueOnBotWarning" title="收到机器人警告后继续" hint="不建议开启：微软已明确提示风险时仍会继续操作" danger />
                    <ToggleRow {...f} path="debugLogs" title="输出调试日志" />
                </Card>

                <Card title="实验功能" sub="默认关闭">
                    <ToggleRow {...f} path="experimental.edgeBrowsing" title="后台 Edge 浏览" />
                    <ToggleRow {...f} path="experimental.blockMedia" title="屏蔽图片和视频" hint="加快加载、节省流量" />
                    <ToggleRow {...f} path="experimental.browserSearchApiReport" title="浏览器任务后补发 API 搜索" />
                </Card>

                <Card title="通知" sub="只读">
                    {(['discord', 'telegram', 'ntfy'] as const).map(k => (
                        <Row key={k} title={k === 'discord' ? 'Discord' : k === 'telegram' ? 'Telegram' : 'ntfy'}>
                            <span className={getPath(draft, `webhook.${k}.enabled`) ? 'badge green' : 'badge'}>{getPath(draft, `webhook.${k}.enabled`) ? '已开启' : '未开启'}</span>
                        </Row>
                    ))}
                    <p className="small faint" style={{ marginTop: 10 }}>
                        通知地址和机器人 Token 属于敏感信息，请直接在 config.json 的 webhook 中填写。
                    </p>
                </Card>
            </div>

            {changes > 0 && (
                <div className="save-bar" role="region" aria-label="保存修改">
                    {stale ? (
                        <span className="row" style={{ color: 'var(--orange)' }}>
                            <AlertTriangle size={15} /> 配置已在别处被修改
                        </span>
                    ) : (
                        <span>
                            <b className="num">{changes}</b> 处修改 · 下次运行生效
                        </span>
                    )}
                    <div className="spacer" />
                    {stale && (
                        <Button variant="ghost" icon={<RefreshCw />} onClick={reload} disabled={saving}>
                            重新读取
                        </Button>
                    )}
                    <Button variant="ghost" icon={<Undo2 />} onClick={() => setDraft(original)} disabled={saving}>
                        撤销
                    </Button>
                    <Button variant="primary" icon={<Save />} loading={saving} disabled={invalid.length > 0 || stale} onClick={save}>
                        保存
                    </Button>
                </div>
            )}
        </>
    )
}

function ScheduleCard() {
    const { schedule, settings } = useConsole()
    const { toast } = useFeedback()
    const [time, setTime] = useState('07:00')
    const [how, setHow] = useState<'api' | 'direct'>('api')
    const [dir, setDir] = useState<string>('')
    const { client } = useConsole()

    useEffect(() => {
        client
            .get<ConfigResponse>('/config')
            .then(c => setDir(c.path.replace(/[\\/]config\.json$/i, '').replace(/[\\/]config$/i, '')))
            .catch(() => {})
    }, [client])

    if (schedule?.supported)
        return (
            <Card title="定时运行" sub={`时区 ${schedule.timezone}`}>
                <p className="muted">
                    当前计划：{schedule.enabled ? <code className="mono">{schedule.cron}</code> : '未开启'}（在 Docker 中由 cron 执行）
                </p>
            </Card>
        )

    const apiUrl = settings.mode === 'direct' ? settings.url.replace(/\/+$/, '') : 'http://127.0.0.1:3010'
    const auth = settings.token ? ` -Headers @{Authorization=''Bearer <你的 API_TOKEN>''}` : ''
    const action =
        how === 'api'
            ? `$a = New-ScheduledTaskAction -Execute 'powershell.exe' -Argument '-NoProfile -WindowStyle Hidden -Command "Invoke-RestMethod -Method Post -Uri ${apiUrl}/start -ContentType application/json -Body ''{}''${auth}"'`
            : `$a = New-ScheduledTaskAction -Execute 'npm.cmd' -Argument 'start' -WorkingDirectory '${dir || '<脚本所在文件夹>'}'`
    const command = `${action}\nRegister-ScheduledTask -TaskName 'Microsoft Rewards Script' -Action $a -Trigger (New-ScheduledTaskTrigger -Daily -At ${time})`

    return (
        <Card title="定时运行" sub="Windows">
            <div className="stack" style={{ gap: 12 }}>
                <p className="small muted">
                    脚本自带的定时只在 Docker 中可用。在 Windows 上可以用"任务计划程序"每天自动开始：把下面的命令粘贴到 PowerShell 运行一次即可。
                </p>
                <div className="row wrap">
                    <Segmented<'api' | 'direct'>
                        value={how}
                        onChange={setHow}
                        options={[
                            { value: 'api', label: '通过 API（计入历史）' },
                            { value: 'direct', label: '直接运行脚本' }
                        ]}
                    />
                    <label className="row small muted">
                        <CalendarClock size={15} /> 每天
                        <input className="input mono" type="time" value={time} onChange={e => setTime(e.target.value)} style={{ width: 132 }} />
                    </label>
                </div>
                {how === 'api' && <p className="small faint">需要在那个时间 Control API（npm run api）保持运行。</p>}
                <div className="code-block">
                    <pre className="mono">{command}</pre>
                    <Button
                        size="sm"
                        iconOnly
                        aria-label="复制命令"
                        icon={<Copy />}
                        onClick={() => navigator.clipboard.writeText(command).then(() => toast('ok', '已复制命令'), () => toast('err', '复制失败，请手动选择文本'))}
                    />
                </div>
            </div>
        </Card>
    )
}

function DiagnosticsCard() {
    const { diagnostics, client, settings, text } = useConsole()
    const { toast } = useFeedback()
    const open = async (name: string, file: string) => {
        try {
            const blob = await client.getBlob(`/diagnostics/${encodeURIComponent(name)}/${file}`)
            window.open(URL.createObjectURL(blob), '_blank', 'noopener')
        } catch (err) {
            toast('err', describeError(err))
        }
    }
    const entries = diagnostics?.entries ?? []
    return (
        <Card title="诊断记录" sub="出错时保存的截图与错误信息" flush>
            {entries.length === 0 ? (
                <Empty icon={<Check />} title="没有诊断记录">在"运行方式"中开启"出错时保存诊断截图"后，出错时会记录在这里。</Empty>
            ) : (
                <div className="diag-list">
                    {entries.map(d => (
                        <div key={d.name} className="diag">
                            <div className="row" style={{ justifyContent: 'space-between' }}>
                                <span className="mono small ellipsis">{d.name}</span>
                                <span className="small faint">{formatDateTime(d.createdAt)}</span>
                            </div>
                            {d.error && <div className="diag-error mono">{text(d.error)}</div>}
                            <div className="row">
                                {d.hasScreenshot && (
                                    <Button size="sm" icon={<Image />} onClick={() => open(d.name, 'screenshot.png')} disabled={settings.mode === 'demo'}>
                                        截图
                                    </Button>
                                )}
                                {d.hasHtml && (
                                    <Button size="sm" variant="ghost" onClick={() => open(d.name, 'dump.html')} disabled={settings.mode === 'demo'}>
                                        页面 HTML
                                    </Button>
                                )}
                            </div>
                        </div>
                    ))}
                </div>
            )}
        </Card>
    )
}

export function SettingsPage() {
    return (
        <>
            <ConfigEditor />
            <div className="grid cols-2">
                <ScheduleCard />
                <Card title="连接">
                    <ConnectionForm />
                </Card>
            </div>
            <DiagnosticsCard />
        </>
    )
}
