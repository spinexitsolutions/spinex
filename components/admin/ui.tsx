"use client";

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
