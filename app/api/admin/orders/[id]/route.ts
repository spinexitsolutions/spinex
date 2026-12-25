import { NextResponse } from "next/server";
import { logActivity } from "@/lib/activity";
import { getSession, guard, jsonBody } from "@/lib/admin-guard";
import { isEmail } from "@/lib/phone";
import { checkOneOrder, emailOrder, findProductOrder, setDownloadOff } from "@/lib/product-orders";
import { fetchOrderPayments } from "@/lib/razorpay";

export const dynamic = "force-dynamic";
type Props = { params: Promise<{ id: string }> };
const okId = (id: string) => /^order_\w{6,40}$/.test(id);

// Every payment try on this order, straight from Razorpay (method, bank reference, fee, refund, why it failed).
export async function GET(_req: Request, props: Props) {
  const deny = await guard("billing", "view");
  if (deny) return deny;
  const { id } = await props.params;
  if (!okId(id) || !(await findProductOrder(id))) return NextResponse.json({ error: "Order not found." }, { status: 404 });
  try {
    const list = await fetchOrderPayments(id);
    return NextResponse.json(list.map((p) => ({
      id: p.id, status: p.status, amount: p.amount / 100, method: p.method, email: p.email ?? "", contact: p.contact ?? "", at: p.created_at ? new Date(p.created_at * 1000).toISOString() : "",
      via: p.vpa || p.bank || p.wallet || (p.card ? [p.card.network, p.card.type, p.card.last4 && `ending ${p.card.last4}`].filter(Boolean).join(" ") : ""),
      reference: p.acquirer_data?.rrn || p.acquirer_data?.bank_transaction_id || p.acquirer_data?.auth_code || p.acquirer_data?.transaction_id || "",
      fee: (p.fee ?? 0) / 100, tax: (p.tax ?? 0) / 100, refunded: (p.amount_refunded ?? 0) / 100, error: p.error_description ?? "",
    })));
  } catch (e) {
    return NextResponse.json({ error: `Razorpay didn't answer: ${e instanceof Error ? e.message : "try again"}` }, { status: 502 });
  }
}

export async function POST(req: Request, props: Props) {
  const deny = await guard("billing");
  if (deny) return deny;
  const { id } = await props.params;
  const order = okId(id) ? await findProductOrder(id) : null;
  if (!order) return NextResponse.json({ error: "Order not found." }, { status: 404 });
  const b = await jsonBody(req);
  const session = await getSession();
  if (b.action === "check") {
    const found = await checkOneOrder(order);
    return NextResponse.json({ found });
  }
  if (order.status !== "done") return NextResponse.json({ error: "This order isn't paid yet." }, { status: 400 });
  if (b.action === "email") {
    const to = String(b.email ?? order.client.email).trim().toLowerCase();
    if (!isEmail(to)) return NextResponse.json({ error: "Check the email address." }, { status: 400 });
    const r = await emailOrder(order, to);
    if (!r.ok) return NextResponse.json({ error: r.error }, { status: 502 });
    await logActivity(session, "Online orders", `Sent the order email for ${order.product} again`, to, req);
    return NextResponse.json({ ok: true });
  }
  if (b.action === "download") {
    await setDownloadOff(id, !!b.off);
    await logActivity(session, "Online orders", `${b.off ? "Turned off" : "Turned on"} the download of ${order.product}`, order.client.name, req);
    return NextResponse.json({ ok: true });
  }
  return NextResponse.json({ error: "Bad request." }, { status: 400 });
}
