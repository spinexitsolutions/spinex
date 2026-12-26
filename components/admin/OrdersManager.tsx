"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AlertTriangle, Check, Copy, Download, ExternalLink, FileArchive, FileText, Loader2, Mail, RefreshCw, RotateCcw, Save, Search, Send, ShoppingBag, Trash2, Upload } from "lucide-react";
import WhatsAppIcon from "../WhatsAppIcon";
import { inr } from "@/lib/billing";
import { DEFAULT_ORDER_EMAIL, MAX_ORDER_FILE, ORDER_VARS, SAMPLE_LOGIN, SAMPLE_VARS, fileSize, renderOrderEmail, type OrderEmailDoc, type OrderEmailText } from "@/lib/order-email";
import type { OrderRow } from "@/lib/product-orders";
import Modal from "./Modal";
import { ask, notify, notifyError } from "./toast";
import { Avatar, FilterChips, Panel, StatCards, ToggleRow, iconBtn, listCard, listHead, listRow, searchBox, softBtn } from "./ui";

export type Row = Omit<OrderRow, "createdAt" | "paidAt" | "emailedAt" | "lastDownloadAt"> & { createdAt: string; paidAt: string | null; emailedAt: string | null; lastDownloadAt: string | null };
type Pay = { id: string; status: string; amount: number; method: string; email: string; contact: string; at: string; via: string; reference: string; fee: number; tax: number; refunded: number; error: string };
type Emails = { emails: Record<string, OrderEmailDoc>; products: { id: string; name: string; sold: boolean }[] };

export async function api<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, { cache: "no-store", ...init, headers: { "content-type": "application/json" } });
  if (res.status === 401) {
    window.location.href = "/admin/login";
    throw new Error("Please log in again.");
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || "Something went wrong. Try again.");
  return data as T;
}
export const errText = (e: unknown) => (e instanceof Error ? e.message : "Please try again.");
export const when = (d: string | null) => (d ? new Date(d).toLocaleString("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" }) : "");
export const METHOD: Record<string, string> = { upi: "UPI", card: "Card", netbanking: "Netbanking", wallet: "Wallet", emi: "EMI", paylater: "Pay later" };
const TONE = { paid: ["Paid", "bg-emerald-50 text-emerald-700"], processing: ["Finishing", "bg-lav-100 text-lav-700"], unpaid: ["Not paid", "bg-amber-50 text-amber-800"] } as const;
export const wa = (phone: string, text: string) => `https://wa.me/${phone.replace(/\D/g, "").replace(/^(\d{10})$/, "91$1")}?text=${encodeURIComponent(text)}`;

export function saveCsv(name: string, rows: unknown[][]) {
  const cell = (v: unknown) => { const t = String(v ?? ""); return `"${(/^[=+\-@]/.test(t) ? `'${t}` : t).replace(/"/g, '""')}"`; };
  const url = URL.createObjectURL(new Blob(["\ufeff" + rows.map((r) => r.map(cell).join(",")).join("\r\n")], { type: "text/csv" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// Money → Online orders: who bought with Buy now, every payment detail, and the email and file they get.
export default function OrdersManager({ readOnly }: { readOnly: boolean }) {
  const [tab, setTab] = useState<"orders" | "email">("orders");
  return (
    <div className="space-y-5">
      <div className="flex w-fit gap-0.5 rounded-full bg-ink/[0.045] p-1" role="tablist" aria-label="Online orders">
        {([["orders", "Orders"], ["email", "Email and downloads"]] as const).map(([id, label]) => (
          <button key={id} type="button" role="tab" aria-selected={tab === id} onClick={() => setTab(id)} className={`rounded-full px-4 py-2 text-[13px] font-semibold transition ${tab === id ? "bg-white text-ink shadow-[0_1px_3px_rgba(20,16,40,0.12)]" : "text-ink/55 hover:text-ink"}`}>{label}</button>
        ))}
      </div>
      {tab === "orders" ? <Orders readOnly={readOnly} /> : <EmailEditor readOnly={readOnly} />}
    </div>
  );
}

function Orders({ readOnly }: { readOnly: boolean }) {
  const [list, setList] = useState<Row[] | null>(null);
  const [show, setShow] = useState<"paid" | "unpaid" | "coupon" | "all">("paid");
  const [q, setQ] = useState("");
  const [openId, setOpenId] = useState("");
  const load = useCallback(() => api<Row[]>("/api/admin/orders").then(setList).catch((e) => { setList((x) => x ?? []); notifyError("Couldn't load orders", errText(e)); }), []);
  useEffect(() => { void load(); }, [load]);
  if (!list) return <div className="grid place-items-center py-16 text-muted"><Loader2 className="animate-spin" /></div>;

  const paid = list.filter((o) => o.status !== "unpaid");
  const unpaid = list.filter((o) => o.status === "unpaid");
  const month = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" }).slice(0, 7);
  const thisMonth = paid.filter((o) => new Date(o.paidAt ?? o.createdAt).toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" }).startsWith(month));
  const sum = (x: Row[]) => x.reduce((s, o) => s + o.amount, 0);
  const base = show === "paid" ? paid : show === "unpaid" ? unpaid : show === "coupon" ? list.filter((o) => o.coupon) : list;
  const rows = base.filter((o) => !q || [o.name, o.email, o.phone, o.product, o.coupon, o.paymentId, o.invoiceNumber, o.id].join(" ").toLowerCase().includes(q.toLowerCase()));
  const open = list.find((o) => o.id === openId);

  const csv = () => {
    const head = ["Date", "Status", "Product", "Plan", "Amount", "GST inside", "Coupon", "Discount", "Name", "Mobile", "Email", "Company", "GSTIN", "Method", "Payment ID", "Order ID", "Invoice"];
    const body = rows.map((o) => [when(o.paidAt ?? o.createdAt), TONE[o.status][0], o.product, o.option, o.amount, o.gst || "", o.coupon, o.off || "", o.name, o.phone, o.email, o.company, o.gstin, METHOD[o.method] ?? o.method, o.paymentId, o.id, o.invoiceNumber]);
    saveCsv("online-orders.csv", [head, ...body]);
  };

  return (
    <>
      <StatCards items={[
        { label: "Received in all", value: inr(sum(paid), 0), sub: `${paid.length} order${paid.length === 1 ? "" : "s"}` },
        { label: "This month", value: inr(sum(thisMonth), 0), sub: `${thisMonth.length} order${thisMonth.length === 1 ? "" : "s"}`, tone: thisMonth.length ? "up" : undefined },
        { label: "With a coupon", value: paid.filter((o) => o.coupon).length, sub: `${inr(paid.reduce((s, o) => s + o.off, 0), 0)} discount given`, onClick: () => setShow("coupon") },
        { label: "Didn't finish paying", value: unpaid.length, sub: "worth a call", onClick: () => setShow("unpaid") },
      ]} />
      <section className={listCard}>
        <div className="flex flex-wrap items-center gap-2.5 p-4">
          <FilterChips label="Orders" value={show} onChange={setShow} items={[{ id: "paid", label: "Paid", count: paid.length }, { id: "unpaid", label: "Not paid", count: unpaid.length }, { id: "coupon", label: "With coupon", count: list.filter((o) => o.coupon).length }, { id: "all", label: "All", count: list.length }]} />
          <label className={`${searchBox} ml-auto`}><Search size={14} className="text-muted" /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Name, email, coupon, payment ID" aria-label="Search orders" className="w-full bg-transparent text-[13px] outline-none" /></label>
          <button type="button" onClick={csv} disabled={!rows.length} className={`${softBtn} disabled:opacity-50`}><Download size={13} /> Excel</button>
          <button type="button" onClick={() => void load()} className={iconBtn} aria-label="Refresh" title="Refresh"><RefreshCw size={15} /></button>
        </div>
        <div className={`${listHead} grid-cols-[1.4fr_1.3fr_0.8fr_0.8fr_1fr_0.8fr] gap-4 px-5 py-2.5 lg:grid`}><span>Buyer</span><span>Product</span><span>Amount</span><span>Coupon</span><span>Email</span><span>Status</span></div>
        {rows.length === 0 ? (
          <div className="border-t border-ink/[0.06] px-6 py-14 text-center">
            <span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-lav-100 text-lav-700"><ShoppingBag size={22} /></span>
            <p className="mt-3 font-semibold">{q ? "Nothing matches your search" : show === "unpaid" ? "Nobody left a payment halfway" : show === "coupon" ? "No order with a coupon yet" : "No online orders yet"}</p>
            {!q && show !== "unpaid" && <p className="mt-1 text-sm text-muted">When someone pays with Buy now, the order shows here with all its details.</p>}
          </div>
        ) : rows.map((o) => (
          <button key={o.id} type="button" onClick={() => setOpenId(o.id)} className={`${listRow} grid w-full items-center gap-x-4 gap-y-1.5 px-5 py-3.5 text-left lg:grid-cols-[1.4fr_1.3fr_0.8fr_0.8fr_1fr_0.8fr]`}>
            <span className="flex min-w-0 items-center gap-3"><Avatar name={o.name} /><span className="min-w-0"><span className="block truncate text-[13.5px] font-semibold">{o.name || "No name"}</span><span className="block truncate text-[12px] text-muted">{o.phone || o.email}</span></span></span>
            <span className="min-w-0 text-[13px]"><span className="block truncate">{o.product}</span><span className="block text-[12px] text-muted">{when(o.paidAt ?? o.createdAt)}</span></span>
            <span className="text-[14px] font-semibold tabular-nums">{inr(o.amount, 0)}{o.method && <span className="block text-[12px] font-normal text-muted">{METHOD[o.method] ?? o.method}</span>}</span>
            <span className="text-[12.5px]">{o.coupon ? <><span className="rounded-md bg-lav-100/60 px-2 py-0.5 font-mono font-semibold text-lav-700">{o.coupon}</span><span className="mt-0.5 block text-muted">{inr(o.off, 0)} off</span></> : <span className="text-muted">None</span>}</span>
            <span className="text-[12.5px]">{o.status === "unpaid" ? <span className="text-muted">After payment</span> : o.emailError ? <span className="flex items-center gap-1.5 font-medium text-red-600"><AlertTriangle size={13} /> Not sent</span> : o.emailedAt ? <span className="flex items-center gap-1.5 text-emerald-700"><Check size={13} /> Sent{o.downloads > 0 ? `, ${o.downloads} download${o.downloads === 1 ? "" : "s"}` : ""}</span> : <span className="text-muted">Not yet</span>}</span>
            <span><span className={`inline-block rounded-full px-2.5 py-1 text-[11.5px] font-semibold ${TONE[o.status][1]}`}>{TONE[o.status][0]}</span></span>
          </button>
        ))}
      </section>
      <Modal open={!!open} side title={open ? `${open.product}` : ""} onClose={() => setOpenId("")}>
        {open && <OrderDetail key={open.id} o={open} readOnly={readOnly} reload={load} />}
      </Modal>
    </>
  );
}

export function OrderDetail({ o, readOnly, reload }: { o: Row; readOnly: boolean; reload: () => Promise<unknown> }) {
  const [pays, setPays] = useState<Pay[] | null>(null);
  const [payError, setPayError] = useState("");
  const [to, setTo] = useState(o.email);
  const [busy, setBusy] = useState("");
  const loadPays = useCallback(() => api<Pay[]>(`/api/admin/orders/${o.id}`).then((x) => { setPays(x); setPayError(""); }).catch((e) => { setPays([]); setPayError(errText(e)); }), [o.id]);
  useEffect(() => { void loadPays(); }, [loadPays]);
  const act = async (name: string, body: object, done: (d: { found?: boolean }) => string) => {
    setBusy(name);
    try {
      const d = await api<{ found?: boolean }>(`/api/admin/orders/${o.id}`, { method: "POST", body: JSON.stringify({ action: name, ...body }) });
      notify({ kind: "success", title: done(d) });
      await Promise.all([reload(), loadPays()]);
    } catch (e) {
      notifyError("That didn't work", errText(e));
      await reload();
    }
    setBusy("");
  };
  const copy = (t: string) => navigator.clipboard.writeText(t).then(() => notify({ kind: "success", title: "Copied", text: t }), () => notifyError("Couldn't copy"));
  const first = o.name.split(" ")[0] || "there";
  const refunded = pays?.reduce((s, p) => s + p.refunded, 0) ?? 0;

  return (
    <div className="space-y-5 text-[13.5px]" data-admin-panel>
      <div className="rounded-2xl bg-gradient-to-br from-lav-100/80 to-lav-100/30 p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div><p className="font-display text-[30px] font-semibold leading-none tracking-tight">{inr(o.amount, o.amount % 1 ? 2 : 0)}</p><p className="mt-2 text-muted">{o.option}{o.coupon && <> · <b className="text-lav-700">{o.coupon}</b> took off {inr(o.off, 0)}</>}</p></div>
          <span className={`rounded-full px-3 py-1 text-[12px] font-semibold ${TONE[o.status][1]}`}>{TONE[o.status][0]}</span>
        </div>
        {refunded > 0 && <p className="mt-3 font-medium text-red-700">{inr(refunded)} refunded in Razorpay</p>}
      </div>

      <Block title="Buyer" action={o.phone ? <a href={wa(o.phone, o.status === "unpaid" ? `Hi ${first}, you were buying ${o.product} on our website but the payment didn't go through. Can I help you with it?` : `Hi ${first}, thank you for buying ${o.product}!`)} target="_blank" rel="noreferrer" className={softBtn}><WhatsAppIcon size={13} /> WhatsApp</a> : undefined}>
        <R k="Name" v={o.name} /><R k="Mobile" v={o.phone} /><R k="Email" v={o.email} /><R k="Company" v={o.company} /><R k="GSTIN" v={o.gstin} />
      </Block>

      <Block title="Payment" action={<a href={o.paymentId ? `https://dashboard.razorpay.com/app/payments/${o.paymentId}` : `https://dashboard.razorpay.com/app/orders/${o.id}`} target="_blank" rel="noreferrer" className={softBtn}><ExternalLink size={13} /> Razorpay</a>}>
        {o.gst > 0 && <><R k="Price before GST" v={inr(o.amount - o.gst)} /><R k={`GST ${o.gstRate}%`} v={inr(o.gst)} /></>}
        <R k="Started" v={when(o.createdAt)} /><R k="Paid" v={when(o.paidAt)} /><R k="Payment ID" v={o.paymentId} copy={copy} /><R k="Order ID" v={o.id} copy={copy} />
        {pays === null ? <p className="flex items-center gap-2 py-2 text-muted"><Loader2 size={14} className="animate-spin" /> Getting details from Razorpay</p> : payError ? <p className="py-2 text-red-600">{payError}</p> : pays.length === 0 ? <p className="py-2 text-muted">The buyer opened the payment window but didn&apos;t try to pay.</p> : pays.map((p) => (
          <div key={p.id} className="mt-2.5 rounded-xl bg-ink/[0.025] px-3.5 py-3">
            <p className="flex justify-between gap-3 font-semibold"><span>{METHOD[p.method] ?? p.method}{p.via && <span className="font-normal text-muted"> · {p.via}</span>}</span><span className={p.status === "captured" ? "text-emerald-700" : p.status === "failed" ? "text-red-600" : "text-amber-700"}>{p.status === "captured" ? "Received" : p.status === "failed" ? "Failed" : p.status === "refunded" ? "Refunded" : "Waiting"}</span></p>
            <p className="mt-1 text-[12.5px] text-muted">{[when(p.at), p.reference && `Bank ref ${p.reference}`, p.fee > 0 && `Razorpay fee ${inr(p.fee)}`, p.fee > 0 && `you get ${inr(p.amount - p.fee)}`].filter(Boolean).join(" · ")}</p>
            {p.error && p.status === "failed" && <p className="mt-1 text-[12.5px] text-red-600">{p.error}</p>}
          </div>
        ))}
        {o.status !== "paid" && !readOnly && <button type="button" disabled={!!busy} onClick={() => void act("check", {}, (d) => (d.found ? "Payment found. The order is complete." : "Razorpay has no payment for this order yet."))} className={`${softBtn} mt-3`}>{busy === "check" ? <Loader2 size={13} className="animate-spin" /> : <RefreshCw size={13} />} Check for a payment</button>}
      </Block>

      {o.status === "paid" && (
        <Block title="Email and download">
          <R k="Email" v={o.emailError ? `Not sent: ${o.emailError}` : o.emailedAt ? `Sent to ${o.emailedTo}, ${when(o.emailedAt)}` : "Not sent yet"} bad={!!o.emailError} />
          <R k="Login given" v={o.key} />
          <R k="Downloads" v={o.downloads ? `${o.downloads}, last ${when(o.lastDownloadAt)}` : "None yet"} />
          {!readOnly && (
            <>
              <div className="mt-3 flex gap-2"><input className="input" type="email" value={to} onChange={(e) => setTo(e.target.value)} aria-label="Send to" /><button type="button" disabled={!!busy || !to} onClick={() => void act("email", { email: to }, () => `Email sent to ${to}`)} className={`${softBtn} h-auto`}>{busy === "email" ? <Loader2 size={13} className="animate-spin" /> : <Send size={13} />} Send again</button></div>
              <button type="button" disabled={!!busy} onClick={async () => { if (o.downloadOff || (await ask("Turn off this buyer's download? Use this after a refund.", { ok: "Turn off", danger: true }))) void act("download", { off: !o.downloadOff }, () => (o.downloadOff ? "Download is on again" : "Download turned off")); }} className={`mt-3 text-[13px] font-semibold ${o.downloadOff ? "text-lav-700" : "text-red-600"} hover:underline`}>{o.downloadOff ? "Turn the download on again" : "Turn off the download"}</button>
            </>
          )}
        </Block>
      )}
      <div className="grid gap-2 sm:grid-cols-2">
        {o.invoiceId && <a href={`/admin/billing/${o.invoiceId}`} className="btn-dark justify-center">Open invoice</a>}
        {o.clientId && <a href={`/admin/clients/${o.clientId}`} className="btn-ghost justify-center">Buyer&apos;s account</a>}
      </div>
    </div>
  );
}

export function Block({ title, action, children }: { title: string; action?: React.ReactNode; children: React.ReactNode }) {
  return <section className="rounded-2xl p-4 shadow-[inset_0_0_0_1px_rgba(20,16,40,0.08)]"><div className="mb-2 flex min-h-9 items-center justify-between gap-3"><h3 className="text-[14px] font-semibold">{title}</h3>{action}</div>{children}</section>;
}
export function R({ k, v, copy, bad }: { k: string; v: string; copy?: (t: string) => void; bad?: boolean }) {
  if (!v) return null;
  return <p className="flex items-start justify-between gap-5 py-1.5"><span className="shrink-0 text-muted">{k}</span><span className={`min-w-0 break-words text-right font-medium ${bad ? "text-red-600" : ""}`}>{v}{copy && <button type="button" onClick={() => copy(v)} aria-label={`Copy ${k}`} className="ml-1.5 inline-block align-[-2px] text-muted hover:text-ink"><Copy size={13} /></button>}</span></p>;
}

// The email after payment: one common text, and for each product its download and (if wanted) its own text.
function EmailEditor({ readOnly }: { readOnly: boolean }) {
  const [data, setData] = useState<Emails | null>(null);
  const [id, setId] = useState("default");
  const [d, setD] = useState<OrderEmailDoc | null>(null);
  const [saved, setSaved] = useState("");
  const [busy, setBusy] = useState("");
  const [pct, setPct] = useState(-1);
  const [keysText, setKeysText] = useState("");
  const [keysEdited, setKeysEdited] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  const body = useRef<HTMLTextAreaElement>(null);

  const docOf = useCallback((x: Emails, pid: string): OrderEmailDoc => x.emails[pid] ?? { ...x.emails.default, id: pid, custom: false, link: "", files: [], access: "", keysOn: false, keys: [], attachPdf: true }, []);
  const show = useCallback((x: Emails, pid: string) => { const doc = docOf(x, pid); setId(pid); setD(doc); setSaved(JSON.stringify(doc)); setKeysText(doc.keys.join("\n")); setKeysEdited(false); }, [docOf]);
  useEffect(() => { api<Emails>("/api/admin/order-emails").then((x) => { setData(x); show(x, "default"); }).catch((e) => notifyError("Couldn't load the email", errText(e))); }, [show]);

  const common = data?.emails.default;
  const isDefault = id === "default";
  const text: OrderEmailText | undefined = d && common ? (isDefault || d.custom ? d : common) : undefined;
  const name = data?.products.find((p) => p.id === id)?.name;
  const extras = useMemo(() => {
    const files = d && !isDefault ? [...d.files.map((f) => ({ name: f.name, note: fileSize(f.size), url: "#" })), ...(d.link ? [{ name: d.files.length ? "More files" : "Source code", note: "opens a link", url: "#" }] : [])]
      : [{ name: "source-code.zip", note: "48 MB", url: "#" }, { name: "Setup guide.pdf", note: "2.1 MB", url: "#" }];
    const login = !d || isDefault ? "" : [d.access, d.keysOn ? keysText.split("\n").map((x) => x.trim()).find(Boolean) || SAMPLE_LOGIN : ""].filter(Boolean).join("\n\n");
    return { invoiceUrl: "#", items: files, login, accountUrl: "#" };
  }, [d, isDefault, keysText]);
  const hasDownload = extras.items.length > 0;
  const preview = useMemo(() => (text ? renderOrderEmail(text, { ...SAMPLE_VARS, ...(name ? { product: name } : {}) }, extras) : null), [text, name, extras]);
  if (!data || !d || !text || !preview) return <div className="grid place-items-center py-16 text-muted"><Loader2 className="animate-spin" /></div>;
  const dirty = JSON.stringify(d) !== saved || keysEdited;
  const set = (p: Partial<OrderEmailDoc>) => setD((x) => (x ? { ...x, ...p } : x));

  const put = (doc: OrderEmailDoc) => { const next = { ...data, emails: { ...data.emails, [doc.id]: doc } }; setData(next); return next; };
  const pick = async (pid: string) => {
    if (pid === id || pct >= 0) return;
    if (dirty && !(await ask("Leave without saving your changes?", { ok: "Leave", danger: true }))) return;
    show(data, pid);
  };
  const save = async () => {
    setBusy("save");
    try {
      const doc = await api<OrderEmailDoc>(`/api/admin/order-emails/${encodeURIComponent(id)}`, { method: "PUT", body: JSON.stringify({ ...d, keys: keysEdited ? keysText.split("\n") : undefined }) });
      show(put(doc), id);
      notify({ kind: "success", title: "Saved" });
    } catch (e) {
      notifyError("Couldn't save", errText(e));
    }
    setBusy("");
  };
  const test = async () => {
    setBusy("test");
    try {
      const r = await api<{ to: string }>("/api/admin/order-emails/test", { method: "POST", body: JSON.stringify({ id }) });
      notify({ kind: "success", title: "Test email sent", text: r.to });
    } catch (e) {
      notifyError("Couldn't send the test", errText(e));
    }
    setBusy("");
  };
  const upload = (f: File) => {
    if (f.size > MAX_ORDER_FILE) return notifyError("The file is bigger than 1 GB", "Put it on Google Drive and paste the link instead.");
    setPct(0);
    const xhr = new XMLHttpRequest();
    xhr.open("POST", `/api/admin/order-emails/${encodeURIComponent(id)}/file`);
    xhr.setRequestHeader("content-type", "application/octet-stream");
    xhr.setRequestHeader("x-name", encodeURIComponent(f.name));
    xhr.upload.onprogress = (e) => { if (e.lengthComputable) setPct(Math.round((e.loaded / e.total) * 100)); };
    xhr.onload = () => {
      setPct(-1);
      let r: OrderEmailDoc & { error?: string } = {} as never;
      try { r = JSON.parse(xhr.responseText); } catch { /* handled below */ }
      if (xhr.status !== 200) return notifyError("The upload failed", r.error || "Please try again.");
      put(r);
      // Keep text typed since the last save; only the file changed.
      set({ files: r.files });
      setSaved((s) => JSON.stringify({ ...JSON.parse(s), files: r.files }));
      notify({ kind: "success", title: "File uploaded", text: f.name });
    };
    xhr.onerror = () => { setPct(-1); notifyError("The upload stopped", "Check your internet and try again."); };
    xhr.send(f);
  };
  const removeFile = async (fileId: string, fileName: string) => {
    if (!(await ask(`Remove ${fileName}? People who already bought won't be able to download it either.`, { ok: "Remove", danger: true }))) return;
    try {
      const r = await api<OrderEmailDoc>(`/api/admin/order-emails/${encodeURIComponent(id)}/file?f=${fileId}`, { method: "DELETE" });
      put(r);
      set({ files: r.files });
      setSaved((s) => JSON.stringify({ ...JSON.parse(s), files: r.files }));
    } catch (e) {
      notifyError("Couldn't remove it", errText(e));
    }
  };
  const insert = (v: string) => {
    const el = body.current;
    const at = el?.selectionStart ?? text.body.length;
    set({ body: `${text.body.slice(0, at)}{${v}}${text.body.slice(el?.selectionEnd ?? at)}` });
    requestAnimationFrame(() => { el?.focus(); el?.setSelectionRange(at + v.length + 2, at + v.length + 2); });
  };
  const editable = isDefault || d.custom;

  return (
    <div className="grid items-start gap-5 lg:grid-cols-[230px_minmax(0,1fr)]">
      <nav className={`${listCard} p-2 lg:sticky lg:top-24`} aria-label="Order emails">
        <Pick on={isDefault} onClick={() => void pick("default")} title="Common email" sub="Used for every product" icon={<Mail size={15} />} />
        <p className="px-3 pb-1 pt-3 text-[11px] font-semibold uppercase tracking-[0.08em] text-muted/80">Products</p>
        <div className="max-h-[52vh] overflow-y-auto">
          {data.products.map((p) => {
            const e = data.emails[p.id];
            const ready = !!(e?.files.length || e?.link);
            return <Pick key={p.id} on={id === p.id} onClick={() => void pick(p.id)} title={p.name} sub={ready ? `${e!.files.length + (e!.link ? 1 : 0)} file${e!.files.length + (e!.link ? 1 : 0) === 1 ? "" : "s"} ready` : p.sold ? "No download yet" : "Not sold online"} warn={p.sold && !ready} icon={<FileArchive size={15} />} />;
          })}
        </div>
      </nav>

      <div className="grid items-start gap-5 2xl:grid-cols-[minmax(0,1fr)_minmax(0,0.92fr)]">
        <div className="space-y-5" data-admin-panel>
          {!isDefault && (
            <>
            <Panel title="Files buyers get" note={`Source code, PDF guides, anything. Everyone who buys ${name} gets these by email right after paying.`}>
              <input ref={file} type="file" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) upload(f); }} />
              {d.files.length > 0 && (
                <ul className="mb-3 space-y-2">
                  {d.files.map((f) => {
                    const pdf = /\.pdf$/i.test(f.name);
                    return <li key={f.id} className="flex items-center gap-3 rounded-2xl px-3.5 py-2.5 shadow-[inset_0_0_0_1px_rgba(20,16,40,0.09)]"><span className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl ${pdf ? "bg-red-50 text-red-600" : "bg-lav-100 text-lav-700"}`}>{pdf ? <FileText size={17} /> : <FileArchive size={17} />}</span><span className="min-w-0 flex-1"><span className="block truncate text-[13.5px] font-semibold">{f.name}</span><span className="block text-[12px] text-muted">{fileSize(f.size)}</span></span>{!readOnly && <button type="button" onClick={() => void removeFile(f.id, f.name)} className="grid h-9 w-9 place-items-center rounded-full text-muted hover:bg-red-50 hover:text-red-600" aria-label={`Remove ${f.name}`}><Trash2 size={15} /></button>}</li>;
                  })}
                </ul>
              )}
              {pct >= 0 ? (
                <div role="status"><p className="flex justify-between text-[13px] font-medium"><span>Uploading. Keep this page open.</span><span className="tabular-nums">{pct}%</span></p><div className="mt-2 h-2 overflow-hidden rounded-full bg-ink/[0.07]"><div className="h-full rounded-full bg-lav-600 transition-[width]" style={{ width: `${pct}%` }} /></div></div>
              ) : (
                <button type="button" disabled={readOnly} onClick={() => file.current?.click()} onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); const f = e.dataTransfer.files[0]; if (f && !readOnly) upload(f); }} className={`flex w-full items-center justify-center gap-3 rounded-2xl border border-dashed border-lav-300 bg-lav-100/25 px-4 text-center transition hover:bg-lav-100/50 ${d.files.length ? "py-3.5" : "flex-col py-8"}`}><Upload size={18} className="text-lav-700" /><span className="text-[13.5px] font-semibold">{d.files.length ? "Add another file" : "Upload the source code ZIP or a PDF guide"}</span>{!d.files.length && <span className="text-[12px] text-muted">Click or drop it here, up to 1 GB each</span>}</button>
              )}
              <div className="-mx-2 mt-3"><ToggleRow on={d.attachPdf} disabled={readOnly} onChange={(v) => set({ attachPdf: v })} title="Attach PDFs to the email" note="Up to 10 MB in all. ZIP files always go as a private download link, because Gmail blocks code inside attachments." /></div>
              <label className="mt-3 block"><span className="block text-[13px] font-semibold">Or a link</span><span className="block text-[12px] text-muted">Google Drive, GitHub or Dropbox. On Drive, set it to “Anyone with the link”.</span><input className="input mt-1.5" type="url" disabled={readOnly} value={d.link} onChange={(e) => set({ link: e.target.value })} placeholder="https://drive.google.com/…" /></label>
            </Panel>
            <Panel title="Login details" note="Sent in the email and shown in the buyer's account. Leave empty when the product has no login.">
              <label className="block"><span className="block text-[13px] font-semibold">Same for every buyer</span><span className="block text-[12px] text-muted">For example the first admin login after installing.</span><textarea className="input mt-1.5 min-h-[84px]" disabled={readOnly} value={d.access} onChange={(e) => set({ access: e.target.value })} placeholder={"Admin panel: yourdomain.com/admin\nLogin: admin@example.com\nPassword: change it after the first login"} /></label>
              <div className="-mx-2 mt-3"><ToggleRow on={d.keysOn} disabled={readOnly} onChange={(v) => set({ keysOn: v })} title="Give each buyer a different login or licence key" note="Add ready accounts below. Each buyer gets the next one, and nobody gets the same one twice." /></div>
              {d.keysOn && <label className="mt-2 block"><span className="flex justify-between gap-3 text-[13px] font-semibold"><span>One per line</span><span className={keysText.split("\n").filter((x) => x.trim()).length < 3 ? "text-red-600" : "text-muted"}>{keysText.split("\n").filter((x) => x.trim()).length} left</span></span><textarea className="input mt-1.5 min-h-[120px] font-mono text-[13px]" disabled={readOnly} value={keysText} onChange={(e) => { setKeysText(e.target.value); setKeysEdited(true); }} placeholder={"user1@panel.com / password1\nuser2@panel.com / password2"} /><span className="mt-1 block text-[12px] text-muted">We email you when fewer than 3 are left.</span></label>}
            </Panel>
            </>
          )}

          <Panel title={isDefault ? "Email after payment" : "Email text"} note={isDefault ? "Every buyer gets this right after paying." : "Use the common email, or write a special one for this product."} bodyClass="p-5 sm:p-6 space-y-5">
            {!isDefault && <div className="-mx-2"><ToggleRow on={d.custom} disabled={readOnly} onChange={(v) => set(v && common ? { custom: true, ...(data.emails[id]?.custom ? {} : { subject: common.subject, heading: common.heading, body: common.body, downloadLabel: common.downloadLabel, showSummary: common.showSummary, showInvoice: common.showInvoice, showAccount: common.showAccount, footer: common.footer }) } : { custom: v })} title="Write a special email for this product" note={d.custom ? undefined : "Off: the common email is sent."} /></div>}
            {editable && (
              <fieldset disabled={readOnly} className="space-y-4">
                <label className="block"><span className="mb-1.5 block text-[13px] font-semibold">Subject</span><input className="input" value={text.subject} onChange={(e) => set({ subject: e.target.value })} /></label>
                <label className="block"><span className="mb-1.5 block text-[13px] font-semibold">Big heading</span><input className="input" value={text.heading} onChange={(e) => set({ heading: e.target.value })} /></label>
                <div>
                  <label htmlFor="order-email-body" className="mb-1.5 block text-[13px] font-semibold">Message</label>
                  <textarea id="order-email-body" ref={body} className="input min-h-[230px] resize-y leading-relaxed" value={text.body} onChange={(e) => set({ body: e.target.value })} />
                  <p className="mb-1.5 mt-2 text-[12px] text-muted">Click to add the buyer&apos;s details. **Two stars** make text bold.</p>
                  <div className="flex flex-wrap gap-1.5">{ORDER_VARS.map(([k, label]) => <button key={k} type="button" title={`{${k}}`} onClick={() => insert(k)} className="h-7 rounded-full bg-lav-100/60 px-2.5 text-[12px] font-medium text-lav-700 hover:bg-lav-100">{label}</button>)}</div>
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <label className="block"><span className="mb-1.5 block text-[13px] font-semibold">Download button</span><input className="input" value={text.downloadLabel} onChange={(e) => set({ downloadLabel: e.target.value })} /></label>
                  <label className="block"><span className="mb-1.5 block text-[13px] font-semibold">Small text at the bottom</span><textarea className="input min-h-[46px]" rows={2} value={text.footer} onChange={(e) => set({ footer: e.target.value })} /></label>
                </div>
                <div className="-mx-2"><ToggleRow on={text.showInvoice} onChange={(v) => set({ showInvoice: v })} title="Show the View invoice button" /><ToggleRow on={text.showAccount} onChange={(v) => set({ showAccount: v })} title="Show the account box" note="Every buyer gets an account on our website by itself" /><ToggleRow on={text.showSummary} onChange={(v) => set({ showSummary: v })} title="Show the order details table" note="Product, amount, coupon, invoice and payment ID" /></div>
              </fieldset>
            )}
          </Panel>

          {!readOnly && (
            <div className="sticky bottom-4 z-10 flex flex-wrap items-center gap-2 rounded-full bg-white/95 p-2 pl-5 shadow-[0_0_0_1px_rgba(20,16,40,0.06),0_18px_40px_-18px_rgba(30,20,70,0.35)] backdrop-blur-xl">
              <span className="mr-auto text-[13px] text-muted">{dirty ? "Changes not saved" : "All saved"}</span>
              {editable && <button type="button" onClick={async () => { if (await ask("Put the original text back?", { ok: "Put back" })) set(DEFAULT_ORDER_EMAIL); }} className={softBtn}><RotateCcw size={13} /> Original text</button>}
              <button type="button" disabled={!!busy || dirty} title={dirty ? "Save first" : undefined} onClick={() => void test()} className={`${softBtn} disabled:opacity-50`}>{busy === "test" ? <Loader2 size={13} className="animate-spin" /> : <Send size={13} />} Send me a test</button>
              <button type="button" disabled={!!busy || !dirty} onClick={() => void save()} className="btn-dark disabled:opacity-50">{busy === "save" ? <Loader2 size={15} className="animate-spin" /> : <Save size={15} />} Save</button>
            </div>
          )}
        </div>

        <section className={`${listCard} 2xl:sticky 2xl:top-24`}>
          <div className="border-b border-ink/[0.06] px-5 py-3.5"><p className="text-[12px] text-muted">Preview with sample details</p><p className="mt-0.5 truncate text-[14px] font-semibold">{preview.subject}</p></div>
          {!hasDownload && <p className="flex items-start gap-2 bg-amber-50 px-5 py-2.5 text-[12.5px] text-amber-800"><AlertTriangle size={14} className="mt-0.5 shrink-0" /> No file or link yet, so the download button and sentence are left out.</p>}
          <iframe title="Email preview" sandbox="" srcDoc={preview.html} className="h-[720px] w-full bg-[#F3F1F8]" />
        </section>
      </div>
    </div>
  );
}

function Pick({ on, onClick, title, sub, icon, warn }: { on: boolean; onClick: () => void; title: string; sub: string; icon: React.ReactNode; warn?: boolean }) {
  return (
    <button type="button" onClick={onClick} aria-current={on ? "true" : undefined} className={`flex w-full items-center gap-3 rounded-xl px-2.5 py-2 text-left transition ${on ? "bg-lav-100/70" : "hover:bg-ink/[0.03]"}`}>
      <span className={`grid h-8 w-8 shrink-0 place-items-center rounded-lg ${on ? "bg-lav-600 text-white" : "bg-ink/[0.045] text-ink/60"}`}>{icon}</span>
      <span className="min-w-0"><span className="block truncate text-[13.5px] font-medium">{title}</span><span className={`block text-[11.5px] ${warn ? "text-amber-700" : "text-muted"}`}>{sub}</span></span>
    </button>
  );
}
