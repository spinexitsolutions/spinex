import { NextResponse } from "next/server";
import { guard, jsonBody } from "@/lib/admin-guard";
import { smtpSettings } from "@/lib/notify";
import { SAMPLE_VARS } from "@/lib/order-email";
import { sendOrderEmail } from "@/lib/order-email-db";
import { getContent } from "@/lib/content-server";
import { SITE_URL } from "@/lib/site";

// Sends the saved email with sample details to your own alert address.
export async function POST(req: Request) {
  const deny = await guard("billing");
  if (deny) return deny;
  const id = String((await jsonBody(req)).id ?? "default");
  const to = (await smtpSettings()).NOTIFY_EMAIL;
  if (!to) return NextResponse.json({ error: "Add your alert email in Connections → Email alerts first." }, { status: 400 });
  const product = (await getContent()).products.find((p) => p.id === id);
  const { download: _d, ...vars } = { ...SAMPLE_VARS, ...(product ? { product: product.name } : {}) };
  void _d;
  const r = await sendOrderEmail(to, id, vars, { invoiceUrl: SITE_URL, downloadToken: "test-link-works-only-in-real-orders", key: "", accountUrl: `${SITE_URL}/portal/login` }, true);
  return r.ok ? NextResponse.json({ to }) : NextResponse.json({ error: r.error }, { status: 502 });
}
