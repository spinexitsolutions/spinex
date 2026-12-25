import { NextResponse } from "next/server";
import { logActivity } from "@/lib/activity";
import { getSession, guard, jsonBody } from "@/lib/admin-guard";
import { cleanCode, cleanCoupon } from "@/lib/coupons";
import { couponsCol } from "@/lib/coupons-db";
import { refreshSite } from "@/lib/refresh";

type Props = { params: Promise<{ code: string }> };

export async function PATCH(req: Request, props: Props) {
  const deny = await guard("billing");
  if (deny) return deny;
  const code = cleanCode((await props.params).code);
  const c = cleanCoupon(await jsonBody(req));
  if (!c.ok) return NextResponse.json({ error: c.error }, { status: 400 });
  const r = await (await couponsCol()).updateOne({ _id: code }, { $set: c.data });
  if (!r.matchedCount) return NextResponse.json({ error: "Coupon not found." }, { status: 404 });
  await logActivity(await getSession(), "Coupons", `Changed coupon ${code}`, "", req);
  refreshSite("content");
  return NextResponse.json({ ok: true });
}

export async function DELETE(req: Request, props: Props) {
  const deny = await guard("billing");
  if (deny) return deny;
  const code = cleanCode((await props.params).code);
  await (await couponsCol()).deleteOne({ _id: code });
  await logActivity(await getSession(), "Coupons", `Deleted coupon ${code}`, "", req);
  refreshSite("content");
  return NextResponse.json({ ok: true });
}
