import { NextResponse } from "next/server";
import { guard } from "@/lib/admin-guard";
import { listCustomers } from "@/lib/customers";

export const dynamic = "force-dynamic";

// Customers: everyone who paid, with all they bought.
export async function GET() {
  const deny = await guard("billing", "view");
  if (deny) return deny;
  return NextResponse.json(await listCustomers());
}
