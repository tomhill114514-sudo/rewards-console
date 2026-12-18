import { AlertCircle, CheckCircle2 } from 'lucide-react'
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { Button } from './ui'

interface ConfirmRequest {
    title: string
    body?: ReactNode
    confirmText?: string
    danger?: boolean
}

interface Toast {
    id: number
    kind: 'ok' | 'err'
    text: string
}

interface FeedbackApi {
    confirm(req: ConfirmRequest): Promise<boolean>
    toast(kind: Toast['kind'], text: string): void
}

const FeedbackContext = createContext<FeedbackApi | null>(null)

export function useFeedback(): FeedbackApi {
    const ctx = useContext(FeedbackContext)
    if (!ctx) throw new Error('useFeedback must be used inside FeedbackProvider')
    return ctx
}

export function FeedbackProvider({ children }: { children: ReactNode }) {
    const [dialog, setDialog] = useState<(ConfirmRequest & { resolve(v: boolean): void }) | null>(null)
    const [toasts, setToasts] = useState<Toast[]>([])
    const seq = useRef(0)

    const confirm = useCallback((req: ConfirmRequest) => new Promise<boolean>(resolve => setDialog({ ...req, resolve })), [])
    const toast = useCallback((kind: Toast['kind'], text: string) => {
        const id = ++seq.current
        setToasts(list => [...list.slice(-3), { id, kind, text }])
        setTimeout(() => setToasts(list => list.filter(t => t.id !== id)), kind === 'err' ? 7000 : 3500)
    }, [])

    const close = (value: boolean) => {
        dialog?.resolve(value)
        setDialog(null)
    }

    useEffect(() => {
        if (!dialog) return
        const onKey = (e: KeyboardEvent) => e.key === 'Escape' && close(false)
        window.addEventListener('keydown', onKey)
        return () => window.removeEventListener('keydown', onKey)
    })

    return (
        <FeedbackContext.Provider value={{ confirm, toast }}>
            {children}
            {dialog && (
                <div className="overlay" onMouseDown={e => e.target === e.currentTarget && close(false)}>
                    <div className="dialog" role="alertdialog" aria-modal="true" aria-label={dialog.title}>
                        <h3>{dialog.title}</h3>
                        {dialog.body && <p>{dialog.body}</p>}
                        <div className="foot">
                            <Button variant="ghost" onClick={() => close(false)}>
                                取消
                            </Button>
                            <Button variant={dialog.danger ? 'danger' : 'primary'} autoFocus onClick={() => close(true)}>
                                {dialog.confirmText ?? '确定'}
                            </Button>
                        </div>
                    </div>
                </div>
            )}
            <div className="toasts" aria-live="polite">
                {toasts.map(t => (
                    <div key={t.id} className={`toast ${t.kind}`}>
                        {t.kind === 'ok' ? <CheckCircle2 /> : <AlertCircle />}
                        <span>{t.text}</span>
                    </div>
                ))}
            </div>
        </FeedbackContext.Provider>
    )
}
