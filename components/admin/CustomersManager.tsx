"use client";

import { useCallback, useEffect, useState } from "react";
import { CreditCard, Download, ExternalLink, Loader2, Mail, Phone, RefreshCw, Search, UserRoundCheck } from "lucide-react";
import WhatsAppIcon from "../WhatsAppIcon";
import { inr } from "@/lib/billing";
import type { CustomerRow, PaymentRow } from "@/lib/customers";
import Modal from "./Modal";
import { Block, METHOD, OrderDetail, R, api, errText, saveCsv, wa, when, type Row } from "./OrdersManager";
import { notify, notifyError } from "./toast";
import { Avatar, FilterChips, StatCards, iconBtn, listCard, listHead, listRow, searchBox, softBtn } from "./ui";

const istMonth = (d: string | Date) => new Date(d).toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" }).slice(0, 7);
const day = (d: string) => (d ? new Date(d).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" }) : "");
// Money noted by hand carries the invoice date, so no time is shown for it.
const paidWhen = (p: PaymentRow) => (p.from === "By hand" ? `Invoice of ${day(p.at)}` : when(p.at));
const how = (p: PaymentRow) => (p.from === "By hand" ? "Cash or bank" : (METHOD[p.method] ?? p.method) || "Online");
const TONE = { received: ["Received", "bg-emerald-50 text-emerald-700"], refunded: ["Refunded", "bg-ink/[0.06] text-ink/70"], failed: ["Failed", "bg-red-50 text-red-600"], open: ["Not finished", "bg-amber-50 text-amber-800"] } as const;
const Pill = ({ p }: { p: PaymentRow }) => <span className={`inline-block rounded-full px-2.5 py-1 text-[11.5px] font-semibold ${TONE[p.status][1]}`}>{p.status === "received" && p.refunded > 0 ? "Part refunded" : TONE[p.status][0]}</span>;
const copy = (t: string) => void navigator.clipboard.writeText(t).then(() => notify({ kind: "success", title: "Copied", text: t }), () => notifyError("Couldn't copy"));
const Loading = () => <div className="grid place-items-center py-16 text-muted"><Loader2 className="animate-spin" /></div>;
const Failed = ({ text, retry }: { text: string; retry: () => void }) => <div className={`${listCard} px-6 py-14 text-center`}><p className="font-semibold">This couldn&apos;t load</p><p className="mt-1 text-sm text-muted">{text}</p><button type="button" onClick={retry} className={`${softBtn} mt-4`}><RefreshCw size={13} /> Try again</button></div>;
const Empty = ({ Icon, title, text }: { Icon: typeof CreditCard; title: string; text: string }) => <div className="border-t border-ink/[0.06] px-6 py-14 text-center"><span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-lav-100 text-lav-700"><Icon size={22} /></span><p className="mt-3 font-semibold">{title}</p>{text && <p className="mt-1 text-sm text-muted">{text}</p>}</div>;

function useData<T>(url: string) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState("");
  const load = useCallback(() => { setError(""); return api<T>(url).then(setData).catch((e) => setError(errText(e))); }, [url]);
  useEffect(() => { void load(); }, [load]);
  return { data, error, load };
}

// Customers: everyone who paid, from Buy now or an invoice.
export function CustomersManager() {
  const { data: list, error, load } = useData<CustomerRow[]>("/api/admin/customers");
  const [q, setQ] = useState("");
  const [show, setShow] = useState<"all" | "repeat" | "new">("all");
  const [openId, setOpenId] = useState("");
  if (error && !list) return <Failed text={error} retry={() => void load()} />;
  if (!list) return <Loading />;

  const month = istMonth(new Date());
  const isNew = (c: CustomerRow) => !!c.first && istMonth(c.first) === month;
  const repeat = list.filter((c) => c.payments.length > 1);
  const fresh = list.filter(isNew);
  const total = list.reduce((s, c) => s + c.total, 0);
  const rows = (show === "repeat" ? repeat : show === "new" ? fresh : list).filter((c) => !q || [c.name, c.company, c.phone, c.email, c.gstin, ...c.bought, ...c.payments.flatMap((p) => [p.paymentId, p.invoiceNumber])].join(" ").toLowerCase().includes(q.trim().toLowerCase()));
  const open = list.find((c) => c.id === openId);

  return (
    <div className="space-y-5">
      <StatCards items={[
        { label: "Customers", value: list.length, sub: "paid at least once", onClick: () => setShow("all") },
        { label: "New this month", value: fresh.length, sub: "first payment this month", tone: fresh.length ? "up" : undefined, onClick: () => setShow("new") },
        { label: "Paid more than once", value: repeat.length, sub: "came back or paid in parts", onClick: () => setShow("repeat") },
        { label: "Average per customer", value: inr(list.length ? total / list.length : 0, 0), sub: `${inr(total, 0)} in all` },
      ]} />
      <section className={listCard}>
        <div className="flex flex-wrap items-center gap-2.5 p-4">
          <FilterChips label="Customers" value={show} onChange={setShow} items={[{ id: "all", label: "All", count: list.length }, { id: "new", label: "New this month", count: fresh.length }, { id: "repeat", label: "Paid more than once", count: repeat.length }]} />
          <label className={`${searchBox} ml-auto`}><Search size={14} className="text-muted" /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Name, mobile, email, product" aria-label="Search customers" className="w-full bg-transparent text-[13px] outline-none" /></label>
          <button type="button" disabled={!rows.length} className={`${softBtn} disabled:opacity-50`} onClick={() => saveCsv("customers.csv", [["Name", "Company", "Mobile", "Email", "GSTIN", "Bought", "Payments", "Total paid", "First payment", "Last payment"], ...rows.map((c) => [c.name, c.company, c.phone, c.email, c.gstin, c.bought.join("; "), c.payments.length, c.total, day(c.first), day(c.last)])])}><Download size={13} /> Excel</button>
          <button type="button" onClick={() => void load()} className={iconBtn} aria-label="Refresh" title="Refresh"><RefreshCw size={15} /></button>
        </div>
        <div className={`${listHead} grid-cols-[1.4fr_1.3fr_1.5fr_0.8fr_0.8fr] gap-4 px-5 py-2.5 lg:grid`}><span>Customer</span><span>Contact</span><span>Bought</span><span>Total paid</span><span>Last payment</span></div>
        {rows.length === 0 ? <Empty Icon={UserRoundCheck} title={q ? "Nothing matches your search" : list.length ? "Nobody here yet" : "No customers yet"} text={q || list.length ? "" : "When someone pays with Buy now or pays an invoice, they show here by themselves."} /> : rows.map((c) => (
          <button key={c.id} type="button" onClick={() => setOpenId(c.id)} className={`${listRow} grid w-full grid-cols-2 items-center gap-x-4 gap-y-2 px-5 py-3.5 text-left lg:grid-cols-[1.4fr_1.3fr_1.5fr_0.8fr_0.8fr]`}>
            <span className="flex min-w-0 items-center gap-3"><Avatar name={c.name || c.company} /><span className="min-w-0"><span className="block truncate text-[13.5px] font-semibold">{c.name || c.company || "No name"}</span>{c.name && c.company && <span className="block truncate text-[12px] text-muted">{c.company}</span>}</span></span>
            <span className="min-w-0 text-[13px]"><span className="block truncate">{c.phone || "No mobile"}</span><span className="block truncate text-[12px] text-muted">{c.email}</span></span>
            <span className="min-w-0 text-[13px]"><span className="block truncate">{c.bought[0]}</span>{c.bought.length > 1 && <span className="block text-[12px] text-muted">and {c.bought.length - 1} more</span>}</span>
            <span className="text-[14px] font-semibold tabular-nums">{inr(c.total, 0)}<span className="block text-[12px] font-normal text-muted">{c.payments.length} payment{c.payments.length === 1 ? "" : "s"}</span></span>
            <span className="text-[13px] text-muted">{day(c.last)}</span>
          </button>
        ))}
      </section>
      <Modal open={!!open} side title={open ? open.name || open.company || "Customer" : ""} onClose={() => setOpenId("")}>
        {open && (
          <div className="space-y-5 text-[13.5px]" data-admin-panel>
            <div className="rounded-2xl bg-gradient-to-br from-lav-100/80 to-lav-100/30 p-5">
              <p className="font-display text-[30px] font-semibold leading-none tracking-tight">{inr(open.total, 0)}</p>
              <p className="mt-2 text-muted">paid in {open.payments.length} payment{open.payments.length === 1 ? "" : "s"}, customer since {day(open.first)}</p>
              <div className="mt-4 flex flex-wrap gap-2">
                {open.phone && <a href={wa(open.phone, `Hi ${open.name.split(" ")[0] || "there"}, `)} target="_blank" rel="noreferrer" className={softBtn}><WhatsAppIcon size={13} /> WhatsApp</a>}
                {open.phone && <a href={`tel:${open.phone.replace(/[^\d+]/g, "")}`} className={softBtn}><Phone size={13} /> Call</a>}
                {open.email && <a href={`mailto:${open.email}`} className={softBtn}><Mail size={13} /> Email</a>}
                {open.clientId && <a href={`/admin/clients/${open.clientId}`} className={softBtn}><UserRoundCheck size={13} /> Their account</a>}
              </div>
            </div>
            <Block title="Details"><R k="Name" v={open.name} /><R k="Company" v={open.company} /><R k="Mobile" v={open.phone} copy={copy} /><R k="Email" v={open.email} copy={copy} /><R k="GSTIN" v={open.gstin} copy={copy} /></Block>
            <Block title="What they bought">
              <ul className="divide-y divide-ink/[0.06]">
                {open.payments.map((p) => (
                  <li key={p.id} className="py-3 first:pt-1 last:pb-0">
                    <p className="flex items-start justify-between gap-4"><span className="font-semibold">{p.what}</span><span className="shrink-0 font-semibold tabular-nums">{inr(p.amount, 0)}</span></p>
                    <p className="mt-0.5 text-[12.5px] text-muted">{[paidWhen(p), how(p), p.gst > 0 && `GST ${inr(p.gst, 0)}`, p.coupon && `coupon ${p.coupon}`].filter(Boolean).join(" · ")}</p>
                    {p.refunded > 0 && <p className="mt-0.5 text-[12.5px] font-medium text-red-600">{inr(p.refunded)} refunded</p>}
                    {p.invoiceId && <a href={`/admin/billing/${p.invoiceId}`} className="mt-1 inline-block text-[12.5px] font-semibold text-lav-700 hover:underline">Invoice {p.invoiceNumber}</a>}
                  </li>
                ))}
              </ul>
            </Block>
          </div>
        )}
      </Modal>
    </div>
  );
}

// Payments: every rupee, whatever way it came, and the tries that failed.
export function PaymentsManager({ readOnly }: { readOnly: boolean }) {
  const { data, error, load } = useData<{ rows: PaymentRow[]; live: boolean; orders: Row[] }>("/api/admin/payments");
  const [q, setQ] = useState("");
  const [show, setShow] = useState<"received" | "failed" | "refunded" | "all">("received");
  const [month, setMonth] = useState("");
  const [openId, setOpenId] = useState("");
  if (error && !data) return <Failed text={error} retry={() => void load()} />;
  if (!data) return <Loading />;

  const list = data.rows;
  const got = list.filter((p) => p.status === "received" || p.status === "refunded");
  const bad = list.filter((p) => p.status === "failed" || p.status === "open");
  const back = list.filter((p) => p.refunded > 0);
  const now = istMonth(new Date());
  const net = (x: PaymentRow[]) => x.reduce((s, p) => s + p.amount - p.refunded, 0);
  const thisMonth = got.filter((p) => p.at && istMonth(p.at) === now);
  const months = [...new Set(list.filter((p) => p.at).map((p) => istMonth(p.at)))].sort().reverse();
  const rows = (show === "received" ? got : show === "failed" ? bad : show === "refunded" ? back : list)
    .filter((p) => !month || (p.at && istMonth(p.at) === month))
    .filter((p) => !q || [p.name, p.company, p.phone, p.email, p.what, p.paymentId, p.orderId, p.invoiceNumber, p.coupon].join(" ").toLowerCase().includes(q.trim().toLowerCase()));
  const open = list.find((p) => p.id === openId);
  const order = open?.orderId ? data.orders.find((o) => o.id === open.orderId) : undefined;

  return (
    <div className="space-y-5">
      <StatCards items={[
        { label: "Received in all", value: inr(net(got), 0), sub: `${got.length} payment${got.length === 1 ? "" : "s"}`, onClick: () => setShow("received") },
        { label: "This month", value: inr(net(thisMonth), 0), sub: `${thisMonth.length} payment${thisMonth.length === 1 ? "" : "s"}`, tone: thisMonth.length ? "up" : undefined },
        { label: "Failed or not finished", value: bad.length, sub: "worth a call", onClick: () => setShow("failed") },
        { label: "Refunded", value: inr(back.reduce((s, p) => s + p.refunded, 0), 0), sub: `${back.length} payment${back.length === 1 ? "" : "s"}`, onClick: () => setShow("refunded") },
      ]} />
      {!data.live && <p className="rounded-2xl bg-amber-50 px-4 py-3 text-[13px] text-amber-800">Razorpay didn&apos;t answer, so new failed payments and refunds may be missing. Press refresh to try again.</p>}
      <section className={listCard}>
        <div className="flex flex-wrap items-center gap-2.5 p-4">
          <FilterChips label="Payments" value={show} onChange={setShow} items={[{ id: "received", label: "Received", count: got.length }, { id: "failed", label: "Failed or not finished", count: bad.length }, { id: "refunded", label: "Refunded", count: back.length }, { id: "all", label: "All", count: list.length }]} />
          <select value={month} onChange={(e) => setMonth(e.target.value)} aria-label="Month" className="ml-auto h-9 rounded-full bg-white px-3.5 text-[13px] shadow-[inset_0_0_0_1px_rgba(20,16,40,0.1)] outline-none focus-visible:shadow-[inset_0_0_0_2px_#6E59D9]">
            <option value="">All months</option>
            {months.map((m) => <option key={m} value={m}>{new Date(`${m}-15`).toLocaleDateString("en-IN", { month: "long", year: "numeric" })}</option>)}
          </select>
          <label className={searchBox}><Search size={14} className="text-muted" /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Name, mobile, payment ID, invoice" aria-label="Search payments" className="w-full bg-transparent text-[13px] outline-none" /></label>
          <button type="button" disabled={!rows.length} className={`${softBtn} disabled:opacity-50`} onClick={() => saveCsv("payments.csv", [["Date", "Status", "Amount", "GST inside", "Refunded", "Razorpay fee", "Method", "Came from", "For", "Name", "Company", "Mobile", "Email", "Coupon", "Invoice", "Payment ID", "Order ID", "Why it failed"], ...rows.map((p) => [p.from === "By hand" ? day(p.at) : when(p.at), TONE[p.status][0], p.amount, p.gst || "", p.refunded || "", p.fee || "", how(p), p.from, p.what, p.name, p.company, p.phone, p.email, p.coupon, p.invoiceNumber, p.paymentId, p.orderId, p.error])])}><Download size={13} /> Excel</button>
          <button type="button" onClick={() => void load()} className={iconBtn} aria-label="Refresh" title="Refresh"><RefreshCw size={15} /></button>
        </div>
        <div className={`${listHead} grid-cols-[1.4fr_1.5fr_0.8fr_0.9fr_1.2fr_0.8fr] gap-4 px-5 py-2.5 lg:grid`}><span>From</span><span>For</span><span>Amount</span><span>Method</span><span>Date</span><span>Status</span></div>
        {rows.length === 0 ? <Empty Icon={CreditCard} title={q || month ? "Nothing matches" : show === "failed" ? "No failed payments" : show === "refunded" ? "No refunds" : "No payments yet"} text={q || month || show === "failed" || show === "refunded" ? "" : "Buy now payments, invoice payments and money you add to an invoice show here."} /> : rows.map((p) => (
          <button key={p.id} type="button" onClick={() => setOpenId(p.id)} className={`${listRow} grid w-full grid-cols-2 items-center gap-x-4 gap-y-2 px-5 py-3.5 text-left lg:grid-cols-[1.4fr_1.5fr_0.8fr_0.9fr_1.2fr_0.8fr]`}>
            <span className="flex min-w-0 items-center gap-3"><Avatar name={p.name || p.company} /><span className="min-w-0"><span className="block truncate text-[13.5px] font-semibold">{p.name || p.company || "No name"}</span><span className="block truncate text-[12px] text-muted">{p.phone || p.email}</span></span></span>
            <span className="min-w-0 text-[13px]"><span className="block truncate">{p.what}</span><span className="block truncate text-[12px] text-muted">{p.invoiceNumber || p.from}</span></span>
            <span className="text-[14px] font-semibold tabular-nums">{inr(p.amount, 0)}{p.gst > 0 && <span className="block text-[12px] font-normal text-muted">GST {inr(p.gst, 0)}</span>}</span>
            <span className="text-[13px]">{p.status === "open" ? <span className="text-muted">None</span> : how(p)}</span>
            <span className="text-[13px] text-muted">{paidWhen(p)}</span>
            <span><Pill p={p} /></span>
          </button>
        ))}
      </section>
      <Modal open={!!open} side title={open?.what ?? ""} onClose={() => setOpenId("")}>
        {open && order ? <OrderDetail key={open.id} o={order} readOnly={readOnly} reload={load} /> : open && (
          <div className="space-y-5 text-[13.5px]" data-admin-panel>
            <div className="flex items-start justify-between gap-3 rounded-2xl bg-gradient-to-br from-lav-100/80 to-lav-100/30 p-5">
              <div><p className="font-display text-[30px] font-semibold leading-none tracking-tight">{inr(open.amount, open.amount % 1 ? 2 : 0)}</p><p className="mt-2 text-muted">{paidWhen(open)}</p></div>
              <Pill p={open} />
            </div>
            <Block title="Payment" action={open.paymentId ? <a href={`https://dashboard.razorpay.com/app/payments/${open.paymentId}`} target="_blank" rel="noreferrer" className={softBtn}><ExternalLink size={13} /> Razorpay</a> : undefined}>
              <R k="Method" v={how(open)} /><R k="GST inside" v={open.gst ? inr(open.gst) : ""} /><R k="Came from" v={open.from === "By hand" ? "Added to the invoice by hand" : open.from} /><R k="Payment ID" v={open.paymentId} copy={copy} /><R k="Order ID" v={open.orderId} copy={copy} />
              <R k="Razorpay fee" v={open.fee ? inr(open.fee) : ""} /><R k="Refunded" v={open.refunded ? inr(open.refunded) : ""} bad /><R k="Why it failed" v={open.error} bad />
            </Block>
            <Block title="Customer" action={open.phone ? <a href={wa(open.phone, `Hi ${open.name.split(" ")[0] || "there"}, `)} target="_blank" rel="noreferrer" className={softBtn}><WhatsAppIcon size={13} /> WhatsApp</a> : undefined}>
              <R k="Name" v={open.name} /><R k="Company" v={open.company} /><R k="Mobile" v={open.phone} copy={copy} /><R k="Email" v={open.email} copy={copy} /><R k="GSTIN" v={open.gstin} copy={copy} />
            </Block>
            {open.invoiceId && <a href={`/admin/billing/${open.invoiceId}`} className="btn-dark w-full justify-center">Open invoice {open.invoiceNumber}</a>}
          </div>
        )}
      </Modal>
    </div>
  );
}
