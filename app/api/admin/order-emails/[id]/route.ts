import { NextResponse } from "next/server";
import { logActivity } from "@/lib/activity";
import { getSession, guard, jsonBody } from "@/lib/admin-guard";
import { cleanOrderText } from "@/lib/order-email";
import { getOrderEmail, orderEmailsCol } from "@/lib/order-email-db";
import { usedKeys } from "@/lib/product-orders";

export const dynamic = "force-dynamic";

export async function PUT(req: Request, props: { params: Promise<{ id: string }> }) {
  const deny = await guard("billing");
  if (deny) return deny;
  const id = String((await props.params).id).slice(0, 80);
  const b = await jsonBody(req);
  const link = id === "default" ? "" : String(b.link ?? "").trim().slice(0, 1000);
  if (link && !/^https:\/\/[^\s]+\.[^\s]+$/i.test(link)) return NextResponse.json({ error: "The download link should start with https://" }, { status: 400 });
  const extra: { attachPdf: boolean; access: string; keysOn: boolean; keys?: string[] } = { attachPdf: b.attachPdf !== false, access: String(b.access ?? "").replace(/\r/g, "").trim().slice(0, 3000), keysOn: !!b.keysOn };
  // The list is sent only when it was edited. Ones already given to a buyer are dropped, so nobody gets a used login.
  if (Array.isArray(b.keys)) {
    const list = Array.from(new Set(b.keys.map((x) => String(x).trim().slice(0, 500)).filter(Boolean))).slice(0, 5000);
    const used = await usedKeys(id, list);
    extra.keys = list.filter((x) => !used.has(x));
  }
  await (await orderEmailsCol()).updateOne({ _id: id }, { $set: { ...cleanOrderText(b), custom: id === "default" || !!b.custom, link, ...(id === "default" ? {} : extra) }, $setOnInsert: { files: [], ...(id === "default" ? { attachPdf: true, access: "", keysOn: false, keys: [] } : {}), ...("keys" in extra || id === "default" ? {} : { keys: [] }) } }, { upsert: true });
  await logActivity(await getSession(), "Online orders", id === "default" ? "Changed the order email" : "Changed a product's order email or download", "", req);
  return NextResponse.json(await getOrderEmail(id));
}
