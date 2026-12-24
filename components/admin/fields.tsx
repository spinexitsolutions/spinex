"use client";

import { useEffect, useId, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ChevronDown, ArrowUp, ArrowDown, Trash2, Plus } from "lucide-react";
import ImageField from "./ImageField";
import { sized } from "@/lib/img";
import { ask } from "./toast";

export type FieldDef = {
  key: string; label: string; type?: "text" | "textarea" | "tags" | "image" | "url" | "select" | "images" | "lines"; hint?: string; options?: { value: string; label: string }[];
  group?: string; // long forms are split into sections with this heading (e.g. "Photos", "Google")
  suggest?: string[]; // quick-pick values shown under a text field
  warn?: (value: unknown) => string; // a warning shown under the field when the value looks wrong
};
type Rec = Record<string, unknown>;

export function FieldInput({ def, value, onChange }: { def: FieldDef; value: unknown; onChange: (v: unknown) => void }) {
  const id = useId();
  const label = (
    <label htmlFor={id} className="mb-1.5 block text-[13px] font-semibold text-ink">
      {def.label}
      {def.hint && <span className="mt-0.5 block text-[12px] font-normal leading-snug text-muted">{def.hint}</span>}
    </label>
  );

  if (def.type === "textarea")
    return <div>{label}<textarea id={id} className="input min-h-[110px] resize-y" value={String(value ?? "")} onChange={(e) => onChange(e.target.value)} /></div>;

  if (def.type === "tags")
    return (
      <div>
        {label}
        <TagInput id={id} value={(value as string[] | undefined) ?? []} onChange={onChange} />
        <p className="mt-1 text-[11.5px] text-muted">Separate with commas</p>
      </div>
    );

  if (def.type === "lines")
    return (
      <div>
        {label}
        <textarea id={id} className="input min-h-[96px] resize-y" value={((value as string[] | undefined) ?? []).join("\n")} onChange={(e) => onChange(e.target.value.split("\n"))} onBlur={(e) => { const clean = e.target.value.split("\n").map((l) => l.trim()).filter(Boolean); if (clean.join("\n") !== e.target.value) onChange(clean); }} />
        <p className="mt-1 text-[11.5px] text-muted">One per line</p>
      </div>
    );

  if (def.type === "select")
    return (
      <div>
        {label}
        <select id={id} className="input" value={String(value ?? def.options?.[0]?.value ?? "")} onChange={(e) => onChange(e.target.value)}>
          {def.options?.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
      </div>
    );

  if (def.type === "images") {
    const list = (value as string[] | undefined) ?? [];
    return (
      <div>
        {label}
        <div className="space-y-3">
          {list.map((src, i) => (
            <div key={i} className="flex items-start gap-2">
              <div className="flex-1"><ImageField id={`${id}-${i}`} value={src} onChange={(v) => onChange(list.map((x, j) => (j === i ? String(v) : x)))} /></div>
              <button type="button" onClick={() => onChange(list.filter((_, j) => j !== i))} className="mt-1 grid h-10 w-10 place-items-center rounded-lg text-muted hover:bg-red-50 hover:text-red-600" aria-label="Remove image"><Trash2 size={15} /></button>
            </div>
          ))}
          <button type="button" onClick={() => onChange([...list, ""])} className="inline-flex h-9 items-center gap-1.5 rounded-full bg-lav-100 px-3.5 text-[12.5px] font-semibold text-lav-700 hover:bg-lav-200"><Plus size={14} /> Add screenshot</button>
        </div>
      </div>
    );
  }

  if (def.type === "image")
    return (
      <div>
        {label}
        <ImageField id={id} value={String(value ?? "")} onChange={onChange} />
      </div>
    );

  return <div>{label}<input id={id} className="input" value={String(value ?? "")} onChange={(e) => onChange(e.target.value)} /></div>;
}

const parseTags = (s: string) => s.split(",").map((t) => t.trim()).filter(Boolean);

// Comma separated list. Keeps the typed text while focused so commas and spaces don't vanish.
export function TagInput({ id, value, onChange, className = "input" }: { id?: string; value: string[]; onChange: (v: string[]) => void; className?: string }) {
  const joined = (value ?? []).join(", ");
  const [text, setText] = useState(joined);
  const [focused, setFocused] = useState(false);
  // Text shown when the field was focused; untouched text is never re-split on blur.
  const shownOnFocus = useRef(joined);
  useEffect(() => {
    if (!focused) setText(joined);
  }, [joined, focused]);
  return (
    <input
      id={id}
      className={className}
      value={focused ? text : joined}
      onFocus={() => { shownOnFocus.current = joined; setText(joined); setFocused(true); }}
      onChange={(e) => { setText(e.target.value); onChange(parseTags(e.target.value)); }}
      onBlur={() => { setFocused(false); if (text !== shownOnFocus.current) onChange(parseTags(text)); }}
    />
  );
}

const wide = (f: FieldDef) => f.type === "textarea" || f.type === "image" || f.type === "images" || f.type === "lines";

function FieldCell<T extends object>({ f, rec, onChange }: { f: FieldDef; rec: Rec; onChange: (v: T) => void }) {
  const v = rec[f.key];
  const warning = f.warn?.(v) ?? "";
  return (
    <div className={wide(f) ? "md:col-span-2" : ""}>
      <FieldInput def={f} value={v} onChange={(nv) => onChange({ ...rec, [f.key]: nv } as unknown as T)} />
      {f.suggest && f.suggest.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-1.5">
          {f.suggest.map((x) => (
            <button key={x} type="button" onClick={() => onChange({ ...rec, [f.key]: x } as unknown as T)} className={`rounded-full border px-2.5 py-1 text-xs font-medium transition ${String(v ?? "") === x ? "border-lav-500 bg-lav-600 text-white" : "border-ink/10 bg-white text-ink/70 hover:border-lav-300 hover:text-lav-700"}`}>{x}</button>
          ))}
        </div>
      )}
      {warning && <p className="mt-2 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800">{warning}</p>}
    </div>
  );
}

// Fields with a "group" are shown in sections that open and close; the first section starts open.
export function ObjectEditor<T extends object>({ value, fields, onChange }: { value: T; fields: FieldDef[]; onChange: (v: T) => void }) {
  const rec = value as unknown as Rec;
  if (!fields.some((f) => f.group)) {
    return (
      <div className="grid gap-x-5 gap-y-4 md:grid-cols-2">
        {fields.map((f) => <FieldCell key={f.key} f={f} rec={rec} onChange={onChange} />)}
      </div>
    );
  }
  const groups: { name: string; fields: FieldDef[] }[] = [];
  for (const f of fields) {
    const name = f.group || "Details";
    const g = groups.find((x) => x.name === name);
    if (g) g.fields.push(f);
    else groups.push({ name, fields: [f] });
  }
  return (
    <div className="space-y-3">
      {groups.map((g, i) => {
        const filled = g.fields.filter((f) => { const v = rec[f.key]; return Array.isArray(v) ? v.length > 0 : String(v ?? "").trim() !== ""; }).length;
        return (
          <details key={g.name} open={i === 0} className="group/sec overflow-clip rounded-2xl bg-white shadow-[inset_0_0_0_1px_rgba(20,16,40,0.08)]">
            <summary className="flex cursor-pointer list-none items-center gap-3 px-4 py-3 transition hover:bg-lav-100/30 [&::-webkit-details-marker]:hidden">
              <span className="grid h-7 w-7 place-items-center rounded-lg bg-ink/[0.045] text-ink/60 transition group-open/sec:bg-lav-100 group-open/sec:text-lav-700"><ChevronDown size={15} className="-rotate-90 transition-transform group-open/sec:rotate-0" /></span>
              <span className="text-[14px] font-semibold">{g.name}</span>
              <span className={`ml-auto rounded-full px-2.5 py-0.5 text-[11.5px] font-medium tabular-nums ${filled === g.fields.length ? "bg-emerald-50 text-emerald-700" : "bg-ink/[0.045] text-muted"}`}>{filled}/{g.fields.length} filled</span>
            </summary>
            <div className="grid gap-x-5 gap-y-4 border-t border-ink/[0.06] p-4 sm:p-5 md:grid-cols-2">
              {g.fields.map((f) => <FieldCell key={f.key} f={f} rec={rec} onChange={onChange} />)}
            </div>
          </details>
        );
      })}
    </div>
  );
}

export function ListEditor<T extends { id: string }>({
  items, fields, onChange, titleKey, newItem, addLabel, max, maxNote, thumb, subKey,
}: { items: T[]; fields: FieldDef[]; onChange: (v: T[]) => void; titleKey: keyof T; newItem: () => T; addLabel: string; max?: number; maxNote?: string; thumb?: boolean; subKey?: string }) {
  const [open, setOpen] = useState<string | null>(null);
  // A small photo next to each item: the first picture field (unless turned off with thumb={false}).
  const thumbKey = thumb === false ? "" : fields.find((f) => f.type === "image")?.key ?? "";

  const move = (i: number, dir: -1 | 1) => {
    const j = i + dir;
    if (j < 0 || j >= items.length) return;
    const next = [...items];
    [next[i], next[j]] = [next[j], next[i]];
    onChange(next);
  };

  return (
    <div className="overflow-clip rounded-[18px] bg-white shadow-[inset_0_0_0_1px_rgba(20,16,40,0.08)]" data-list-editor>
      <div className="flex items-center gap-3 px-4 py-2.5">
        <span className="text-[12px] font-semibold uppercase tracking-[0.08em] text-muted/80">{items.length} {items.length === 1 ? "item" : "items"}</span>
        {!(max !== undefined && items.length >= max) && (
          <button type="button" onClick={() => { const n = newItem(); onChange([...items, n]); setOpen(n.id); }} className="ml-auto inline-flex h-8 items-center gap-1.5 rounded-full bg-ink px-3.5 text-[12.5px] font-semibold text-white hover:bg-lav-700"><Plus size={14} /> {addLabel}</button>
        )}
      </div>
      {items.length === 0 && <p className="border-t border-ink/[0.06] px-6 py-10 text-center text-[13.5px] text-muted">Nothing here yet. Use “{addLabel}” to add the first one.</p>}
      {items.map((item, i) => {
        const isOpen = open === item.id;
        return (
          <motion.div layout key={item.id} className={`border-t border-ink/[0.06] ${isOpen ? "bg-lav-100/20" : ""}`}>
            <div className="flex items-center gap-1.5 py-2 pl-3 pr-2 transition-colors hover:bg-lav-100/30">
              <span className="w-6 shrink-0 text-center text-[12px] font-semibold tabular-nums text-muted/70">{i + 1}</span>
              <button onClick={() => setOpen(isOpen ? null : item.id)} className="flex min-w-0 flex-1 items-center gap-3 py-1 text-left" aria-expanded={isOpen}>
                {thumbKey && (
                  <span className="grid h-10 w-14 shrink-0 place-items-center overflow-hidden rounded-[10px] bg-ink/[0.04] ring-1 ring-ink/[0.06]">
                    {String((item as Rec)[thumbKey] || "") ? <img src={sized(String((item as Rec)[thumbKey]), 160)} alt="" loading="lazy" className="h-full w-full object-cover" /> : <span className="text-[10px] text-muted">No photo</span>}
                  </span>
                )}
                <span className="min-w-0">
                  <span className="block truncate text-[14px] font-semibold">{String(item[titleKey] || "Untitled")}</span>
                  {subKey && String((item as Rec)[subKey] || "") && <span className="block truncate text-xs text-muted">{String((item as Rec)[subKey])}</span>}
                </span>
                <motion.span animate={{ rotate: isOpen ? 180 : 0 }} className="ml-auto pr-1"><ChevronDown size={17} className="text-muted" /></motion.span>
              </button>
              <IconBtn label="Move up" onClick={() => move(i, -1)} disabled={i === 0}><ArrowUp size={15} /></IconBtn>
              <IconBtn label="Move down" onClick={() => move(i, 1)} disabled={i === items.length - 1}><ArrowDown size={15} /></IconBtn>
              <IconBtn label="Delete" danger onClick={async () => { if (await ask("Delete this item?")) onChange(items.filter((x) => x.id !== item.id)); }}><Trash2 size={15} /></IconBtn>
            </div>
            <AnimatePresence initial={false}>
              {isOpen && (
                <motion.div initial={{ height: 0 }} animate={{ height: "auto" }} exit={{ height: 0 }} className="overflow-hidden">
                  <div className="border-t border-ink/[0.06] p-4 sm:p-5">
                    <ObjectEditor value={item} fields={fields} onChange={(v) => onChange(items.map((x) => (x.id === item.id ? v : x)))} />
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>
        );
      })}
      {max !== undefined && items.length >= max ? (
        <p className="border-t border-ink/[0.06] py-3 text-center text-[12.5px] text-muted">{maxNote ?? `Up to ${max}`}</p>
      ) : items.length > 0 ? (
        <button
          onClick={() => { const n = newItem(); onChange([...items, n]); setOpen(n.id); }}
          className="flex w-full items-center gap-2 border-t border-ink/[0.06] px-4 py-3 text-[13px] font-semibold text-lav-700 transition hover:bg-lav-100/40"
        >
          <Plus size={15} /> {addLabel}
        </button>
      ) : null}
    </div>
  );
}

function IconBtn({ children, label, onClick, disabled, danger }: { children: React.ReactNode; label: string; onClick: () => void; disabled?: boolean; danger?: boolean }) {
  return (
    <button onClick={onClick} disabled={disabled} aria-label={label} title={label} className={`grid h-8 w-8 place-items-center rounded-lg text-muted transition disabled:opacity-30 ${danger ? "hover:bg-red-50 hover:text-red-600" : "hover:bg-mist hover:text-ink"}`}>
      {children}
    </button>
  );
}

export const uid = () => Math.random().toString(36).slice(2, 10);
