"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Copy, Loader2, Plus, Save, Search, TicketPercent, Trash2, Wand2 } from "lucide-react";
import { inr, todayIST } from "@/lib/billing";
import { applyCoupon, cleanCode, couponState, type Coupon, type CouponState } from "@/lib/coupons";
import Modal from "./Modal";
import { ask, notify, notifyError } from "./toast";
import { FilterChips, StatCards, ToggleRow, listCard, listHead, listRow, searchBox, softBtn } from "./ui";

type Prod = { id: string; name: string; price: number };
type Draft = Omit<Coupon, "used" | "given" | "createdAt">;

async function api<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, { cache: "no-store", ...init, headers: { "content-type": "application/json" } });
  if (res.status === 401) {
    window.location.href = "/admin/login";
    throw new Error("Please log in again.");
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || "Something went wrong. Try again.");
  return data as T;
}

const blank: Draft = { code: "", type: "percent", value: 10, maxDiscount: 0, minAmount: 0, products: [], startsOn: "", endsOn: "", maxUses: 0, active: true, note: "" };
const STATE: Record<CouponState, [string, string]> = {
  on: ["Working", "bg-emerald-50 text-emerald-700"], soon: ["Starts later", "bg-lav-100 text-lav-700"], off: ["Off", "bg-ink/[0.05] text-muted"],
  ended: ["Expired", "bg-red-50 text-red-700"], used: ["Fully used", "bg-amber-50 text-amber-700"],
};
const day = (d: string) => new Date(`${d}T00:00:00Z`).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const worth = (c: Pick<Coupon, "type" | "value">) => (c.type === "percent" ? `${c.value}% off` : `${inr(c.value, 0)} off`);

// Money → Coupons: discount codes for the Buy now button on product pages.
export default function CouponsManager({ readOnly }: { readOnly: boolean }) {
  const [list, setList] = useState<Coupon[] | null>(null);
  const [products, setProducts] = useState<Prod[]>([]);
  const [show, setShow] = useState<"all" | "on" | "rest">("all");
  const [q, setQ] = useState("");
  const [edit, setEdit] = useState<{ draft: Draft; isNew: boolean } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const today = todayIST();

  const load = useCallback(() => api<{ coupons: Coupon[]; products: Prod[] }>("/api/admin/coupons").then((d) => { setList(d.coupons); setProducts(d.products); }).catch((e) => { setList([]); notifyError("Couldn't load coupons", e.message); }), []);
  useEffect(() => { void load(); }, [load]);

  const names = useMemo(() => new Map(products.map((p) => [p.id, p.name])), [products]);
  if (!list) return <div className="grid place-items-center py-16 text-muted"><Loader2 className="animate-spin" /></div>;
  const working = list.filter((c) => couponState(c, today) === "on");
  const rows = list.filter((c) => (show === "all" || (show === "on") === (couponState(c, today) === "on")) && (!q || `${c.code} ${c.note}`.toLowerCase().includes(q.toLowerCase())));

  const open = (c?: Coupon) => { setError(""); setEdit({ draft: c ? { ...c } : { ...blank }, isNew: !c }); };
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!edit) return;
    setBusy(true);
    setError("");
    try {
      await api(edit.isNew ? "/api/admin/coupons" : `/api/admin/coupons/${edit.draft.code}`, { method: edit.isNew ? "POST" : "PATCH", body: JSON.stringify(edit.draft) });
      notify({ kind: "success", title: edit.isNew ? "Coupon added" : "Coupon saved", text: edit.draft.code });
      setEdit(null);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't save.");
    }
    setBusy(false);
  };
  const toggle = async (c: Coupon) => {
    try {
      await api(`/api/admin/coupons/${c.code}`, { method: "PATCH", body: JSON.stringify({ ...c, active: !c.active }) });
      await load();
    } catch (err) {
      notifyError("Couldn't change it", err instanceof Error ? err.message : "");
    }
  };
  const remove = async () => {
    if (!edit || !(await ask(`Delete coupon ${edit.draft.code}? Orders already paid with it don't change.`, { ok: "Delete", danger: true }))) return;
    try {
      await api(`/api/admin/coupons/${edit.draft.code}`, { method: "DELETE" });
      notify({ kind: "success", title: "Coupon deleted" });
      setEdit(null);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't delete.");
    }
  };
  const copy = (code: string) => navigator.clipboard.writeText(code).then(() => notify({ kind: "success", title: "Code copied", text: code }), () => notifyError("Couldn't copy"));

  const d = edit?.draft;
  const set = (p: Partial<Draft>) => setEdit((x) => (x ? { ...x, draft: { ...x.draft, ...p } } : x));
  const num = (v: string) => Math.max(0, Number(v) || 0);
  // Example under the form: the coupon on the first product it works for.
  const sample = d && products.find((p) => p.price > 0 && (!d.products.length || d.products.includes(p.id)));
  const result = d && sample && applyCoupon({ ...d, active: true, startsOn: "", endsOn: "", maxUses: 0, used: 0, given: 0, createdAt: "" }, sample.id, sample.price, today);

  return (
    <div className="space-y-5">
      <StatCards items={[
        { label: "Working now", value: working.length },
        { label: "All coupons", value: list.length },
        { label: "Orders with a coupon", value: list.reduce((s, c) => s + c.used, 0) },
        { label: "Discount given", value: inr(list.reduce((s, c) => s + c.given, 0), 0) },
      ]} />
      <section className={listCard}>
        <div className="flex flex-wrap items-center gap-2.5 p-4">
          <FilterChips label="Coupons" value={show} onChange={setShow} items={[{ id: "all", label: "All", count: list.length }, { id: "on", label: "Working", count: working.length }, { id: "rest", label: "Not working", count: list.length - working.length }]} />
          <label className={`${searchBox} ml-auto`}><Search size={14} className="text-muted" /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search code" aria-label="Search code" className="w-full bg-transparent text-[13px] outline-none" /></label>
          {!readOnly && <button type="button" onClick={() => open()} className="btn-dark"><Plus size={15} /> Add coupon</button>}
        </div>
        <div className={`${listHead} grid-cols-[1.3fr_1fr_1.4fr_0.8fr_0.9fr_auto] gap-4 px-5 py-2.5 lg:grid`}><span>Code</span><span>Discount</span><span>Works on</span><span>Used</span><span>Status</span><span className="w-[150px]" /></div>
        {rows.length === 0 ? (
          <div className="border-t border-ink/[0.06] px-6 py-14 text-center">
            <span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-lav-100 text-lav-700"><TicketPercent size={22} /></span>
            <p className="mt-3 font-semibold">{list.length ? "No coupon matches" : "No coupons yet"}</p>
            {!list.length && <p className="mt-1 text-sm text-muted">Add a code like DIWALI20. Buyers type it under Buy now and Razorpay asks for the lower price.</p>}
          </div>
        ) : rows.map((c) => {
          const [label, tone] = STATE[couponState(c, today)];
          return (
            <div key={c.code} className={`${listRow} grid items-center gap-x-4 gap-y-2 px-5 py-3.5 lg:grid-cols-[1.3fr_1fr_1.4fr_0.8fr_0.9fr_auto]`}>
              <button type="button" onClick={() => open(c)} className="min-w-0 text-left">
                <span className="inline-block rounded-lg border border-dashed border-lav-300 bg-lav-100/50 px-2.5 py-1 font-mono text-[13px] font-semibold tracking-wide text-lav-700">{c.code}</span>
                {c.note && <span className="mt-1 block truncate text-[12px] text-muted">{c.note}</span>}
              </button>
              <span className="text-[13.5px] font-semibold">{worth(c)}{c.maxDiscount > 0 && <span className="block text-[12px] font-normal text-muted">up to {inr(c.maxDiscount, 0)}</span>}</span>
              <span className="text-[13px]"><span className="line-clamp-2">{c.products.length ? c.products.map((id) => names.get(id) ?? "Removed product").join(", ") : "All products"}</span>{c.minAmount > 0 && <span className="block text-[12px] text-muted">from {inr(c.minAmount, 0)}</span>}</span>
              <span className="text-[13px] tabular-nums">{c.used}{c.maxUses > 0 ? ` of ${c.maxUses}` : ""}<span className="text-muted lg:hidden"> used</span></span>
              <span><span className={`inline-block rounded-full px-2.5 py-1 text-[11.5px] font-semibold ${tone}`}>{label}</span>{(c.endsOn || c.startsOn) && <span className="mt-1 block text-[12px] text-muted">{c.startsOn > today ? `from ${day(c.startsOn)}` : c.endsOn ? `till ${day(c.endsOn)}` : ""}</span>}</span>
              <span className="flex gap-1.5 lg:w-[150px] lg:justify-end">
                <button type="button" onClick={() => copy(c.code)} className={softBtn} aria-label={`Copy ${c.code}`}><Copy size={13} /></button>
                {!readOnly && <button type="button" onClick={() => void toggle(c)} className={softBtn}>{c.active ? "Turn off" : "Turn on"}</button>}
              </span>
            </div>
          );
        })}
      </section>

      <Modal open={!!edit} side title={edit?.isNew ? "New coupon" : `Coupon ${d?.code ?? ""}`} onClose={() => setEdit(null)}>
        {d && (
          <form onSubmit={save} className="space-y-5" data-admin-panel>
            <fieldset disabled={readOnly} className="space-y-5">
              {edit?.isNew && (
                <L label="Code" hint="What the buyer types. Letters and numbers, no spaces.">
                  <span className="flex gap-2">
                    <input className="input font-mono uppercase" required autoFocus value={d.code} onChange={(e) => set({ code: cleanCode(e.target.value) })} placeholder="DIWALI20" />
                    <button type="button" onClick={() => set({ code: `SPX${Math.random().toString(36).slice(2, 7).toUpperCase()}` })} className={`${softBtn} h-auto`}><Wand2 size={14} /> Make one</button>
                  </span>
                </L>
              )}
              <div>
                <span className="mb-1.5 block text-[13px] font-semibold">Discount</span>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="flex gap-0.5 rounded-full bg-ink/[0.045] p-1" role="radiogroup" aria-label="Discount type">
                    {([["percent", "Percent %"], ["flat", "Rupees ₹"]] as const).map(([v, t]) => (
                      <button key={v} type="button" role="radio" aria-checked={d.type === v} onClick={() => set({ type: v })} className={`flex-1 rounded-full px-3 py-2 text-[13px] font-semibold transition ${d.type === v ? "bg-white text-ink shadow-[0_1px_3px_rgba(20,16,40,0.12)]" : "text-ink/55 hover:text-ink"}`}>{t}</button>
                    ))}
                  </div>
                  <input className="input" type="number" min={1} max={d.type === "percent" ? 100 : undefined} step="any" required value={d.value || ""} onChange={(e) => set({ value: num(e.target.value) })} aria-label={d.type === "percent" ? "Percent off" : "Rupees off"} />
                </div>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                {d.type === "percent" && <L label="Most discount (₹)" hint="Empty: no limit"><input className="input" type="number" min={0} value={d.maxDiscount || ""} onChange={(e) => set({ maxDiscount: num(e.target.value) })} /></L>}
                <L label="Lowest order (₹)" hint="Empty: any price"><input className="input" type="number" min={0} value={d.minAmount || ""} onChange={(e) => set({ minAmount: num(e.target.value) })} /></L>
                <L label="How many times" hint="Paid orders in all. Empty: no limit"><input className="input" type="number" min={0} step={1} value={d.maxUses || ""} onChange={(e) => set({ maxUses: Math.floor(num(e.target.value)) })} /></L>
                <L label="First day" hint="Empty: from now"><input className="input" type="date" value={d.startsOn} onChange={(e) => set({ startsOn: e.target.value })} /></L>
                <L label="Last day" hint="Empty: never ends"><input className="input" type="date" value={d.endsOn} onChange={(e) => set({ endsOn: e.target.value })} /></L>
              </div>
              <div>
                <span className="block text-[13px] font-semibold">Products</span>
                <span className="mb-2 block text-[12px] text-muted">Pick none to use it on every product.</span>
                <div className="flex flex-wrap gap-1.5">
                  {products.map((p) => {
                    const on = d.products.includes(p.id);
                    return <button key={p.id} type="button" aria-pressed={on} onClick={() => set({ products: on ? d.products.filter((x) => x !== p.id) : [...d.products, p.id] })} className={`h-8 rounded-full px-3 text-[12.5px] font-medium transition ${on ? "bg-lav-600 text-white" : "bg-white text-ink/70 shadow-[inset_0_0_0_1px_rgba(20,16,40,0.1)] hover:text-lav-700"}`}>{p.name}{!p.price && <span className="opacity-60"> · no price</span>}</button>;
                  })}
                </div>
                {d.products.some((id) => !products.find((p) => p.id === id)?.price) && <p className="mt-2 text-[12px] text-amber-700">Products marked “no price” can&apos;t be bought online yet. Add a price under Buy online in the product first.</p>}
              </div>
              <L label="Note for the team"><input className="input" value={d.note} onChange={(e) => set({ note: e.target.value })} placeholder="e.g. For the Diwali ad" /></L>
              <ToggleRow on={d.active} onChange={(v) => set({ active: v })} title="Coupon is on" note="Turn it off to stop it at once." />
              {sample && result && <p className={`rounded-2xl px-4 py-3 text-[13px] ${result.ok ? "bg-emerald-50 text-emerald-800" : "bg-amber-50 text-amber-800"}`}>{result.ok ? <>Example: {sample.name} goes from {inr(sample.price, 0)} to <b>{inr(result.amount, 0)}</b>.</> : <>On {sample.name} ({inr(sample.price, 0)}): {result.error}</>}</p>}
            </fieldset>
            {error && <p className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700" role="alert">{error}</p>}
            {!readOnly && (
              <div className="flex flex-wrap items-center gap-3">
                <button disabled={busy} className="btn-dark">{busy ? <Loader2 size={15} className="animate-spin" /> : <Save size={15} />} {edit?.isNew ? "Add coupon" : "Save"}</button>
                {!edit?.isNew && <button type="button" onClick={() => void remove()} className="ml-auto inline-flex items-center gap-1.5 rounded-full px-3 py-2 text-[13px] font-semibold text-red-600 hover:bg-red-50"><Trash2 size={14} /> Delete</button>}
              </div>
            )}
          </form>
        )}
      </Modal>
    </div>
  );
}

function L({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return <label className="block"><span className="block text-[13px] font-semibold">{label}</span>{hint && <span className="block text-[12px] text-muted">{hint}</span>}<span className="mt-1.5 block">{children}</span></label>;
}
