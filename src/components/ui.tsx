import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { AlertCircle, CheckCircle2, Info, Search, X, AlertTriangle } from 'lucide-react'

export function Button({ variant = 'secondary', size = 'md', className = '', children, ...props }: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'secondary' | 'ghost' | 'danger'; size?: 'sm' | 'md' | 'lg' }) {
  const sizes = { sm: '!px-2 !py-1 !text-xs', md: '', lg: '!px-5 !py-3 !text-base' }
  const variants = { primary: 'btn-primary', secondary: 'btn-secondary', ghost: 'btn-ghost', danger: 'btn-danger' }
  return <button className={`${variants[variant]} ${sizes[size]} ${className}`} {...props}>{children}</button>
}

export function Field({ label, hint, error, ...props }: React.InputHTMLAttributes<HTMLInputElement> & { label?: string; hint?: string; error?: string }) {
  return <label className="block">
    {label && <span className="mb-1 block text-sm font-medium">{label}</span>}
    <input className="field" aria-invalid={!!error} aria-describedby={hint || error ? `${props.id || label}-help` : undefined} {...props} />
    {(hint || error) && <span id={`${props.id || label}-help`} className={`mt-1 block text-xs ${error ? 'text-danger' : 'text-muted'}`}>{error || hint}</span>}
  </label>
}

export function Select({ label, children, ...props }: React.SelectHTMLAttributes<HTMLSelectElement> & { label?: string }) {
  return <label className="block min-w-0">
    {label && <span className="mb-1 block text-sm font-medium">{label}</span>}
    <select className="field" {...props}>{children}</select>
  </label>
}

export function Textarea({ label, className = '', ...props }: React.TextareaHTMLAttributes<HTMLTextAreaElement> & { label?: string }) {
  return <label className="block">
    {label && <span className="mb-1 block text-sm font-medium">{label}</span>}
    <textarea className={`field scrollbar font-mono text-sm leading-6 ${className}`} {...props} />
  </label>
}

export function Card({ children, className = '', ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={`card ${className}`} {...props}>{children}</div>
}

export function PageTitle({ title, subtitle, actions }: { title: string; subtitle?: string; actions?: ReactNode }) {
  return <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
    <div><h1 className="text-xl font-bold">{title}</h1>{subtitle && <p className="mt-1 text-sm text-muted">{subtitle}</p>}</div>
    {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
  </div>
}

export function EmptyState({ icon, title, body, action }: { icon?: ReactNode; title: string; body: string; action?: ReactNode }) {
  return <div role="status" className="card flex flex-col items-center gap-2 px-6 py-12 text-center">
    <div className="mb-1 text-muted">{icon || <Info size={32} />}</div>
    <h2 className="text-lg font-semibold">{title}</h2>
    <p className="max-w-md text-sm text-muted">{body}</p>
    {action && <div className="mt-3">{action}</div>}
  </div>
}

export function ErrorState({ message, retry }: { message: string; retry?: () => void }) {
  return <div role="alert" className="card flex items-center gap-3 border-danger/40 px-4 py-3 text-sm text-danger">
    <AlertCircle size={18} /> <span className="flex-1">{message}</span>
    {retry && <Button size="sm" onClick={retry}>Tentar novamente</Button>}
  </div>
}

export function Tabs({ tabs, value, onChange }: { tabs: { id: string; label: string }[]; value: string; onChange: (id: string) => void }) {
  return <div role="tablist" aria-label="Seções" className="scrollbar-hide mb-5 flex gap-1 overflow-x-auto border-b border-border">
    {tabs.map((t) => <button key={t.id} role="tab" aria-selected={value === t.id}
      className={`whitespace-nowrap border-b-2 px-4 py-2 text-sm font-medium transition-colors ${value === t.id ? 'border-accent text-accent' : 'border-transparent text-muted hover:text-text'}`}
      onClick={() => onChange(t.id)}>{t.label}</button>)}
  </div>
}

export function Switch({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return <button type="button" role="switch" aria-checked={checked} aria-label={label} onClick={() => onChange(!checked)}
    className={`relative h-6 w-11 shrink-0 rounded-pill transition-colors ${checked ? 'bg-accent' : 'bg-surface-2 border border-border-input'}`}>
    <span className={`absolute top-0.5 h-5 w-5 rounded-pill transition-all ${checked ? 'left-[22px] bg-on-accent' : 'left-0.5 bg-muted'}`} />
  </button>
}

export function Modal({ open, onClose, title, children, wide }: { open: boolean; onClose: () => void; title: string; children: ReactNode; wide?: boolean }) {
  const ref = useRef<HTMLDivElement>(null)
  const onCloseRef = useRef(onClose)
  onCloseRef.current = onClose
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onCloseRef.current() }
    document.addEventListener('keydown', onKey)
    ref.current?.querySelector<HTMLElement>('input,button,select,textarea')?.focus()
    return () => document.removeEventListener('keydown', onKey)
    // O foco inicial só deve acontecer na abertura: onClose muda a cada render e,
    // se entrasse nas dependências, roubava o foco de quem digitava em outro campo.
  }, [open])
  if (!open) return null
  return <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
    <div ref={ref} role="dialog" aria-modal="true" aria-label={title} className={`card flex max-h-[calc(100vh-2rem)] w-full flex-col overflow-hidden shadow-pop ${wide ? 'max-w-4xl' : 'max-w-xl'}`}>
      <div className="flex shrink-0 items-center justify-between border-b border-border px-4 py-3">
        <h2 className="font-semibold">{title}</h2>
        <Button variant="ghost" size="sm" aria-label="Fechar" onClick={onClose}><X size={16} /></Button>
      </div>
      <div className="scrollbar min-h-0 flex-1 overflow-y-auto p-4">{children}</div>
    </div>
  </div>
}

type ToastKind = 'success' | 'error' | 'warning' | 'info'
type Toast = { id: number; kind: ToastKind; message: string }
const ToastCtx = createContext<(kind: ToastKind, message: string) => void>(() => {})
export const useToast = () => useContext(ToastCtx)

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<Toast[]>([])
  const push = (kind: ToastKind, message: string) => {
    const id = Date.now() + Math.random()
    setItems((x) => [...x, { id, kind, message }])
    window.setTimeout(() => setItems((x) => x.filter((t) => t.id !== id)), 4200)
  }
  const icons = { success: CheckCircle2, error: AlertCircle, warning: AlertTriangle, info: Info }
  const colors = { success: 'text-success border-success', error: 'text-danger border-danger', warning: 'text-warning border-warning', info: 'text-info border-info' }
  return <ToastCtx.Provider value={push}>
    {children}
    <div className="pointer-events-none fixed bottom-4 right-4 z-[60] flex w-[min(360px,calc(100vw-32px))] flex-col gap-2" aria-live="polite">
      {items.map((t) => {
        const Icon = icons[t.kind]
        return <div key={t.id} role={t.kind === 'error' ? 'alert' : 'status'} className={`pointer-events-auto flex items-center gap-2 rounded-md border-l-4 bg-surface-2 px-3 py-2 text-sm shadow-pop ${colors[t.kind]}`}>
          <Icon size={16} className="shrink-0" /><span className="flex-1">{t.message}</span>
          <button aria-label="Fechar aviso" onClick={() => setItems((x) => x.filter((i) => i.id !== t.id))}><X size={14} /></button>
        </div>
      })}
    </div>
  </ToastCtx.Provider>
}

export function SearchBox({ value, onChange, placeholder = 'Buscar...' }: { value: string; onChange: (v: string) => void; placeholder?: string }) {
  return <div className="relative w-full sm:max-w-xs">
    <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
    <input className="field !pl-9" value={value} placeholder={placeholder} aria-label={placeholder} onChange={(e) => onChange(e.target.value)} />
  </div>
}
