// Server only. "Buy now" on product pages: a Razorpay order for a product, and what happens once it is paid
// (a paid invoice, the buyer's email, the lead marked won, the usual payment alert to the team).
import { ObjectId } from "mongodb";
import { getDb } from "./db";
import { logActivity } from "./activity";
import { billingCol, getProfile, newToken, nextNumber, sellerNow } from "./billing-db";
import { inr, todayIST, type BillClient, type BillDoc } from "./billing";
import type { LeadTrack } from "./attribution";
import { countCouponUse } from "./coupons-db";
import { leadsCol } from "./lead-db";
import { notifyAdmin } from "./notify";
import { downloadItems, emailForProduct, sendOrderEmail, takeKey } from "./order-email-db";
import { clientsCol, hashSecret, loginsCol, newLinkToken, normEmail } from "./portal-db";
import { isEmail } from "./phone";
import { capturePayment, createProductRzpOrder, fetchOrderPayments, razorpayKeys, recordPayment, type RzpPayment } from "./razorpay";
import { SITE_URL } from "./site";

export type ProductOrder = {
  _id: string; // Razorpay order id
  productId: string;
  product: string;
  option: string;
  amount: number; // paise, after the coupon, with GST
  gst?: { base: number; rate: number; tax: number } | null; // GST added on top: price before it (rupees), rate and tax
  coupon: string;
  off: number; // rupees taken off by the coupon
  client: BillClient;
  leadId: string;
  track: LeadTrack;
  status: "created" | "paid" | "done"; // paid = money received, invoice being made; done = invoice made and emailed
  paymentId: string;
  method: string;
  invoiceId: string;
  invoiceToken: string;
  downloadToken: string; // the buyer's private download link
  key?: string; // login or licence key given to this buyer
  clientId?: string; // their account in the client portal
  downloadOff?: boolean;
  downloads?: number;
  lastDownloadAt?: Date | null;
  emailedTo?: string;
  emailedAt?: Date | null;
  emailError?: string;
  invoiceNumber?: string;
  createdAt: Date;
  paidAt: Date | null;
  checkedAt: Date | null;
};

let ready = false;
const ordersCol = async () => {
  const col = (await getDb()).collection<ProductOrder>("product_orders");
  if (!ready) {
    await col.createIndex({ status: 1, createdAt: -1 }).catch(() => undefined);
    // One invoice per order, even if the browser and the webhook report the payment at the same moment.
    await (await billingCol()).createIndex({ productOrderId: 1 }, { unique: true, partialFilterExpression: { productOrderId: { $type: "string" } } }).catch(() => undefined);
    await col.createIndex({ downloadToken: 1 }).catch(() => undefined);
    ready = true;
  }
  return col;
};

const label = (o: Pick<ProductOrder, "product" | "option">) => (o.option ? `${o.product} (${o.option})` : o.product);

// Starts a purchase. The amount always comes from the saved product, never from the browser.
// Someone who fills the form but doesn't finish paying is kept as a lead worth calling.
export async function startProductOrder(p: { productId: string; product: string; option: string; amountRupees: number; gst: ProductOrder["gst"]; coupon: string; off: number; client: BillClient; track: LeadTrack }) {
  const amount = Math.round(p.amountRupees * 100);
  const order = await createProductRzpOrder(amount, label(p));
  const stamp = new Date().toISOString();
  const leads = await leadsCol();
  const what = { name: p.client.name, phone: p.client.phone, value: String(Math.round(p.amountRupees)), message: `Filled the Buy now form: ${label(p)}, ${inr(p.amountRupees, 0)}${p.coupon ? ` with coupon ${p.coupon}` : ""}. Not paid yet.`, updatedAt: stamp };
  const open = await leads.findOne({ source: "checkout", status: "new", email: p.client.email, services: p.product, createdAt: { $gte: new Date(Date.now() - 3 * 864e5).toISOString() } });
  let leadId = open ? String(open._id) : "";
  if (open) await leads.updateOne({ _id: open._id }, { $set: what });
  else {
    const { insertedId } = await leads.insertOne({ ...what, email: p.client.email, services: p.product, budget: "", plan: "", source: "checkout", status: "new", followUp: "", followUpNote: "", assignedTo: "", assignedName: "", notes: "", track: p.track, createdAt: stamp });
    leadId = String(insertedId);
  }
  await (await ordersCol()).insertOne({
    _id: order.id, productId: p.productId, product: p.product, option: p.option, amount, gst: p.gst, coupon: p.coupon, off: p.off, client: p.client, leadId, status: "created", track: p.track,
    paymentId: "", method: "", invoiceId: "", invoiceToken: "", downloadToken: newToken() + newToken(), createdAt: new Date(), paidAt: null, checkedAt: null,
  });
  return order;
}

// Razorpay sends a made-up address when the buyer leaves the email empty.
const realEmail = (v?: string) => (isEmail(v ?? "") && !/@razorpay\.com$/i.test(v ?? "") ? String(v).trim().toLowerCase() : "");

// Every buyer gets an account in the client portal (login by a code sent to their email), with the invoice in it.
async function makeAccount(o: ProductOrder, client: BillClient) {
  if (!client.email) return "";
  const col = await clientsCol();
  const now = new Date().toISOString();
  const doc = await col.findOneAndUpdate(
    { email: normEmail(client.email) },
    { $addToSet: { billingIds: o.invoiceId }, $set: { updatedAt: now }, $setOnInsert: { name: client.name, company: client.company, phone: client.phone, active: true, projects: [], amcs: [], notes: `Account made by itself: bought ${label(o)} on the website.`, tokenVersion: 0, lastLoginAt: "", invitedAt: now, createdAt: now } },
    { upsert: true, returnDocument: "after" },
  );
  return doc ? String(doc._id) : "";
}
// A one-press login for the email (7 days, works once); after that they log in with a code.
async function accountLink(clientId?: string) {
  const _id = clientId && ObjectId.isValid(clientId) ? new ObjectId(clientId) : null;
  if (!_id || !(await (await clientsCol()).findOne({ _id, active: { $ne: false } }))) return "";
  const t = newLinkToken();
  await (await loginsCol()).insertOne({ kind: "link", clientId, hash: hashSecret(t), expiresAt: new Date(Date.now() + 7 * 864e5) });
  return `${SITE_URL}/portal/magic?t=${t}`;
}

// For "My products" in the client portal.
export async function ordersOf(email: string) {
  const list = await (await ordersCol()).find({ "client.email": { $in: [email, normEmail(email)] }, status: "done" }).sort({ paidAt: -1 }).limit(100).toArray();
  return Promise.all(list.map(async (o) => {
    const { own } = await emailForProduct(o.productId);
    return { id: o._id, product: o.product, option: o.option, paidAt: o.paidAt, amount: o.amount / 100, items: o.downloadOff ? [] : downloadItems(own, o.downloadToken), login: o.downloadOff ? "" : [own.access, o.key].filter(Boolean).join("\n\n"), invoice: `/d/${o.invoiceToken}` };
  }));
}

// The order email (Money → Online orders → Email). Remembers whether it went out.
export async function emailOrder(o: ProductOrder, to = o.client.email) {
  if (!to) return { ok: false, error: "This order has no email address." };
  const r = await sendOrderEmail(to, o.productId, {
    name: o.client.name.split(" ")[0] || "there", product: o.product, plan: o.option === o.product ? "" : o.option, amount: inr(o.amount / 100, o.amount % 100 ? 2 : 0), invoice: o.invoiceNumber || "", payment_id: o.paymentId,
    coupon: o.coupon || "", email: o.client.email, phone: o.client.phone, date: new Date(o.paidAt ?? Date.now()).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" }),
  }, { invoiceUrl: `${SITE_URL}/d/${o.invoiceToken}`, downloadToken: o.downloadToken, key: o.key || "", downloadOff: o.downloadOff, accountUrl: to === o.client.email ? await accountLink(o.clientId) : "" });
  await (await ordersCol()).updateOne({ _id: o._id }, { $set: r.ok ? { emailedTo: to, emailedAt: new Date(), emailError: "" } : { emailError: r.error } });
  return r;
}

export const orderByDownload = async (token: string) => (await ordersCol()).findOne({ downloadToken: token, status: "done" });
export const noteDownload = async (id: string) => (await ordersCol()).updateOne({ _id: id }, { $inc: { downloads: 1 }, $set: { lastDownloadAt: new Date() } });
export const setDownloadOff = async (id: string, off: boolean) => (await ordersCol()).updateOne({ _id: id }, { $set: { downloadOff: off } });

// For Money → Online orders.
export async function listOrders() {
  const docs = await (await ordersCol()).find({}).sort({ createdAt: -1 }).limit(2000).toArray();
  return docs.map((o) => ({
    id: o._id, product: o.product, option: o.option, amount: o.amount / 100, gst: o.gst?.tax ?? 0, gstRate: o.gst?.rate ?? 0, coupon: o.coupon || "", off: o.off || 0, status: o.status === "done" ? "paid" as const : o.status === "paid" ? "processing" as const : "unpaid" as const,
    name: o.client?.name || "", phone: o.client?.phone || "", email: o.client?.email || "", company: o.client?.company || "", gstin: o.client?.gstin || "",
    paymentId: o.paymentId, method: o.method, invoiceId: o.invoiceId, invoiceNumber: o.invoiceNumber || "", createdAt: o.createdAt, paidAt: o.paidAt,
    emailedTo: o.emailedTo || "", emailedAt: o.emailedAt ?? null, emailError: o.emailError || "", key: o.key || "", clientId: o.clientId || "", downloads: o.downloads || 0, lastDownloadAt: o.lastDownloadAt ?? null, downloadOff: !!o.downloadOff,
  }));
}
export type OrderRow = Awaited<ReturnType<typeof listOrders>>[number];

export const findProductOrder = async (orderId: string) => (await ordersCol()).findOne({ _id: orderId });

// Called for a captured payment, from the browser, the webhook and the hourly check. Safe to call again.
export async function completeProductOrder(orderId: string, pay: Pick<RzpPayment, "id" | "amount" | "method" | "email" | "contact">, source: "checkout" | "webhook", req?: Request) {
  const col = await ordersCol();
  const order = await col.findOneAndUpdate({ _id: orderId, status: "created" }, { $set: { status: "paid", paymentId: pay.id, method: pay.method || "", paidAt: new Date() } }, { returnDocument: "after" });
  const o = order ?? (await col.findOne({ _id: orderId }));
  if (!o) return null;
  if (o.status === "done" && o.paymentId === pay.id) return o;
  // The browser and the webhook often report the same payment within a second: the first one does the work.
  // If it was cut off, the scheduler finishes the job a few minutes later.
  if (!order && o.status === "paid" && o.paidAt && Date.now() - new Date(o.paidAt).getTime() < 2 * 60e3) return o;

  const client: BillClient = { ...o.client, name: o.client.name || "Website customer", phone: o.client.phone || pay.contact || "", email: o.client.email || realEmail(pay.email) };
  const bills = await billingCol();
  let bill = await bills.findOne({ productOrderId: orderId });
  if (!bill) {
    const [profile, seller] = await Promise.all([getProfile(), sellerNow()]);
    const date = todayIST();
    const stamp = new Date().toISOString();
    const paid = o.amount / 100;
    // GST added on top: the invoice starts from the price before it. Otherwise GST is inside the price, so the invoice shows the price before tax and the GST inside it.
    const gst = o.gst ? o.gst.rate : seller.gstin ? profile.defaultGst : 0;
    const exGst = (n: number) => Math.round((n / (1 + gst / 100)) * 100) / 100;
    const net = o.gst ? o.gst.base : exGst(paid);
    const full = o.gst ? o.gst.base + (o.off || 0) : exGst(paid + (o.off || 0));
    const doc: Omit<BillDoc, "id"> & { productOrderId: string } = {
      type: "invoice", number: await nextNumber("invoice", date, profile), date, dueDate: date, status: "unpaid", client,
      items: [{ id: "p1", description: label(o), sac: profile.defaultSac, qty: 1, rate: full, gst }],
      discount: o.off ? Math.round((full - net) * 100) / 100 : 0, notes: `Paid online on our website.${o.coupon ? ` Coupon ${o.coupon} applied.` : ""}`, terms: "", paid: 0, leadId: o.leadId, fromQuote: "", fromQuoteNumber: "", invoiceId: "",
      shareToken: newToken(), signers: null, createdBy: "Website (Buy now)", createdAt: stamp, updatedAt: stamp, seller, productOrderId: orderId,
      noReminders: true,
    };
    try {
      await bills.insertOne(doc);
    } catch (e) {
      if ((e as { code?: number }).code !== 11000) throw e;
    }
    bill = await bills.findOne({ productOrderId: orderId });
  }
  if (!bill) return o;
  const billId = String(bill._id);
  await recordPayment({ billId, orderId, paymentId: pay.id, amountPaise: pay.amount, method: pay.method, source, req, what: label(o) });

  // Only the first caller sends the email and closes the order.
  const claimed = await col.findOneAndUpdate({ _id: orderId, status: "paid" }, { $set: { status: "done", client, invoiceId: billId, invoiceToken: String(bill.shareToken), invoiceNumber: String(bill.number) } }, { returnDocument: "after" });
  if (!claimed) return (await col.findOne({ _id: orderId })) ?? o;
  if (o.coupon) await countCouponUse(o.coupon, o.off).catch(() => undefined);
  const now = new Date().toISOString();
  if (ObjectId.isValid(o.leadId)) {
    await (await leadsCol()).updateOne({ _id: new ObjectId(o.leadId) }, { $set: {
      status: "won", updatedAt: now,
      message: `Bought ${label(o)} for ${inr(o.amount / 100, 0)} on the website. Paid by ${pay.method || "online payment"}.${o.coupon ? ` Coupon ${o.coupon} (${inr(o.off, 0)} off).` : ""} Invoice ${bill.number}.`,
    } }).catch(() => undefined);
  }
  // Its login or licence key (when the product has a list) and the buyer's account, then the email with everything.
  const k = await takeKey(o.productId).catch(() => ({ on: false, key: "", left: 0 }));
  const clientId = await makeAccount(claimed, client).catch((e) => { console.error("Buyer account not made:", e); return ""; });
  const full = (await col.findOneAndUpdate({ _id: orderId }, { $set: { key: k.key, clientId } }, { returnDocument: "after" })) ?? claimed;
  await emailOrder(full).catch(() => undefined);
  if (k.on && k.left < 3) await notifyAdmin(k.key ? `Only ${k.left} logins left for ${o.product}` : `No login left for ${o.product}`, [["Product", o.product], ["Left", String(k.left)], ["This buyer", `${client.name}, ${client.email}`], ["What to do", k.key ? "Add more logins in Money → Online orders → Email and downloads." : "This buyer got NO login. Send them one, and add more in Money → Online orders → Email and downloads."]], `${SITE_URL}/admin`).catch(() => undefined);
  await logActivity({ name: "Razorpay", uid: "", role: "" }, "Invoices", `Sold ${label(o)} on the website (${bill.number})`, client.phone || client.email, req).catch(() => undefined);
  return full;
}

// Run by the scheduler: finds payments the browser never reported (tab closed, internet dropped), so no paid order
// is missed even when the Razorpay webhook isn't set up.
export async function checkProductOrders() {
  if (!(await razorpayKeys()).enabled) return { checked: 0 };
  const col = await ordersCol();
  const list = await col.find({ status: { $in: ["created", "paid"] }, createdAt: { $gte: new Date(Date.now() - 3 * 864e5), $lte: new Date(Date.now() - 5 * 60e3) } }).sort({ checkedAt: 1 }).limit(25).toArray();
  let found = 0;
  for (const o of list) {
    if (await checkOneOrder(o).catch((e) => { console.error(`Checking order ${o._id} failed:`, e); return false; })) found++;
    await col.updateOne({ _id: o._id }, { $set: { checkedAt: new Date() } });
  }
  return { checked: list.length, found };
}

// Asks Razorpay whether this order was paid, and finishes it if so.
export async function checkOneOrder(o: ProductOrder) {
  const pays = await fetchOrderPayments(o._id);
  let pay = pays.find((x) => x.status === "captured") ?? pays.find((x) => x.status === "authorized");
  if (pay?.status === "authorized") pay = await capturePayment(pay.id, pay.amount);
  if (pay?.status !== "captured") return false;
  await completeProductOrder(o._id, pay, "webhook");
  return true;
}

export async function usedKeys(productId: string, keys: string[]) {
  const docs = await (await ordersCol()).find({ productId, key: { $in: keys } }, { projection: { key: 1 } }).toArray();
  return new Set(docs.map((d) => String(d.key)));
}
