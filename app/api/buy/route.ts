import { NextResponse } from "next/server";
import { jsonBody } from "@/lib/admin-guard";
import { clientIp, rateLimited } from "@/lib/antispam";
import { cleanTrack } from "@/lib/attribution";
import { getProfile } from "@/lib/billing-db";
import { buyNextSteps, buyOptions } from "@/lib/content";
import { getContent } from "@/lib/content-server";
import { todayIST } from "@/lib/billing";
import { applyCoupon } from "@/lib/coupons";
import { findCoupon } from "@/lib/coupons-db";
import { hasDb } from "@/lib/db";
import { startProductOrder } from "@/lib/product-orders";
import { razorpayKeys } from "@/lib/razorpay";

// "Buy now" on a product page: makes a Razorpay order, so the payment window can open at once.
export async function POST(req: Request) {
  if (!hasDb()) return NextResponse.json({ error: "Online payment is offline right now." }, { status: 503 });
  if (!(req.headers.get("content-type") || "").includes("application/json")) return NextResponse.json({ error: "Bad request." }, { status: 400 });
  if (await rateLimited(`buy:${clientIp(req)}`, 15, 10 * 60 * 1000)) return NextResponse.json({ error: "Too many tries. Please wait a few minutes." }, { status: 429 });
  const b = await jsonBody(req);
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
  try {
    const order = await startProductOrder({ productId: product.id, product: product.name, option: option.label, amountRupees: amount, coupon: code, off, nextSteps: buyNextSteps(product), track: cleanTrack(b.track) });
    return NextResponse.json({
      keyId: keys.keyId, orderId: order.id, amount: order.amount, currency: order.currency,
      name: profile.legalName, description: [product.name, option.label].filter(Boolean).join(" - ").slice(0, 200),
    });
  } catch (e) {
    console.error("Product order failed:", e);
    return NextResponse.json({ error: "Couldn't start the payment. Please try again." }, { status: 502 });
  }
}
