// Server only. "Buy now" on product pages: a Razorpay order for a product, and what happens once it is paid
// (a paid invoice, the buyer's email, the lead marked won, the usual payment alert to the team).
import { ObjectId } from "mongodb";
import { getDb } from "./db";
import { logActivity } from "./activity";
import { billingCol, getProfile, newToken, nextNumber, sellerNow } from "./billing-db";
import { inr, todayIST, type BillClient, type BillDoc } from "./billing";
import type { LeadTrack } from "./attribution";
import { leadsCol } from "./lead-db";
import { emailPerson } from "./notify";
import { capturePayment, createProductRzpOrder, fetchOrderPayments, razorpayKeys, recordPayment, type RzpPayment } from "./razorpay";
import { SITE_URL } from "./site";

export type ProductOrder = {
  _id: string; // Razorpay order id
  productId: string;
  product: string;
  option: string;
  amount: number; // paise
  client: BillClient;
  leadId: string;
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

// Starts a purchase. The amount always comes from the saved product, never from the browser.
export async function startProductOrder(p: { productId: string; product: string; option: string; amountRupees: number; client: BillClient; nextSteps: string; track: LeadTrack }) {
  const amount = Math.round(p.amountRupees * 100);
  const order = await createProductRzpOrder(amount, label(p));
  const stamp = new Date().toISOString();
  // Someone who starts buying but doesn't finish is still a lead worth calling.
  const leads = await leadsCol();
  const message = `Pressed Buy now: ${label(p)}, ${inr(p.amountRupees, 0)}. Not paid yet.`;
  const since = new Date(Date.now() - 3 * 864e5).toISOString();
  const open = await leads.findOne({ source: "checkout", email: p.client.email, services: p.product, status: "new", createdAt: { $gte: since } });
  let leadId = open ? String(open._id) : "";
  if (open) await leads.updateOne({ _id: open._id }, { $set: { message, name: p.client.name, phone: p.client.phone, value: String(Math.round(p.amountRupees)), updatedAt: stamp } });
  else {
    const { insertedId } = await leads.insertOne({
      name: p.client.name, phone: p.client.phone, email: p.client.email, services: p.product, budget: "", message, plan: "", source: "checkout", status: "new",
      value: String(Math.round(p.amountRupees)), followUp: "", followUpNote: "", assignedTo: "", assignedName: "", notes: "", track: p.track, createdAt: stamp, updatedAt: stamp,
    });
    leadId = String(insertedId);
  }
  await (await ordersCol()).insertOne({
    _id: order.id, productId: p.productId, product: p.product, option: p.option, amount, client: p.client, leadId, status: "created",
    paymentId: "", method: "", invoiceId: "", invoiceToken: "", nextSteps: p.nextSteps, createdAt: new Date(), paidAt: null, checkedAt: null,
  });
  return order;
}

export const findProductOrder = async (orderId: string) => (await ordersCol()).findOne({ _id: orderId });

// Called for a captured payment, from the browser, the webhook and the hourly check. Safe to call again.
export async function completeProductOrder(orderId: string, pay: Pick<RzpPayment, "id" | "amount" | "method">, source: "checkout" | "webhook", req?: Request) {
  const col = await ordersCol();
  const order = await col.findOneAndUpdate({ _id: orderId, status: "created" }, { $set: { status: "paid", paymentId: pay.id, method: pay.method || "", paidAt: new Date() } }, { returnDocument: "after" });
  const o = order ?? (await col.findOne({ _id: orderId }));
  if (!o) return null;
  if (o.status === "done" && o.paymentId === pay.id) return o;
  // The browser and the webhook often report the same payment within a second: the first one does the work.
  // If it was cut off, the scheduler finishes the job a few minutes later.
  if (!order && o.status === "paid" && o.paidAt && Date.now() - new Date(o.paidAt).getTime() < 2 * 60e3) return o;

  const bills = await billingCol();
  let bill = await bills.findOne({ productOrderId: orderId });
  if (!bill) {
    const [profile, seller] = await Promise.all([getProfile(), sellerNow()]);
    const date = todayIST();
    const stamp = new Date().toISOString();
    const paid = o.amount / 100;
    // The price on the website includes GST, so the invoice shows the price before tax and the GST inside it.
    const gst = seller.gstin && o.client.state !== "Outside India" ? profile.defaultGst : 0;
    const doc: Omit<BillDoc, "id"> & { productOrderId: string } = {
      type: "invoice", number: await nextNumber("invoice", date, profile), date, dueDate: date, status: "unpaid", client: o.client,
      items: [{ id: "p1", description: label(o), sac: profile.defaultSac, qty: 1, rate: Math.round((paid / (1 + gst / 100)) * 100) / 100, gst }],
      discount: 0, notes: "Paid online on our website.", terms: "", paid: 0, leadId: o.leadId, fromQuote: "", fromQuoteNumber: "", invoiceId: "",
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
  const claimed = await col.findOneAndUpdate({ _id: orderId, status: "paid" }, { $set: { status: "done", invoiceId: billId, invoiceToken: String(bill.shareToken) } }, { returnDocument: "after" });
  if (!claimed) return (await col.findOne({ _id: orderId })) ?? o;
  const now = new Date().toISOString();
  if (ObjectId.isValid(o.leadId)) {
    await (await leadsCol()).updateOne({ _id: new ObjectId(o.leadId) }, { $set: { status: "won", message: `Bought ${label(o)} for ${inr(o.amount / 100, 0)} on the website. Paid by ${pay.method || "online payment"}. Invoice ${bill.number}.`, updatedAt: now } }).catch(() => undefined);
  }
  const first = o.client.name.split(" ")[0] || "there";
  await emailPerson(
    o.client.email,
    `Payment received: ${o.product} (${bill.number})`,
    "Thank you, your payment is received",
    [`Hi ${first},`, `We received ${inr(o.amount / 100)} for ${label(o)}.\nPayment ID: ${pay.id}\nInvoice: ${bill.number}`, o.nextSteps, "Reply to this email if you need anything."],
    { label: "View your invoice", url: `${SITE_URL}/d/${bill.shareToken}` },
  ).catch(() => false);
  await logActivity({ name: "Razorpay", uid: "", role: "" }, "Invoices", `Sold ${label(o)} on the website (${bill.number})`, o.client.company || o.client.name, req).catch(() => undefined);
  return claimed;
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
