import { NextResponse } from "next/server";
import { jsonBody } from "@/lib/admin-guard";
import { checkHuman } from "@/lib/antispam";
import { cleanTrack } from "@/lib/attribution";
import { getProfile } from "@/lib/billing-db";
import { INDIAN_STATES, stateFromGstin, validGstin } from "@/lib/billing";
import { buyNextSteps, buyOptions } from "@/lib/content";
import { getContent } from "@/lib/content-server";
import { hasDb } from "@/lib/db";
import { checkPhone, isEmail, PHONE_HELP } from "@/lib/phone";
import { startProductOrder } from "@/lib/product-orders";
import { razorpayKeys } from "@/lib/razorpay";

// "Buy now" on a product page: checks the buyer's details and makes a Razorpay order.
export async function POST(req: Request) {
  if (!hasDb()) return NextResponse.json({ error: "Online payment is offline right now. Please message us on WhatsApp." }, { status: 503 });
  if (!(req.headers.get("content-type") || "").includes("application/json")) return NextResponse.json({ error: "Bad request." }, { status: 400 });
  const b = await jsonBody(req);
  const human = await checkHuman(req, b, "buy", 10);
  if (!human.ok) return NextResponse.json({ error: human.error || "Please wait a moment and try again." }, { status: human.silent ? 400 : human.status });

  const s = (k: string, max: number) => String(b[k] ?? "").trim().slice(0, max);
  const name = s("name", 120), email = s("email", 160).toLowerCase(), company = s("company", 160), gstin = s("gstin", 15).toUpperCase();
  const phone = checkPhone(s("phone", 30));
  const state = gstin ? stateFromGstin(gstin) : s("state", 60);
  const errors: Record<string, string> = {};
  if (!name) errors.name = "Enter your name.";
  if (!phone.ok) errors.phone = PHONE_HELP;
  if (!isEmail(email)) errors.email = "Enter a correct email address. Your invoice is sent there.";
  if (gstin && !validGstin(gstin)) errors.gstin = "Check the GSTIN. It has 15 letters and numbers.";
  else if (!INDIAN_STATES.includes(state)) errors.state = "Choose your state.";
  if (Object.keys(errors).length) return NextResponse.json({ error: "Please check the marked fields.", errors }, { status: 400 });

  const [content, keys, profile] = await Promise.all([getContent(), razorpayKeys(), getProfile()]);
  const product = content.products.find((p) => p.id === s("product", 80));
  const option = product && buyOptions(product).find((o) => o.label === s("option", 120));
  if (!product || !option) return NextResponse.json({ error: "The price of this product has changed. Please refresh the page." }, { status: 400 });
  if (!keys.enabled) return NextResponse.json({ error: "Online payment isn't available right now. Please message us on WhatsApp." }, { status: 400 });

  try {
    const order = await startProductOrder({
      productId: product.id, product: product.name, option: option.label, amountRupees: option.amount, nextSteps: buyNextSteps(product),
      client: { name, email, phone: phone.tel, company, gstin, state, address: "" }, track: cleanTrack(b.track),
    });
    return NextResponse.json({
      keyId: keys.keyId, orderId: order.id, amount: order.amount, currency: order.currency,
      name: profile.legalName, description: [product.name, option.label].filter(Boolean).join(" - ").slice(0, 200),
      prefill: { name, email, contact: phone.tel },
    });
  } catch (e) {
    console.error("Product order failed:", e);
    return NextResponse.json({ error: "Couldn't start the payment. Please try again, or message us on WhatsApp." }, { status: 502 });
  }
}
