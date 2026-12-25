import { NextResponse } from "next/server";
import { jsonBody } from "@/lib/admin-guard";
import { clientIp, rateLimited } from "@/lib/antispam";
import { todayIST } from "@/lib/billing";
import { buyOptions } from "@/lib/content";
import { getContent } from "@/lib/content-server";
import { applyCoupon } from "@/lib/coupons";
import { findCoupon } from "@/lib/coupons-db";
import { hasDb } from "@/lib/db";

// "Apply" on a product page: the new price of each plan. The payment itself works the price out again.
export async function POST(req: Request) {
  if (!hasDb()) return NextResponse.json({ error: "Coupons aren't available right now." }, { status: 503 });
  if (!(req.headers.get("content-type") || "").includes("application/json")) return NextResponse.json({ error: "Bad request." }, { status: 400 });
  if (await rateLimited(`coupon:${clientIp(req)}`, 20, 10 * 60 * 1000)) return NextResponse.json({ error: "Too many tries. Please wait a few minutes." }, { status: 429 });
  const b = await jsonBody(req);
  const product = (await getContent()).products.find((p) => p.id === String(b.product ?? ""));
  const options = product ? buyOptions(product) : [];
  if (!product || !options.length) return NextResponse.json({ error: "Please refresh the page and try again." }, { status: 400 });
  const coupon = await findCoupon(b.code);
  if (!coupon) return NextResponse.json({ error: "This coupon isn't valid." }, { status: 400 });
  const today = todayIST();
  const prices: Record<string, number> = {};
  let error = "";
  for (const o of options) {
    const r = applyCoupon(coupon, product.id, o.amount, today);
    if (r.ok) prices[o.label] = r.amount;
    else error ||= r.error;
  }
  if (!Object.keys(prices).length) return NextResponse.json({ error }, { status: 400 });
  return NextResponse.json({ code: coupon.code, prices });
}
