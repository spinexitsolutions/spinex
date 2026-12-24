"use client";

import { useEffect } from "react";
import { notify, splitMessage } from "./toast";

// Small building blocks shared by the admin list screens (Seller Desk style).

// A row of filter chips with a count on each, scrolls sideways on phones.
export function FilterChips<T extends string>({ items, value, onChange, label }: { items: { id: T; label: string; count?: number; alert?: boolean }[]; value: T; onChange: (v: T) => void; label: string }) {
  return (
    <div className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden" role="tablist" aria-label={label} data-filter-chips>
      {items.map((t) => {
        const on = value === t.id;
        return (
          <button key={t.id} type="button" role="tab" aria-selected={on} onClick={() => onChange(t.id)}
            className={`flex h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-3 text-[12.5px] font-medium transition ${on ? "bg-ink text-white" : t.alert && (t.count ?? 0) > 0 ? "bg-red-50 text-red-700 shadow-[inset_0_0_0_1px_rgb(254,202,202)]" : "bg-white text-ink/70 shadow-[inset_0_0_0_1px_rgba(20,16,40,0.09)] hover:text-ink"}`}>
            {t.label}
            {t.count !== undefined && <span className={`text-[11px] tabular-nums ${on ? "text-white/65" : "opacity-60"}`}>{t.count}</span>}
          </button>
        );
      })}
    </div>
  );
}

// Four small number cards at the top of a list screen.
export function StatCards({ items }: { items: { label: string; value: string | number; sub?: string; tone?: "up" | "warn"; onClick?: () => void }[] }) {
  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4" data-stat-cards>
      {items.map((k) => {
        const Tag = k.onClick ? "button" : "div";
        return (
          <Tag key={k.label} {...(k.onClick ? { type: "button" as const, onClick: k.onClick } : {})}
            className="rounded-[18px] bg-white px-4 py-3.5 text-left shadow-[0_0_0_1px_rgba(20,16,40,0.05),0_14px_34px_-30px_rgba(30,20,70,0.3)] transition hover:shadow-[0_0_0_1px_rgb(var(--c-lav-200)),0_14px_34px_-26px_rgba(30,20,70,0.35)]">
            <span className="block text-[12.5px] text-muted">{k.label}</span>
            <span className={`mt-1 block font-display text-[24px] font-semibold tabular-nums tracking-tight ${k.tone === "warn" ? "text-red-600" : ""}`}>{k.value}</span>
            {k.sub && <span className={`block truncate text-[12px] ${k.tone === "up" ? "text-emerald-600" : "text-muted"}`}>{k.sub}</span>}
          </Tag>
        );
      })}
    </div>
  );
}

const AVATAR_COLORS = ["#8b77f0", "#f59e0b", "#10b981", "#ef4444", "#3b82f6", "#ec4899", "#14b8a6", "#6366f1"];
// A round letter badge for a person or company, same colour every time for the same name.
export function Avatar({ name, size = 34 }: { name: string; size?: number }) {
  const n = (name || "?").trim();
  let h = 0;
  for (let i = 0; i < n.length; i++) h = (h * 31 + n.charCodeAt(i)) >>> 0;
  return (
    <span aria-hidden className="grid shrink-0 place-items-center rounded-full font-semibold uppercase text-white" style={{ width: size, height: size, fontSize: size * 0.38, background: AVATAR_COLORS[h % AVATAR_COLORS.length] }}>
      {n.slice(0, 1)}
    </span>
  );
}

// The white card a list sits in, with its toolbar on top.
export const listCard = "overflow-clip rounded-[22px] bg-white shadow-[0_0_0_1px_rgba(20,16,40,0.05),0_1px_2px_rgba(20,16,40,0.03),0_18px_40px_-32px_rgba(30,20,70,0.3)]";
export const listRow = "border-t border-ink/[0.06] transition-colors hover:bg-lav-100/30";
export const listHead = "hidden border-t border-ink/[0.06] bg-ink/[0.015] text-[11px] font-semibold uppercase tracking-[0.08em] text-muted/80";
export const softBtn = "inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full bg-white px-3.5 text-[12.5px] font-medium text-ink/75 shadow-[inset_0_0_0_1px_rgba(20,16,40,0.1)] hover:text-lav-700";
export const iconBtn = "grid h-9 w-9 shrink-0 place-items-center rounded-full text-muted hover:bg-ink/[0.05] hover:text-ink";
export const searchBox = "flex h-9 min-w-[200px] items-center gap-2 rounded-full bg-white px-3.5 shadow-[inset_0_0_0_1px_rgba(20,16,40,0.1)] focus-within:shadow-[inset_0_0_0_1px_rgb(var(--c-lav-400)),0_0_0_3px_rgb(var(--c-lav-100))]";

// Shows a screen's message as a notification (bottom right) instead of a line on the page.
export function MsgToast({ msg }: { msg: { ok: boolean; text: string } | string | null | undefined }) {
  useEffect(() => {
    if (!msg) return;
    const text = typeof msg === "string" ? msg : msg.text;
    if (!text) return;
    const ok = typeof msg === "string" ? !/couldn|can't|not |fail|error|wrong/i.test(msg) : msg.ok;
    notify({ kind: ok ? "success" : "error", ...splitMessage(text) });
  }, [msg]);
  return null;
}

// An on/off switch with a bold first line and a short note (Seller Desk settings row).
export function ToggleRow({ on, onChange, title, note, disabled }: { on: boolean; onChange: (v: boolean) => void; title: React.ReactNode; note?: React.ReactNode; disabled?: boolean }) {
  return (
    <label className={`flex items-start gap-3 rounded-2xl px-3.5 py-3 transition ${disabled ? "opacity-60" : "cursor-pointer hover:bg-lav-100/30"}`}>
      <span className="min-w-0 flex-1">
        <span className="block text-[13.5px] font-semibold text-ink">{title}</span>
        {note && <span className="mt-0.5 block text-[12.5px] leading-snug text-muted">{note}</span>}
      </span>
      <input type="checkbox" className="peer sr-only" checked={on} disabled={disabled} onChange={(e) => onChange(e.target.checked)} />
      <span aria-hidden className={`relative mt-0.5 h-[22px] w-[38px] shrink-0 rounded-full transition-colors peer-focus-visible:ring-4 peer-focus-visible:ring-lav-100 ${on ? "bg-lav-600" : "bg-ink/15"}`}>
        <span className={`absolute top-[3px] h-4 w-4 rounded-full bg-white shadow transition-all ${on ? "left-[19px]" : "left-[3px]"}`} />
      </span>
    </label>
  );
}

// A white panel with a header strip: title, short note and an optional action on the right.
export function Panel({ title, note, action, children, className = "", bodyClass = "p-5 sm:p-6" }: { title: React.ReactNode; note?: React.ReactNode; action?: React.ReactNode; children: React.ReactNode; className?: string; bodyClass?: string }) {
  return (
    <section className={`overflow-clip rounded-[22px] bg-white shadow-[0_0_0_1px_rgba(20,16,40,0.05),0_1px_2px_rgba(20,16,40,0.03),0_18px_40px_-32px_rgba(30,20,70,0.3)] ${className}`}>
      <div className="flex items-start gap-3 border-b border-ink/[0.06] px-5 py-4 sm:px-6">
        <span className="mt-1 h-4 w-[3px] shrink-0 rounded-full bg-lav-500" aria-hidden />
        <div className="min-w-0 flex-1">
          <h3 className="text-[15.5px] font-semibold tracking-tight text-ink">{title}</h3>
          {note && <p className="mt-0.5 text-[13px] leading-snug text-muted">{note}</p>}
        </div>
        {action}
      </div>
      <div className={bodyClass}>{children}</div>
    </section>
  );
}
