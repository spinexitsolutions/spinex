"use client";

// Small notifications for the admin, shown at the bottom right like a desktop app.
// Anything in the admin can call notify(); <Toaster /> (in AdminApp) shows them.
import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { AlertCircle, Check, Inbox, Info, X } from "lucide-react";

export type ToastKind = "success" | "error" | "info" | "lead";
export type ToastInput = { kind?: ToastKind; title: string; text?: string; action?: { label: string; run: () => void }; duration?: number };
type Toast = ToastInput & { id: number; kind: ToastKind; duration: number };

const EVENT = "spx-toast";
export function notify(t: ToastInput) {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent(EVENT, { detail: t }));
}
export const notifyError = (title: string, text?: string) => notify({ kind: "error", title, text });

// "Saved. Changes are live." becomes a bold "Saved" with the rest under it.
export function splitMessage(m: string) {
  const i = m.indexOf(". ");
  return i > 0 && i < 48 ? { title: m.slice(0, i), text: m.slice(i + 2) } : { title: m, text: "" };
}

const ICON = {
  success: { Icon: Check, cls: "bg-emerald-50 text-emerald-600" },
  error: { Icon: AlertCircle, cls: "bg-red-50 text-red-600" },
  info: { Icon: Info, cls: "bg-lav-100 text-lav-700" },
  lead: { Icon: Inbox, cls: "bg-lav-100 text-lav-700" },
} as const;

export function Toaster() {
  const [list, setList] = useState<Toast[]>([]);
  const next = useRef(1);
  useEffect(() => {
    const on = (e: Event) => {
      const d = (e as CustomEvent<ToastInput>).detail;
      if (!d?.title) return;
      const kind = d.kind ?? "success";
      const t: Toast = { ...d, kind, id: next.current++, duration: d.duration ?? (kind === "lead" ? 9000 : kind === "error" ? 6000 : 3500) };
      // Same message twice in a row only shows once.
      setList((l) => [...l.filter((x) => !(x.title === t.title && x.text === t.text)), t].slice(-4));
    };
    window.addEventListener(EVENT, on);
    return () => window.removeEventListener(EVENT, on);
  }, []);
  const close = (id: number) => setList((l) => l.filter((x) => x.id !== id));
  return (
    <div className="pointer-events-none fixed bottom-4 right-4 z-[60] flex w-[min(360px,calc(100vw-32px))] flex-col gap-2.5" aria-live="polite" data-toaster>
      <AnimatePresence initial={false}>
        {list.map((t) => <ToastCard key={t.id} t={t} onClose={() => close(t.id)} />)}
      </AnimatePresence>
    </div>
  );
}

function ToastCard({ t, onClose }: { t: Toast; onClose: () => void }) {
  const [paused, setPaused] = useState(false);
  const left = useRef(t.duration);
  const startedAt = useRef(0);
  useEffect(() => {
    if (paused) return;
    startedAt.current = Date.now();
    const id = setTimeout(onClose, left.current);
    return () => { clearTimeout(id); left.current -= Date.now() - startedAt.current; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [paused]);
  const { Icon, cls } = ICON[t.kind];
  return (
    <motion.div layout initial={{ opacity: 0, y: 16, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, x: 40, transition: { duration: 0.18 } }} transition={{ type: "spring", stiffness: 420, damping: 32 }}
      onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)} role={t.kind === "error" ? "alert" : "status"} data-toast={t.kind}
      className="pointer-events-auto relative flex items-start gap-3 overflow-hidden rounded-2xl bg-white p-3 pr-2.5 text-ink shadow-[0_0_0_1px_rgba(20,16,40,0.07),0_14px_34px_-12px_rgba(30,20,70,0.3)]">
      <span className={`grid h-8 w-8 shrink-0 place-items-center rounded-full ${cls}`}><Icon size={16} strokeWidth={2.4} /></span>
      <div className="min-w-0 flex-1 pt-0.5">
        <p className="text-[13.5px] font-semibold leading-snug">{t.title}</p>
        {t.text && <p className="mt-0.5 text-[12.5px] leading-snug text-muted">{t.text}</p>}
        {t.action && (
          <div className="mt-2.5 flex gap-1.5">
            <button type="button" onClick={() => { t.action?.run(); onClose(); }} className="h-7 rounded-lg bg-ink px-2.5 text-xs font-semibold text-white hover:bg-ink/85">{t.action.label}</button>
            <button type="button" onClick={onClose} className="h-7 rounded-lg bg-mist px-2.5 text-xs font-semibold text-ink/70 hover:bg-line">Later</button>
          </div>
        )}
      </div>
      <button type="button" onClick={onClose} aria-label="Close" className="grid h-7 w-7 shrink-0 place-items-center rounded-lg text-muted/70 hover:bg-ink/5 hover:text-ink"><X size={15} /></button>
      <motion.span className={`absolute bottom-0 left-0 h-0.5 ${t.kind === "error" ? "bg-red-500" : t.kind === "success" ? "bg-emerald-500" : "bg-lav-600"}`}
        initial={{ width: "100%" }} animate={{ width: paused ? undefined : "0%" }} transition={{ duration: t.duration / 1000, ease: "linear" }} style={{ opacity: 0.55 }} />
    </motion.div>
  );
}

// A styled "are you sure?" box in place of the browser's confirm(). Resolves true for the main button.
type Ask = { id: number; title: string; text: string; ok: string; cancel: string; danger: boolean; done: (v: boolean) => void };
const ASK_EVENT = "spx-ask";
export function ask(message: string, opts: { ok?: string; cancel?: string; danger?: boolean } = {}): Promise<boolean> {
  if (typeof window === "undefined") return Promise.resolve(false);
  const m = message.replace(/\n\nOK = [\s\S]*$/, "").trim();
  const i = m.search(/[?.]\s/);
  const title = i > 0 && i < 90 ? m.slice(0, i + 1) : m;
  const text = i > 0 && i < 90 ? m.slice(i + 2).trim() : "";
  const danger = opts.danger ?? /^(delete|remove|replace|turn off|restore defaults)/i.test(m);
  return new Promise((resolve) => {
    const detail = { title, text, ok: opts.ok ?? (danger ? (/^remove/i.test(m) ? "Remove" : /^turn off/i.test(m) ? "Turn off" : /^replace/i.test(m) ? "Replace" : "Delete") : "Yes, continue"), cancel: opts.cancel ?? "Cancel", danger, done: resolve };
    const handled = window.dispatchEvent(new CustomEvent(ASK_EVENT, { detail, cancelable: true }));
    // No host on this page (e.g. the login screen): fall back to the browser's box.
    if (handled) resolve(window.confirm(message));
  });
}

export function AskHost() {
  const [cur, setCur] = useState<Ask | null>(null);
  const next = useRef(1);
  useEffect(() => {
    const on = (e: Event) => {
      e.preventDefault();
      const d = (e as CustomEvent<Omit<Ask, "id">>).detail;
      setCur((c) => { c?.done(false); return { ...d, id: next.current++ }; });
    };
    window.addEventListener(ASK_EVENT, on);
    return () => window.removeEventListener(ASK_EVENT, on);
  }, []);
  useEffect(() => {
    if (!cur) return;
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") finish(false); };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cur]);
  const finish = (v: boolean) => { if (!cur) return; cur.done(v); setCur(null); };
  return (
    <AnimatePresence>
      {cur && (
        <motion.div key={cur.id} className="fixed inset-0 z-[70] grid place-items-center bg-ink/30 p-4 backdrop-blur-[2px]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onMouseDown={(e) => { if (e.target === e.currentTarget) finish(false); }} data-ask>
          <motion.div role="alertdialog" aria-modal="true" aria-labelledby={`ask-${cur.id}`} initial={{ opacity: 0, y: 12, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 8, scale: 0.98 }} transition={{ type: "spring", stiffness: 420, damping: 32 }}
            className="w-full max-w-[400px] rounded-[20px] bg-white p-5 text-ink shadow-[0_0_0_1px_rgba(20,16,40,0.06),0_30px_60px_-20px_rgba(30,20,70,0.45)]">
            <span className={`grid h-10 w-10 place-items-center rounded-full ${cur.danger ? "bg-red-50 text-red-600" : "bg-lav-100 text-lav-700"}`}>{cur.danger ? <AlertCircle size={19} /> : <Info size={19} />}</span>
            <p id={`ask-${cur.id}`} className="mt-3.5 text-[15.5px] font-semibold leading-snug">{cur.title}</p>
            {cur.text && <p className="mt-1.5 whitespace-pre-line text-[13.5px] leading-relaxed text-muted">{cur.text}</p>}
            <div className="mt-5 flex justify-end gap-2">
              <button type="button" onClick={() => finish(false)} className="h-10 rounded-xl px-4 text-sm font-semibold text-ink/70 hover:bg-mist">{cur.cancel}</button>
              <button type="button" autoFocus onClick={() => finish(true)} className={`h-10 rounded-xl px-4 text-sm font-semibold text-white ${cur.danger ? "bg-red-600 hover:bg-red-700" : "bg-ink hover:bg-ink/85"}`}>{cur.ok}</button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
