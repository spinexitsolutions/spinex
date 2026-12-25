import { NextResponse } from "next/server";
import { logActivity } from "@/lib/activity";
import { getSession, guard, jsonBody } from "@/lib/admin-guard";
import { cleanOrderText } from "@/lib/order-email";
import { getOrderEmail, orderEmailsCol } from "@/lib/order-email-db";

export const dynamic = "force-dynamic";

export async function PUT(req: Request, props: { params: Promise<{ id: string }> }) {
  const deny = await guard("billing");
  if (deny) return deny;
  const id = String((await props.params).id).slice(0, 80);
  const b = await jsonBody(req);
  const link = id === "default" ? "" : String(b.link ?? "").trim().slice(0, 1000);
  if (link && !/^https:\/\/[^\s]+\.[^\s]+$/i.test(link)) return NextResponse.json({ error: "The download link should start with https://" }, { status: 400 });
  await (await orderEmailsCol()).updateOne({ _id: id }, { $set: { ...cleanOrderText(b), custom: id === "default" || !!b.custom, link }, $setOnInsert: { file: null } }, { upsert: true });
  await logActivity(await getSession(), "Online orders", id === "default" ? "Changed the order email" : "Changed a product's order email or download", "", req);
  return NextResponse.json(await getOrderEmail(id));
}
