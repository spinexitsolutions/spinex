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
import { emailPerson } from "./notify";
import { isEmail } from "./phone";
import { capturePayment, createProductRzpOrder, fetchOrderPayments, razorpayKeys, recordPayment, type RzpPayment } from "./razorpay";
import { SITE_URL } from "./site";

export type ProductOrder = {
  _id: string; // Razorpay order id
  productId: string;
  product: string;
  option: string;
  amount: number; // paise, after the coupon
  coupon: string;
  off: number; // rupees taken off by the coupon
  client: BillClient;
  leadId: string;
  track: LeadTrack;
  emailedTo: string;
  detailsAt: Date | null; // buyer added name / GST details after paying
  status: "created" | "paid" | "done"; // paid = money received, invoice being made; done = invoice made and emailed
  paymentId: string;
  method: string;
  invoiceId: string;
  invoiceToken: string;
  nextSteps: string;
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
    ready = true;
  }
  return col;
};

const label = (o: Pick<ProductOrder, "product" | "option">) => (o.option ? `${o.product} (${o.option})` : o.product);

const blankClient: BillClient = { name: "", company: "", phone: "", email: "", address: "", state: "", gstin: "" };

// Starts a purchase. The amount always comes from the saved product, never from the browser.
// The buyer types only what Razorpay asks for; name and GST details are asked after the payment.
export async function startProductOrder(p: { productId: string; product: string; option: string; amountRupees: number; coupon: string; off: number; nextSteps: string; track: LeadTrack }) {
  const amount = Math.round(p.amountRupees * 100);
  const order = await createProductRzpOrder(amount, label(p));
  await (await ordersCol()).insertOne({
    _id: order.id, productId: p.productId, product: p.product, option: p.option, amount, coupon: p.coupon, off: p.off, client: blankClient, leadId: "", status: "created", track: p.track,
    paymentId: "", method: "", invoiceId: "", invoiceToken: "", emailedTo: "", detailsAt: null, nextSteps: p.nextSteps, createdAt: new Date(), paidAt: null, checkedAt: null,
  });
  return order;
}

// Razorpay sends a made-up address when the buyer leaves the email empty.
const realEmail = (v?: string) => (isEmail(v ?? "") && !/@razorpay\.com$/i.test(v ?? "") ? String(v).trim().toLowerCase() : "");

async function emailInvoice(o: ProductOrder, client: BillClient, number: string, token: string) {
  if (!client.email) return;
  const sent = await emailPerson(
    client.email,
    `Payment received: ${o.product} (${number})`,
    "Thank you, your payment is received",
    [`Hi ${client.name.split(" ")[0] || "there"},`, `We received ${inr(o.amount / 100)} for ${label(o)}.\nPayment ID: ${o.paymentId}\nInvoice: ${number}`, o.nextSteps, "Reply to this email if you need anything."],
    { label: "View your invoice", url: `${SITE_URL}/d/${token}` },
  ).catch(() => false);
  if (sent) await (await ordersCol()).updateOne({ _id: o._id }, { $set: { emailedTo: client.email } });
}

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
    // The price on the website includes GST, so the invoice shows the price before tax and the GST inside it.
    const gst = seller.gstin ? profile.defaultGst : 0;
    const exGst = (n: number) => Math.round((n / (1 + gst / 100)) * 100) / 100;
    const doc: Omit<BillDoc, "id"> & { productOrderId: string } = {
      type: "invoice", number: await nextNumber("invoice", date, profile), date, dueDate: date, status: "unpaid", client,
      items: [{ id: "p1", description: label(o), sac: profile.defaultSac, qty: 1, rate: exGst(paid + (o.off || 0)), gst }],
      discount: o.off ? Math.round((exGst(paid + o.off) - exGst(paid)) * 100) / 100 : 0, notes: `Paid online on our website.${o.coupon ? ` Coupon ${o.coupon} applied.` : ""}`, terms: "", paid: 0, leadId: o.leadId, fromQuote: "", fromQuoteNumber: "", invoiceId: "",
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
  const claimed = await col.findOneAndUpdate({ _id: orderId, status: "paid" }, { $set: { status: "done", client, invoiceId: billId, invoiceToken: String(bill.shareToken) } }, { returnDocument: "after" });
  if (!claimed) return (await col.findOne({ _id: orderId })) ?? o;
  if (o.coupon) await countCouponUse(o.coupon, o.off).catch(() => undefined);
  const now = new Date().toISOString();
  // The buyer also shows in Leads, already marked won.
  const lead = await (await leadsCol()).insertOne({
    name: client.name, phone: client.phone, email: client.email, services: o.product, budget: "", source: "checkout", status: "won", plan: "",
    message: `Bought ${label(o)} for ${inr(o.amount / 100, 0)} on the website. Paid by ${pay.method || "online payment"}.${o.coupon ? ` Coupon ${o.coupon} (${inr(o.off, 0)} off).` : ""} Invoice ${bill.number}.`,
    value: String(Math.round(o.amount / 100)), followUp: "", followUpNote: "", assignedTo: "", assignedName: "", notes: "", track: o.track ?? {}, createdAt: now, updatedAt: now,
  }).catch(() => null);
  if (lead) {
    await col.updateOne({ _id: orderId }, { $set: { leadId: String(lead.insertedId) } });
    await bills.updateOne({ _id: bill._id }, { $set: { leadId: String(lead.insertedId) } });
  }
  await emailInvoice(claimed, client, String(bill.number), String(bill.shareToken));
  await logActivity({ name: "Razorpay", uid: "", role: "" }, "Invoices", `Sold ${label(o)} on the website (${bill.number})`, client.phone || client.email, req).catch(() => undefined);
  return claimed;
}

// Name, email and GST details typed after paying: put on the invoice and the lead (once).
export async function addBuyerDetails(orderId: string, paymentId: string, d: { name: string; email: string; company: string; gstin: string; state: string }) {
  const col = await ordersCol();
  const o = await col.findOneAndUpdate({ _id: orderId, paymentId, status: "done", detailsAt: null }, { $set: { detailsAt: new Date() } }, { returnDocument: "after" });
  if (!o || !ObjectId.isValid(o.invoiceId)) return false;
  const client: BillClient = { ...o.client, ...d };
  const stamp = new Date().toISOString();
  const bill = await (await billingCol()).findOneAndUpdate({ _id: new ObjectId(o.invoiceId) }, { $set: { client, updatedAt: stamp } }, { returnDocument: "after" });
  await col.updateOne({ _id: orderId }, { $set: { client } });
  if (ObjectId.isValid(o.leadId)) await (await leadsCol()).updateOne({ _id: new ObjectId(o.leadId) }, { $set: { name: d.name, email: d.email, updatedAt: stamp } });
  if (bill && o.emailedTo !== d.email) await emailInvoice(o, client, String(bill.number), String(bill.shareToken));
  return true;
}

// Run by the scheduler: finds payments the browser never reported (tab closed, internet dropped), so no paid order
// is missed even when the Razorpay webhook isn't set up.
export async function checkProductOrders() {
  if (!(await razorpayKeys()).enabled) return { checked: 0 };
  const col = await ordersCol();
  const list = await col.find({ status: { $in: ["created", "paid"] }, createdAt: { $gte: new Date(Date.now() - 3 * 864e5), $lte: new Date(Date.now() - 5 * 60e3) } }).sort({ checkedAt: 1 }).limit(25).toArray();
  let found = 0;
  for (const o of list) {
    try {
      const pays = await fetchOrderPayments(o._id);
      let pay = pays.find((x) => x.status === "captured") ?? pays.find((x) => x.status === "authorized");
      if (pay?.status === "authorized") pay = await capturePayment(pay.id, pay.amount);
      if (pay?.status === "captured") {
        await completeProductOrder(o._id, pay, "webhook");
        found++;
      }
    } catch (e) {
      console.error(`Checking order ${o._id} failed:`, e);
    }
    await col.updateOne({ _id: o._id }, { $set: { checkedAt: new Date() } });
  }
  return { checked: list.length, found };
}
