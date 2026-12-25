import { NextResponse } from "next/server";
import { jsonBody } from "@/lib/admin-guard";
import { clientIp, rateLimited } from "@/lib/antispam";
import { stateFromGstin, validGstin } from "@/lib/billing";
import { isEmail } from "@/lib/phone";
import { addBuyerDetails } from "@/lib/product-orders";
import { checkoutSignatureOk } from "@/lib/razorpay";

// After paying: the buyer's name, email and (optional) GSTIN for the invoice. Razorpay's signature proves it is their payment.
export async function POST(req: Request) {
  if (!(req.headers.get("content-type") || "").includes("application/json")) return NextResponse.json({ error: "Bad request." }, { status: 400 });
  if (await rateLimited(`buy-details:${clientIp(req)}`, 20, 60 * 60 * 1000)) return NextResponse.json({ error: "Too many tries." }, { status: 429 });
  const b = await jsonBody(req);
  const s = (k: string, max: number) => String(b[k] ?? "").trim().slice(0, max);
  const orderId = s("orderId", 60), paymentId = s("paymentId", 60);
  if (!orderId || !paymentId || !(await checkoutSignatureOk(orderId, paymentId, s("signature", 200)))) return NextResponse.json({ error: "Bad request." }, { status: 400 });
  const gstin = s("gstin", 20).toUpperCase();
  const d = { name: s("name", 120), email: s("email", 160).toLowerCase(), company: s("company", 160), gstin, state: stateFromGstin(gstin) };
  if (!d.name) return NextResponse.json({ error: "Enter your name." }, { status: 400 });
  if (!isEmail(d.email)) return NextResponse.json({ error: "Check the email address." }, { status: 400 });
  if (gstin && !validGstin(gstin)) return NextResponse.json({ error: "Check the GSTIN. It has 15 letters and numbers." }, { status: 400 });
  if (!(await addBuyerDetails(orderId, paymentId, d))) return NextResponse.json({ error: "These details are already saved. Message us to change them." }, { status: 400 });
  return NextResponse.json({ ok: true });
}
