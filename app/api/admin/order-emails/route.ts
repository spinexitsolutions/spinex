import { NextResponse } from "next/server";
import { guard } from "@/lib/admin-guard";
import { buyLinkOut, buyOptions } from "@/lib/content";
import { getContent } from "@/lib/content-server";
import { allOrderEmails, getOrderEmail } from "@/lib/order-email-db";

export const dynamic = "force-dynamic";

export async function GET() {
  const deny = await guard("billing", "view");
  if (deny) return deny;
  const [emails, common, content] = await Promise.all([allOrderEmails(), getOrderEmail("default"), getContent()]);
  const products = content.products.filter((p) => p.name && !buyLinkOut(p)).map((p) => ({ id: p.id, name: p.name, sold: buyOptions(p).length > 0 })).sort((a, b) => Number(b.sold) - Number(a.sold));
  return NextResponse.json({ emails: { ...emails, default: common }, products });
}
