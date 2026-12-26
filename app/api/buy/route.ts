import { NextResponse } from "next/server";
import { jsonBody } from "@/lib/admin-guard";
import { clientIp, rateLimited } from "@/lib/antispam";
import { cleanTrack } from "@/lib/attribution";
import { getProfile } from "@/lib/billing-db";
import { buyOptions } from "@/lib/content";
import { getContent } from "@/lib/content-server";
import { INDIAN_STATES, buyGstOf, stateFromGstin, todayIST, validGstin, withGst } from "@/lib/billing";
import { checkPhone, isEmail, PHONE_HELP } from "@/lib/phone";
import { applyCoupon } from "@/lib/coupons";
import { findCoupon } from "@/lib/coupons-db";
import { hasDb } from "@/lib/db";
import { startProductOrder } from "@/lib/product-orders";
import { razorpayKeys } from "@/lib/razorpay";

// "Buy now" on a product page: checks the buyer's details and makes a Razorpay order.
export async function POST(req: Request) {
  if (!hasDb()) return NextResponse.json({ error: "Online payment is offline right now." }, { status: 503 });
  if (!(req.headers.get("content-type") || "").includes("application/json")) return NextResponse.json({ error: "Bad request." }, { status: 400 });
  if (await rateLimited(`buy:${clientIp(req)}`, 15, 10 * 60 * 1000)) return NextResponse.json({ error: "Too many tries. Please wait a few minutes." }, { status: 429 });
  const b = await jsonBody(req);
  const f = (k: string, max: number) => String(b[k] ?? "").trim().slice(0, max);
  const name = f("name", 120), email = f("email", 160).toLowerCase(), company = f("company", 160), gstin = f("gstin", 20).toUpperCase();
  const phone = checkPhone(f("phone", 30));
  const errors: Record<string, string> = {};
  if (!name) errors.name = "Enter your name.";
  if (!phone.ok) errors.phone = PHONE_HELP;
  if (!isEmail(email)) errors.email = "Enter a correct email address. Your order is sent there.";
  if (gstin && !validGstin(gstin)) errors.gstin = "Check the GSTIN. It has 15 letters and numbers.";
  if (Object.keys(errors).length) return NextResponse.json({ error: "Please check the marked fields.", errors }, { status: 400 });
  const client = { name, email, phone: phone.tel, company, gstin, state: stateFromGstin(gstin) || (INDIAN_STATES.includes(f("state", 60)) && f("state", 60) !== "Outside India" ? f("state", 60) : ""), address: "" };
  const [content, keys, profile] = await Promise.all([getContent(), razorpayKeys(), getProfile()]);
  const product = content.products.find((p) => p.id === String(b.product ?? ""));
  const option = product && buyOptions(product).find((o) => o.label === String(b.option ?? ""));
  if (!product || !option) return NextResponse.json({ error: "The price of this product has changed. Please refresh the page." }, { status: 400 });
  if (!keys.enabled) return NextResponse.json({ error: "Online payment isn't available right now." }, { status: 400 });
  // The coupon is worked out again here, so the price can't be changed from the browser.
  let amount = option.amount, off = 0, code = "";
  if (b.coupon) {
    const coupon = await findCoupon(b.coupon);
    const r = coupon ? applyCoupon(coupon, product.id, option.amount, todayIST()) : null;
    if (!coupon || !r?.ok) return NextResponse.json({ error: r && !r.ok ? r.error : "This coupon isn't valid any more.", coupon: true }, { status: 400 });
    ({ amount, off } = r);
    code = coupon.code;
  }
  // GST is added after the coupon. The buyer's state decides CGST + SGST or IGST on the invoice.
  const rule = buyGstOf(profile);
  if (rule && !client.state) return NextResponse.json({ error: "Please check the marked fields.", errors: { state: "Choose your state." } }, { status: 400 });
  const { tax, total } = withGst(amount, rule);
  try {
    const order = await startProductOrder({ productId: product.id, product: product.name, option: option.label, amountRupees: total, gst: rule?.extra ? { base: amount, rate: rule.rate, tax } : null, coupon: code, off, client, track: cleanTrack(b.track) });
    return NextResponse.json({
      keyId: keys.keyId, orderId: order.id, amount: order.amount, currency: order.currency,
      name: profile.legalName, description: [product.name, option.label].filter(Boolean).join(" - ").slice(0, 200),
      prefill: { name, email, contact: phone.tel },
    });
  } catch (e) {
    console.error("Product order failed:", e);
    return NextResponse.json({ error: "Couldn't start the payment. Please try again." }, { status: 502 });
  }
}
