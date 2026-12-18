import { Loader2 } from 'lucide-react'
import type { ButtonHTMLAttributes, ReactNode } from 'react'

export type Tone = 'gold' | 'green' | 'red' | 'orange' | 'steel' | 'muted'

export function Card({
    title,
    sub,
    actions,
    flush,
    className = '',
    children
}: {
    title?: ReactNode
    sub?: ReactNode
    actions?: ReactNode
    flush?: boolean
    className?: string
    children: ReactNode
}) {
    return (
        <section className={`card ${className}`}>
            {(title || actions) && (
                <header className="card-head">
                    {title && <h3>{title}</h3>}
                    {sub && <span className="sub">{sub}</span>}
                    {actions && <div className="actions">{actions}</div>}
                </header>
            )}
            <div className={`card-body ${flush ? 'flush' : ''}`}>{children}</div>
        </section>
    )
}

export function Badge({ tone = 'muted', dot, pulse, children }: { tone?: Tone; dot?: boolean; pulse?: boolean; children: ReactNode }) {
    return (
        <span className={`badge ${tone}`}>
            {dot && <span className={`dot ${pulse ? 'pulse' : ''}`} />}
            {children}
        </span>
    )
}

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
    variant?: 'primary' | 'danger' | 'ghost' | 'default'
    size?: 'sm' | 'md' | 'lg'
    icon?: ReactNode
    loading?: boolean
    iconOnly?: boolean
}

export function Button({ variant = 'default', size = 'md', icon, loading, iconOnly, className = '', children, disabled, ...rest }: ButtonProps) {
    const cls = ['btn', variant !== 'default' && variant, size !== 'md' && size, iconOnly && 'icon', className].filter(Boolean).join(' ')
    return (
        <button className={cls} disabled={disabled || loading} aria-label={iconOnly && typeof rest.title === 'string' ? rest.title : undefined} {...rest}>
            {loading ? <Loader2 className="spin" /> : icon}
            {children}
        </button>
    )
}

export function Toggle({ checked, onChange, disabled, label }: { checked: boolean; onChange(v: boolean): void; disabled?: boolean; label?: string }) {
    return <button type="button" role="switch" aria-checked={checked} aria-label={label} className="toggle" disabled={disabled} onClick={() => onChange(!checked)} />
}

export function Segmented<T extends string>({ value, options, onChange }: { value: T; options: { value: T; label: ReactNode }[]; onChange(v: T): void }) {
    return (
        <div className="seg" role="group">
            {options.map(o => (
                <button key={o.value} type="button" aria-pressed={o.value === value} onClick={() => onChange(o.value)}>
                    {o.label}
                </button>
            ))}
        </div>
    )
}

export function ProgressBar({ value, max, tone }: { value: number | null | undefined; max: number | null | undefined; tone?: 'green' | 'steel' }) {
    const pct = value != null && max ? Math.max(0, Math.min(100, (value / max) * 100)) : 0
    return (
        <div className={`bar ${tone ?? ''}`} role="progressbar" aria-valuenow={value ?? undefined} aria-valuemax={max ?? undefined}>
            <span style={{ width: `${pct}%` }} />
        </div>
    )
}

export function Empty({ icon, title, children }: { icon?: ReactNode; title: ReactNode; children?: ReactNode }) {
    return (
        <div className="empty">
            {icon}
            <strong>{title}</strong>
            {children && <div className="small">{children}</div>}
        </div>
    )
}

export function Banner({ tone = 'info', icon, children }: { tone?: 'info' | 'warn' | 'error'; icon: ReactNode; children: ReactNode }) {
    return (
        <div className={`banner ${tone}`}>
            {icon}
            <div>{children}</div>
        </div>
    )
}
