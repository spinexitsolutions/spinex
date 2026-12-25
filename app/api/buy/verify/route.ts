import { NextResponse } from "next/server";
import { jsonBody } from "@/lib/admin-guard";
import { clientIp, rateLimited } from "@/lib/antispam";
import { emailForProduct } from "@/lib/order-email-db";
import { completeProductOrder, findProductOrder } from "@/lib/product-orders";
import { capturePayment, checkoutSignatureOk, fetchPayment } from "@/lib/razorpay";

const pending = (message: string) => NextResponse.json({ ok: false, pending: true, message });

// After Checkout says "paid": check Razorpay's signature, confirm the payment with Razorpay itself, then make the invoice.
export async function POST(req: Request) {
  if (!(req.headers.get("content-type") || "").includes("application/json")) return NextResponse.json({ error: "Bad request." }, { status: 400 });
  if (await rateLimited(`buy-verify:${clientIp(req)}`, 40, 60 * 60 * 1000)) return NextResponse.json({ error: "Too many tries." }, { status: 429 });
  const b = await jsonBody(req);
  const orderId = String(b.orderId ?? "");
  const paymentId = String(b.paymentId ?? "");
  if (!/^order_\w{6,40}$/.test(orderId) || !/^pay_\w{6,40}$/.test(paymentId)) return NextResponse.json({ error: "Bad request." }, { status: 400 });
  if (!(await checkoutSignatureOk(orderId, paymentId, String(b.signature ?? "")))) return NextResponse.json({ error: "We couldn't confirm this payment." }, { status: 400 });
  if (!(await findProductOrder(orderId))) return NextResponse.json({ error: "Order not found." }, { status: 404 });
  try {
    let pay = await fetchPayment(paymentId);
    if (pay.order_id !== orderId) return NextResponse.json({ error: "This payment belongs to another order." }, { status: 400 });
    if (pay.status === "authorized") pay = await capturePayment(paymentId, pay.amount);
    if (pay.status !== "captured") return pending("Your bank is still confirming the payment. We'll email your invoice as soon as it is done. Please don't pay again.");
    const done = await completeProductOrder(orderId, pay, "checkout", req);
    return NextResponse.json({ ok: true, invoice: done?.invoiceToken ? `/d/${done.invoiceToken}` : "", download: done?.status === "done" && (await emailForProduct(done.productId)).hasDownload ? `/api/buy/download/${done.downloadToken}` : "" });
  } catch (e) {
    console.error("Product payment check failed:", e);
    return pending("Payment received. Your invoice will reach your email shortly. Please don't pay again.");
  }
}
