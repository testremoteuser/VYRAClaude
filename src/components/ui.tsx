import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ChevronDown, X } from 'lucide-react';

export function useSessionToggle(id: string, initial = false) {
  const [open, setOpen] = useState(() => {
    try { const v = sessionStorage.getItem(`vyra-open-${id}`); return v === null ? initial : v === '1'; } catch { return initial; }
  });
  const set = (v: boolean) => {
    setOpen(v);
    try { sessionStorage.setItem(`vyra-open-${id}`, v ? '1' : '0'); } catch { /* negeren */ }
  };
  return [open, set] as const;
}

export function CollapsibleCard({ id, title, summary, children, sage }: { id: string; title: string; summary?: string; children: ReactNode; sage?: boolean }) {
  const [open, setOpen] = useSessionToggle(id);
  return (
    <section id={id} className={`card ${sage ? 'bg-sage-soft' : ''}`}>
      <button className="flex w-full items-center justify-between gap-3 text-left min-h-11" aria-expanded={open} onClick={() => setOpen(!open)}>
        <span className="min-w-0">
          <h2 className="text-xl">{title}</h2>
          {summary && !open && <span className="block truncate text-sm text-muted">{summary}</span>}
        </span>
        <ChevronDown size={20} className={`shrink-0 text-subtle transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && <div className="mt-3 space-y-3">{children}</div>}
    </section>
  );
}

export function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { const d = ref.current; if (d && !d.open) d.showModal(); }, []);
  return (
    <dialog ref={ref} className="modal" aria-label={title} onCancel={(e) => { e.preventDefault(); onClose(); }}>
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 className="text-2xl">{title}</h2>
        <button className="icon-btn" onClick={onClose} aria-label="Sluiten"><X size={20} /></button>
      </div>
      <div className="space-y-3">{children}</div>
    </dialog>
  );
}

let pushToast: (m: string) => void = () => {};
export const toast = (m: string) => pushToast(m);
export function ToastHost() {
  const [msg, setMsg] = useState('');
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let t: number;
    pushToast = (m) => { setMsg(m); clearTimeout(t); t = window.setTimeout(() => setMsg(''), 3500); };
    return () => clearTimeout(t);
  }, []);
  // popover zorgt dat de melding ook boven een open modal zichtbaar is
  useEffect(() => {
    const el = ref.current;
    if (!el?.showPopover) return;
    if (el.matches(':popover-open')) el.hidePopover();
    if (msg) el.showPopover();
  }, [msg]);
  return <div ref={ref} popover="manual" className="toast" role="status">{msg}</div>;
}

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return <label className="block text-sm text-muted"><span className="mb-1 block">{label}</span>{children}</label>;
}

export function Choices<T extends string | number>({ value, options, onChange }: { value: T | undefined; options: (T | [T, string])[]; onChange: (v: T) => void }) {
  return (
    <div className="flex flex-wrap gap-2">
      {options.map((o) => {
        const [v, l]: [T, string] = Array.isArray(o) ? o : [o, String(o)];
        return <button type="button" key={String(v)} aria-pressed={value === v} className="choice" onClick={() => onChange(v)}>{l}</button>;
      })}
    </div>
  );
}

export function Bar({ label, value, max, unit, color = 'var(--color-sage)' }: { label: string; value: number; max: number; unit: string; color?: string }) {
  const pct = max > 0 ? Math.round((value / max) * 100) : 0;
  const f = (v: number) => v.toLocaleString('nl-NL', { maximumFractionDigits: v < 10 ? 1 : 0 });
  return (
    <div className="text-sm">
      <div className="flex justify-between gap-2"><span>{label}</span><span className="tabular-nums text-muted">{f(value)} / {f(max)} {unit} · {pct}%</span></div>
      <div className="track"><div style={{ width: `${Math.min(pct, 100)}%`, background: color }} /></div>
    </div>
  );
}
