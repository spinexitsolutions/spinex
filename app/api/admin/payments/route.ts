import { NextResponse } from "next/server";
import { guard } from "@/lib/admin-guard";
import { listPayments } from "@/lib/customers";
import { listOrders } from "@/lib/product-orders";

export const dynamic = "force-dynamic";

// Payments: every payment, with the Buy now orders so a row can open its full order.
export async function GET() {
  const deny = await guard("billing", "view");
  if (deny) return deny;
  const orders = await listOrders();
  const { rows, live } = await listPayments(orders);
  return NextResponse.json({ rows, live, orders });
}
