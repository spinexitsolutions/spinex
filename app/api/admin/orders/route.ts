import { NextResponse } from "next/server";
import { guard } from "@/lib/admin-guard";
import { listOrders } from "@/lib/product-orders";

export const dynamic = "force-dynamic";

// Money → Online orders: everyone who paid (or started to) with Buy now.
export async function GET() {
  const deny = await guard("billing", "view");
  if (deny) return deny;
  return NextResponse.json(await listOrders());
}
