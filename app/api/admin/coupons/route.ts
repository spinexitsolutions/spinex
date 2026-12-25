import { NextResponse } from "next/server";
import { logActivity } from "@/lib/activity";
import { getSession, guard, jsonBody } from "@/lib/admin-guard";
import { buyLinkOut, buyOptions } from "@/lib/content";
import { getContent } from "@/lib/content-server";
import { cleanCode, cleanCoupon } from "@/lib/coupons";
import { couponsCol, toCoupon } from "@/lib/coupons-db";
import { refreshSite } from "@/lib/refresh";

export const dynamic = "force-dynamic";

export async function GET() {
  const deny = await guard("billing", "view");
  if (deny) return deny;
  const [docs, content] = await Promise.all([(await couponsCol()).find({}).sort({ createdAt: -1 }).limit(500).toArray(), getContent()]);
  const products = content.products.filter((p) => p.name).map((p) => ({ id: p.id, name: p.name, price: buyLinkOut(p) ? 0 : Math.min(...buyOptions(p).map((o) => o.amount), Infinity) })).map((p) => ({ ...p, price: Number.isFinite(p.price) ? p.price : 0 }));
  return NextResponse.json({ coupons: docs.map(toCoupon), products });
}

export async function POST(req: Request) {
  const deny = await guard("billing");
  if (deny) return deny;
  const b = await jsonBody(req);
  const code = cleanCode(b.code);
  if (code.length < 3) return NextResponse.json({ error: "Write a code of at least 3 letters or numbers." }, { status: 400 });
  const c = cleanCoupon(b);
  if (!c.ok) return NextResponse.json({ error: c.error }, { status: 400 });
  try {
    await (await couponsCol()).insertOne({ _id: code, ...c.data, used: 0, given: 0, createdAt: new Date().toISOString() });
  } catch (e) {
    if ((e as { code?: number }).code === 11000) return NextResponse.json({ error: `${code} already exists. Open it to change it, or use another code.` }, { status: 409 });
    throw e;
  }
  await logActivity(await getSession(), "Coupons", `Added coupon ${code}`, "", req);
  refreshSite("content");
  return NextResponse.json({ ok: true }, { status: 201 });
}
