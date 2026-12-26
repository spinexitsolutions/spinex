// Server only. Customers = everyone who paid us, and every payment: Buy now, invoice links and money noted by hand on an invoice.
import { computeTotals, type BillDoc } from "./billing";
import { billingCol, getProfile, toBill } from "./billing-db";
import { clientsCol } from "./portal-db";
import { listOrders, type OrderRow } from "./product-orders";
import { fetchRecentPayments, invoiceOrderIds, paymentsCol, razorpayKeys } from "./razorpay";

export type PaymentRow = {
  gst: number; // GST inside this payment
  id: string; status: "received" | "refunded" | "failed" | "open"; amount: number; refunded: number; fee: number; at: string;
  method: string; from: "Buy now" | "Invoice link" | "By hand"; what: string; paymentId: string; orderId: string; error: string;
  name: string; company: string; phone: string; email: string; gstin: string; invoiceId: string; invoiceNumber: string; coupon: string;
};
export type CustomerRow = {
  id: string; name: string; company: string; phone: string; email: string; gstin: string;
  total: number; first: string; last: string; bought: string[]; clientId: string; payments: PaymentRow[];
};

const r2 = (n: number) => Math.round(n * 100) / 100;
const iso = (d: unknown) => { const t = new Date(d as string); return Number.isNaN(t.getTime()) ? "" : t.toISOString(); };
const billWhat = (d: BillDoc) => { const n = d.items.length; const first = d.items[0]?.description.split("\n")[0] || d.number; return n > 1 ? `${first} and ${n - 1} more` : first; };

export async function listPayments(orders?: OrderRow[]) {
  const [sales, bills, noted, profile, live] = await Promise.all([
    orders ?? listOrders(),
    (await billingCol()).find({ type: "invoice" }).toArray().then((x) => x.map(toBill)),
    (await paymentsCol()).find({}).sort({ at: -1 }).limit(5000).toArray(),
    getProfile(),
    // Refunds, fees and failed tries are only known to Razorpay. The page still works when it doesn't answer.
    razorpayKeys().then((k) => (k.enabled ? fetchRecentPayments() : [])).catch(() => null),
  ]);
  const saleOf = new Map(sales.map((o) => [o.id, o]));
  const billOf = new Map(bills.map((d) => [d.id, d]));
  const liveOf = new Map((live ?? []).map((p) => [p.id, p]));
  const person = (o?: OrderRow, d?: BillDoc) => ({
    name: o?.name || d?.client.name || "", company: o?.company || d?.client.company || "", phone: o?.phone || d?.client.phone || "", email: o?.email || d?.client.email || "", gstin: o?.gstin || d?.client.gstin || "",
    invoiceId: d?.id || o?.invoiceId || "", invoiceNumber: d?.number || o?.invoiceNumber || "", coupon: o?.coupon || "",
  });
  // A payment carries GST in the same share as its invoice.
  const gstIn = (d: BillDoc | undefined, amount: number) => { if (!d) return 0; const t = computeTotals(d, profile); return t.total > 0 ? r2((amount * t.tax) / t.total) : 0; };
  const rows: PaymentRow[] = [];
  const paidOnline = new Map<string, number>();
  const updates = [];

  for (const p of noted) {
    const o = saleOf.get(p.orderId), d = billOf.get(p.billId), now = liveOf.get(p._id);
    // What Razorpay said last time is kept, so an old refund still shows after it drops out of the recent list.
    const refunded = now ? (now.amount_refunded ?? 0) / 100 : p.refunded ?? 0;
    const fee = now ? (now.fee ?? 0) / 100 : p.fee ?? 0;
    if (now && (refunded !== (p.refunded ?? 0) || fee !== (p.fee ?? 0))) updates.push({ updateOne: { filter: { _id: p._id }, update: { $set: { refunded, fee } } } });
    paidOnline.set(p.billId, (paidOnline.get(p.billId) ?? 0) + p.amount);
    rows.push({ id: p._id, status: refunded >= p.amount - 0.01 ? "refunded" : "received", gst: gstIn(d, p.amount), amount: p.amount, refunded, fee, at: iso(p.at), method: p.method, from: o ? "Buy now" : "Invoice link", what: o?.product || (d ? billWhat(d) : "Deleted invoice"), paymentId: p._id, orderId: p.orderId, error: "", ...person(o, d) });
  }
  if (updates.length) await (await paymentsCol()).bulkWrite(updates, { ordered: false }).catch(() => undefined);
  const seen = new Set(rows.map((r) => r.id));

  // Paid a moment ago, invoice still being made.
  for (const o of sales) if (o.status !== "unpaid" && o.paymentId && !seen.has(o.paymentId)) {
    seen.add(o.paymentId);
    rows.push({ id: o.paymentId, status: "received", gst: o.gst, amount: o.amount, refunded: 0, fee: 0, at: iso(o.paidAt ?? o.createdAt), method: o.method, from: "Buy now", what: o.product, paymentId: o.paymentId, orderId: o.id, error: "", ...person(o, billOf.get(o.invoiceId)) });
  }

  // Failed tries on our own orders. The same Razorpay account may take money for other software: those are left out.
  const failed = (live ?? []).filter((p) => p.status === "failed" && p.order_id);
  const linkOrders = await invoiceOrderIds(failed.map((p) => p.order_id));
  const triedOrders = new Set<string>();
  for (const p of failed) {
    const o = saleOf.get(p.order_id), d = billOf.get(linkOrders.get(p.order_id) ?? "");
    if (!o && !d) continue;
    triedOrders.add(p.order_id);
    rows.push({ id: p.id, status: "failed", gst: 0, amount: p.amount / 100, refunded: 0, fee: 0, at: p.created_at ? iso(p.created_at * 1000) : "", method: p.method, from: o ? "Buy now" : "Invoice link", what: o?.product || billWhat(d!), paymentId: p.id, orderId: p.order_id, error: p.error_description || "", ...person(o, d) });
  }
  for (const o of sales) if (o.status === "unpaid" && !triedOrders.has(o.id)) rows.push({ id: o.id, status: "open", gst: 0, amount: o.amount, refunded: 0, fee: 0, at: iso(o.createdAt), method: "", from: "Buy now", what: o.product, paymentId: "", orderId: o.id, error: "", ...person(o) });

  // Cash, bank transfer or UPI typed into an invoice: only the total is kept there, so it is one line per invoice.
  for (const d of bills) {
    if (d.status === "cancelled") continue;
    const got = d.status === "paid" ? Math.max(computeTotals(d, profile).total, d.paid) : d.paid;
    const byHand = r2(got - (paidOnline.get(d.id) ?? 0));
    // Under ₹1 is rounding.
    if (byHand >= 1) rows.push({ id: `hand-${d.id}`, status: "received", gst: gstIn(d, byHand), amount: byHand, refunded: 0, fee: 0, at: iso(`${d.date}T12:00:00+05:30`), method: "", from: "By hand", what: billWhat(d), paymentId: "", orderId: "", error: "", ...person(undefined, d) });
  }
  rows.sort((a, b) => b.at.localeCompare(a.at));
  return { rows, live: live !== null };
}

// One row per person: payments with the same email or the same mobile number belong together.
export function groupCustomers(rows: PaymentRow[]) {
  const by = new Map<string, CustomerRow>();
  const all = new Set<CustomerRow>();
  for (const p of rows) {
    if (p.status !== "received" && p.status !== "refunded") continue;
    const mobile = p.phone.replace(/\D/g, "").slice(-10);
    const keys = [p.email && `e:${p.email.trim().toLowerCase()}`, mobile.length === 10 && `p:${mobile}`].filter(Boolean) as string[];
    if (!keys.length) keys.push(`n:${(p.company || p.name || p.invoiceId || p.id).trim().toLowerCase()}`);
    const hits = [...new Set(keys.map((k) => by.get(k)).filter((x): x is CustomerRow => !!x))];
    const c = hits[0] ?? { id: p.id, name: "", company: "", phone: "", email: "", gstin: "", total: 0, first: p.at, last: p.at, bought: [], clientId: "", payments: [] };
    all.add(c);
    for (const other of hits.slice(1)) {
      c.payments.push(...other.payments);
      all.delete(other);
      for (const [k, v] of by) if (v === other) by.set(k, c);
    }
    c.payments.push(p);
    for (const k of keys) by.set(k, c);
  }
  for (const c of all) {
    c.payments.sort((a, b) => b.at.localeCompare(a.at));
    for (const p of c.payments) for (const k of ["name", "company", "phone", "email", "gstin"] as const) c[k] ||= p[k];
    c.total = r2(c.payments.reduce((s, p) => s + p.amount - p.refunded, 0));
    c.bought = [...new Set(c.payments.map((p) => p.what))];
    c.last = c.payments[0].at;
    c.first = c.payments[c.payments.length - 1].at;
  }
  return [...all].sort((a, b) => b.last.localeCompare(a.last));
}

export async function listCustomers() {
  const { rows } = await listPayments();
  const list = groupCustomers(rows);
  const accounts = await (await clientsCol()).find({ email: { $in: list.map((c) => c.email.toLowerCase()).filter(Boolean) } }, { projection: { email: 1 } }).toArray();
  const idOf = new Map(accounts.map((a) => [String(a.email), String(a._id)]));
  for (const c of list) c.clientId = idOf.get(c.email.toLowerCase()) ?? "";
  return list;
}
