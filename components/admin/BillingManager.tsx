"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { ArrowDown, ArrowUp, FilePlus2, FileText, Loader2, Plus, ReceiptIndianRupee, RefreshCw, Save, Search, Trash2 } from "lucide-react";
import { INDIAN_STATES, computeTotals, defaultProfile, docTitle, inr, statusLabel, gstinCheckOk, withGst, type BillDoc, type BillSigner, type BillingProfile } from "@/lib/billing";
import ImageField from "./ImageField";
import { MonthlyBills, PaymentRemindersCard } from "./RecurringBills";
import { useLive } from "./live";
import { notifyError } from "./toast";
import { FilterChips, StatCards } from "./ui";

async function api<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, { cache: "no-store", ...init, headers: { "content-type": "application/json", ...(init?.headers ?? {}) } });
  if (res.status === 401) {
    window.location.href = "/admin/login";
    throw new Error("Please log in again.");
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || "Something went wrong. Try again.");
  return data as T;
}

const tone: Record<string, string> = {
  draft: "bg-mist text-muted", sent: "bg-lav-100 text-lav-700", accepted: "bg-emerald-50 text-emerald-800", rejected: "bg-mist text-muted line-through",
  unpaid: "bg-amber-50 text-amber-800", "partly-paid": "bg-amber-50 text-amber-800", paid: "bg-emerald-50 text-emerald-800", cancelled: "bg-mist text-muted line-through",
};

type Tab = "all" | "quote" | "invoice" | "due" | "monthly";

export default function BillingManager({ canEditProfile, readOnly = false, initialTab = "all" }: { canEditProfile: boolean; readOnly?: boolean; initialTab?: "all" | "monthly" }) {
  const [docs, setDocs] = useState<BillDoc[]>([]);
  const [profile, setProfile] = useState<BillingProfile>(defaultProfile);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [tab, setTab] = useState<Tab>(initialTab);
  const [q, setQ] = useState("");
  const [creating, setCreating] = useState("");
  const [showProfile, setShowProfile] = useState(false);
  const [showReminders, setShowReminders] = useState(false);
  const [monthlyCount, setMonthlyCount] = useState(0);

  const load = useCallback(async (opts?: { silent?: boolean }) => {
    const quiet = opts?.silent === true;
    if (!quiet) setLoading(true);
    if (!quiet) setError("");
    try {
      const [d, p] = await Promise.all([api<BillDoc[]>("/api/admin/billing"), api<BillingProfile>("/api/admin/billing/settings")]);
      setDocs(d);
      setProfile(p);
      api<{ active: boolean }[]>("/api/admin/recurring").then((r) => setMonthlyCount(r.filter((x) => x.active).length)).catch(() => undefined);
      if (!quiet && (!p.legalName || (!p.gstin && !p.bankName && !p.upi))) setShowProfile(canEditProfile);
    } catch (e) {
      if (!quiet) setError(e instanceof Error ? e.message : "Couldn't load.");
    } finally {
      if (!quiet) setLoading(false);
    }
  }, [canEditProfile]);
  useEffect(() => { load(); }, [load]);
  useLive("billing", load);

  const rows = useMemo(() => docs.map((d) => ({ d, t: computeTotals(d, profile) })), [docs, profile]);
  const unpaid = rows.filter(({ d }) => d.type === "invoice" && (d.status === "unpaid" || d.status === "partly-paid"));
  const dueTotal = unpaid.reduce((s, r) => s + r.t.balance, 0);
  const today = new Date(Date.now() + 5.5 * 3600e3).toISOString().slice(0, 10);

  const list = rows.filter(({ d }) => {
    if (tab === "quote" && d.type !== "quote") return false;
    if (tab === "invoice" && d.type !== "invoice") return false;
    if (tab === "due" && !unpaid.some((u) => u.d.id === d.id)) return false;
    const s = q.trim().toLowerCase();
    return !s || [d.number, d.client.name, d.client.company, d.client.phone].some((v) => (v || "").toLowerCase().includes(s));
  });

  const create = async (type: "quote" | "invoice") => {
    setCreating(type);
    try {
      const d = await api<BillDoc>("/api/admin/billing", { method: "POST", body: JSON.stringify({ type }) });
      window.location.href = `/admin/billing/${d.id}`;
    } catch (e) {
      notifyError(e instanceof Error ? e.message : "Couldn't create.");
      setCreating("");
    }
  };

  if (loading) return <div className="grid place-items-center rounded-3xl border border-line bg-white p-16 text-muted"><Loader2 className="animate-spin" /></div>;
  if (error) return <div className="rounded-3xl border border-red-200 bg-white p-8 text-center"><p className="font-semibold text-red-700">{error}</p><button onClick={() => load()} className="btn-ghost mt-4"><RefreshCw size={16} /> Try again</button></div>;

  const tabs: { id: Tab; label: string; n: number }[] = [
    { id: "all", label: "All", n: docs.length },
    { id: "quote", label: "Quotations", n: docs.filter((d) => d.type === "quote").length },
    { id: "invoice", label: "Invoices", n: docs.filter((d) => d.type === "invoice").length },
    { id: "due", label: "Payment due", n: unpaid.length },
    { id: "monthly", label: "Monthly bills", n: monthlyCount },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-2">
        {!readOnly && <><button onClick={() => create("quote")} disabled={!!creating} className="btn-dark px-5 py-2.5 text-sm">{creating === "quote" ? <Loader2 size={15} className="animate-spin" /> : <FilePlus2 size={16} />} New quotation</button>
        <button onClick={() => create("invoice")} disabled={!!creating} className="btn-ghost px-5 py-2.5 text-sm">{creating === "invoice" ? <Loader2 size={15} className="animate-spin" /> : <ReceiptIndianRupee size={16} />} New invoice</button></>}
        <button onClick={() => setShowReminders((v) => !v)} className="btn-ghost ml-auto px-5 py-2.5 text-sm">{showReminders ? "Hide reminders" : "Payment reminders"}</button>
        <button onClick={() => setShowProfile((v) => !v)} className="btn-ghost px-5 py-2.5 text-sm">{showProfile ? "Hide billing details" : "Billing details"}</button>
      </div>
      <p className="text-sm text-muted">Tip: open a lead in <b>Leads</b> and press <b>Make quotation</b> to fill in the client automatically.</p>

      {showProfile && <ProfileForm initial={profile} canEdit={canEditProfile} onSaved={setProfile} />}
      {showReminders && <PaymentRemindersCard readOnly={readOnly} />}

      <StatCards items={[
        { label: "To collect", value: inr(dueTotal, 0), sub: `${unpaid.length} invoice${unpaid.length === 1 ? "" : "s"} waiting`, tone: unpaid.length ? "warn" : undefined, onClick: () => setTab("due") },
        { label: "Quotations", value: tabs[1].n, sub: "made so far", onClick: () => setTab("quote") },
        { label: "Invoices", value: tabs[2].n, sub: "made so far", onClick: () => setTab("invoice") },
        { label: "Monthly bills", value: monthlyCount, sub: "sent by themselves", onClick: () => setTab("monthly") },
      ]} />
      <FilterChips label="Show" value={tab} onChange={setTab} items={tabs.map((t) => ({ id: t.id, label: t.label, count: t.n, alert: t.id === "due" }))} />

      {tab === "monthly" ? <MonthlyBills readOnly={readOnly} defaultGst={profile.defaultGst} defaultSac={profile.defaultSac} /> : <>
      <label className="flex items-center gap-2 rounded-2xl border border-line bg-white px-4">
        <Search size={16} className="text-muted" />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search number, client or phone" className="h-12 w-full bg-transparent text-sm outline-none" aria-label="Search" />
      </label>

      <div className="space-y-2">
        {docs.length === 0 && (
          <div className="rounded-3xl border border-dashed border-line bg-white p-10 text-center">
            <FileText className="mx-auto text-lav-600" size={30} />
            <p className="mt-3 font-semibold">No quotations or invoices yet</p>
            <p className="mt-1 text-sm text-muted">Fill in your billing details first, then make your first quotation.</p>
          </div>
        )}
        {docs.length > 0 && list.length === 0 && <p className="rounded-2xl bg-white p-6 text-center text-muted">Nothing here.</p>}
        {list.map(({ d, t }) => {
          const overdue = d.type === "invoice" && t.balance > 0 && d.status !== "cancelled" && d.dueDate && d.dueDate < today;
          return (
            <a key={d.id} href={`/admin/billing/${d.id}`} className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-2xl border border-line bg-white p-4 transition hover:border-ink">
              <span className="w-28 text-xs font-semibold uppercase tracking-[0.1em] text-muted">{docTitle(d.type, t.gstOn)}</span>
              <span className="min-w-[180px] flex-1">
                <span className="block font-semibold">{d.client.company || d.client.name || "No client yet"}</span>
                <span className="block text-sm text-muted">{d.number} · {d.date}</span>
              </span>
              {overdue && <span className="rounded-full bg-red-50 px-2.5 py-1 text-xs font-semibold text-red-700">{(() => { const n = Math.round((Date.parse(`${today}T00:00:00Z`) - Date.parse(`${d.dueDate}T00:00:00Z`)) / 864e5); return `Overdue ${n} day${n === 1 ? "" : "s"}`; })()}</span>}
              {d.type === "invoice" && (d.payReminders ?? []).length > 0 && t.balance > 0 && <span className="rounded-full bg-mist px-2.5 py-1 text-xs font-semibold text-muted">Reminded {(d.payReminders ?? []).length}×</span>}
              {d.recurringId && <span className="rounded-full bg-lav-100 px-2.5 py-1 text-xs font-semibold text-lav-700">Monthly</span>}
              {d.type === "quote" && d.acceptance && <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-800">Accepted online</span>}
              {d.type === "quote" && !d.acceptance && (d.changes ?? []).length > 0 && <span className="rounded-full bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-800">Changes asked</span>}
              {d.type === "quote" && !d.acceptance && !(d.changes ?? []).length && d.viewedAt && <span className="rounded-full bg-lav-100 px-2.5 py-1 text-xs font-semibold text-lav-700">Viewed</span>}
              <span className={`rounded-full px-3 py-1 text-xs font-semibold ${tone[d.status] ?? "bg-mist"}`}>{statusLabel[d.status]}</span>
              <span className="w-28 text-right font-semibold">{inr(t.total, 0)}</span>
            </a>
          );
        })}
      </div>
      </>}
    </div>
  );
}

function ProfileForm({ initial, canEdit, onSaved }: { initial: BillingProfile; canEdit: boolean; onSaved: (p: BillingProfile) => void }) {
  const [p, setP] = useState(initial);
  const [saving, setSaving] = useState(false);
  const [note, setNote] = useState("");
  const dirty = JSON.stringify(p) !== JSON.stringify(initial);
  const set = (patch: Partial<BillingProfile>) => setP((x) => ({ ...x, ...patch }));

  const save = async () => {
    setSaving(true);
    setNote("");
    try {
      const out = await api<BillingProfile>("/api/admin/billing/settings", { method: "PUT", body: JSON.stringify(p) });
      setP(out);
      onSaved(out);
      setNote("Saved");
    } catch (e) {
      setNote(e instanceof Error ? e.message : "Couldn't save.");
    } finally {
      setSaving(false);
    }
  };

  const text = (k: keyof BillingProfile, label: string, hint?: string, wide?: boolean) => (
    <label className={`block ${wide ? "md:col-span-2" : ""}`}>
      <span className="mb-1.5 block text-[13px] font-semibold">{label}</span>
      <input className="input" value={String(p[k] ?? "")} onChange={(e) => set({ [k]: e.target.value } as Partial<BillingProfile>)} />
      {hint && <span className="mt-1 block text-xs text-muted">{hint}</span>}
    </label>
  );
  const area = (k: keyof BillingProfile, label: string, hint?: string) => (
    <label className="block md:col-span-2">
      <span className="mb-1.5 block text-[13px] font-semibold">{label}</span>
      <textarea className="input min-h-[90px]" value={String(p[k] ?? "")} onChange={(e) => set({ [k]: e.target.value } as Partial<BillingProfile>)} />
      {hint && <span className="mt-1 block text-xs text-muted">{hint}</span>}
    </label>
  );
  const number = (k: keyof BillingProfile, label: string) => (
    <label className="block">
      <span className="mb-1.5 block text-[13px] font-semibold">{label}</span>
      <input className="input" type="number" min={0} value={Number(p[k]) || 0} onChange={(e) => set({ [k]: Number(e.target.value) || 0 } as Partial<BillingProfile>)} />
    </label>
  );

  return (
    <section className="rounded-3xl border border-line bg-white p-6">
      <h3 className="font-display text-lg font-semibold">Billing details</h3>
      <p className="mt-1 text-sm text-muted">Printed on every quotation and invoice. Only the GSTIN is shown on the website (in the footer). The rest stays private.{!canEdit && " Only the owner or an admin can change them."}</p>
      <fieldset disabled={!canEdit} className="mt-5 grid gap-5 disabled:opacity-70 md:grid-cols-2">
        {text("legalName", "Business name (as on GST)")}
        <label className="block">
          <span className="mb-1.5 block text-[13px] font-semibold">Your state</span>
          <select className="input" value={p.state} onChange={(e) => set({ state: e.target.value })}>
            {INDIAN_STATES.filter((s) => s !== "Outside India").map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
          <span className="mt-1 block text-xs text-muted">Clients in this state get CGST + SGST, others get IGST.</span>
        </label>
        {area("address", "Address", "One line per row")}
        {text("gstin", "GSTIN", p.gstin && !gstinCheckOk(p.gstin) ? "This GSTIN isn't right. It has 15 letters and numbers." : "Leave empty if you are not registered: then no GST is charged.")}
        {text("pan", "PAN (optional)")}
        {text("phone", "Phone")}
        {text("email", "Email")}
        {text("website", "Website")}
        <div className="md:col-span-2 mt-2 border-t border-line pt-5 text-sm font-semibold text-lav-700">Payment details (printed on invoices)</div>
        {text("bankName", "Bank name")}
        {text("accountName", "Account holder name")}
        {text("accountNumber", "Account number")}
        {text("ifsc", "IFSC")}
        {text("upi", "UPI ID", "e.g. spinex@okaxis. Clients on a phone get a Pay by UPI link.")}
        <div className="md:col-span-2 mt-2 border-t border-line pt-5 text-sm font-semibold text-lav-700">Defaults for new documents</div>
        <label className="block">
          <span className="mb-1.5 block text-[13px] font-semibold">Default GST rate</span>
          <select className="input" value={p.defaultGst} onChange={(e) => set({ defaultGst: Number(e.target.value) })}>{[0, 5, 12, 18, 28].map((r) => <option key={r} value={r}>{r}%</option>)}</select>
        </label>
        <label className="block">
          <span className="mb-1.5 block text-[13px] font-semibold">GST on Buy now prices</span>
          <select className="input" value={p.buyGst} onChange={(e) => set({ buyGst: e.target.value })}><option value="extra">Add GST on top of the price</option><option value="included">The price already includes GST</option></select>
          <span className="mt-1 block text-xs text-muted">Works once your GSTIN is saved. On top: a ₹9,999 product costs {inr(withGst(9999, { rate: p.defaultGst, extra: true }).total, 0)} at {p.defaultGst}%.</span>
        </label>
        {text("defaultSac", "Default SAC code", "998314 is commonly used for IT design and development services. Check with your CA.")}
        {number("quoteValidDays", "Quotation valid for (days)")}
        {number("invoiceDueDays", "Invoice due in (days)")}
        {text("quotePrefix", "Quotation number starts with", "e.g. QT gives QT/2026-27/001")}
        {text("invoicePrefix", "Invoice number starts with", "e.g. INV gives INV/2026-27/001")}
        {area("quoteTerms", "Quotation terms", "One per line")}
        {area("invoiceTerms", "Invoice terms", "One per line")}
        <div className="md:col-span-2 mt-2 border-t border-line pt-5">
          <p className="text-sm font-semibold text-lav-700">Signatures</p>
          <p className="mt-1 text-sm text-muted">Add up to 6 people. Ticked ones are shown on new quotations and invoices; you can change the choice on each document too. No image? A blank line is left for a pen signature.</p>
          <SignersEditor value={p.signers ?? []} onChange={(signers) => set({ signers })} />
        </div>
      </fieldset>
      {canEdit && (
        <div className="mt-6 flex items-center gap-3">
          <button onClick={save} disabled={!dirty || saving} className="btn-dark px-5 py-2.5 text-sm disabled:bg-line disabled:text-muted">{saving ? <Loader2 size={15} className="animate-spin" /> : <Save size={15} />} Save billing details</button>
          {note && <span className="text-sm text-muted">{note}</span>}
        </div>
      )}
    </section>
  );
}

function SignersEditor({ value, onChange }: { value: BillSigner[]; onChange: (v: BillSigner[]) => void }) {
  const upd = (i: number, patch: Partial<BillSigner>) => onChange(value.map((x, j) => (j === i ? { ...x, ...patch } : x)));
  const move = (i: number, d: -1 | 1) => {
    const j = i + d;
    if (j < 0 || j >= value.length) return;
    const next = [...value];
    [next[i], next[j]] = [next[j], next[i]];
    onChange(next);
  };
  return (
    <div className="mt-4 space-y-3">
      {value.map((sg, i) => (
        <div key={sg.id} className="rounded-2xl border border-line p-4">
          <div className="flex flex-wrap items-center gap-3">
            <label className="flex items-center gap-2 text-sm font-medium">
              <input type="checkbox" className="h-5 w-5 accent-lav-600" checked={sg.show} onChange={(e) => upd(i, { show: e.target.checked })} />
              Show by default
            </label>
            <span className="ml-auto flex gap-1">
              <button type="button" onClick={() => move(i, -1)} disabled={i === 0} aria-label="Move up" className="grid h-9 w-9 place-items-center rounded-lg text-muted hover:bg-mist disabled:opacity-30"><ArrowUp size={15} /></button>
              <button type="button" onClick={() => move(i, 1)} disabled={i === value.length - 1} aria-label="Move down" className="grid h-9 w-9 place-items-center rounded-lg text-muted hover:bg-mist disabled:opacity-30"><ArrowDown size={15} /></button>
              <button type="button" onClick={() => onChange(value.filter((_, j) => j !== i))} aria-label="Remove" className="grid h-9 w-9 place-items-center rounded-lg text-muted hover:bg-red-50 hover:text-red-600"><Trash2 size={15} /></button>
            </span>
          </div>
          <div className="mt-3 grid gap-4 md:grid-cols-2">
            <label className="block"><span className="mb-1.5 block text-[13px] font-semibold">Name</span><input className="input" value={sg.name} onChange={(e) => upd(i, { name: e.target.value })} /></label>
            <label className="block"><span className="mb-1.5 block text-[13px] font-semibold">Title</span><input className="input" value={sg.title} onChange={(e) => upd(i, { title: e.target.value })} placeholder="e.g. Founder" /></label>
            <div className="md:col-span-2">
              <span className="mb-1.5 block text-[13px] font-semibold">Signature image (optional)</span>
              <ImageField id={`signer-${sg.id}`} value={sg.image} onChange={(v) => upd(i, { image: v })} />
              <span className="mt-1 block text-xs text-muted">Sign on white paper, take a photo, and upload it. A PNG with a transparent background looks best.</span>
            </div>
          </div>
        </div>
      ))}
      {value.length < 6 && (
        <button type="button" onClick={() => onChange([...value, { id: `s${Date.now().toString(36)}`, name: "", title: "", image: "", show: true }])} className="flex w-full items-center justify-center gap-2 rounded-2xl border border-dashed border-lav-300 py-3.5 font-semibold text-lav-700 hover:bg-lav-100"><Plus size={17} /> Add person</button>
      )}
    </div>
  );
}
