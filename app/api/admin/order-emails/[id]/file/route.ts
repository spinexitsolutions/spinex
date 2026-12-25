import { randomBytes } from "crypto";
import { promises as fs } from "fs";
import path from "path";
import { NextResponse } from "next/server";
import { logActivity } from "@/lib/activity";
import { getSession, guard } from "@/lib/admin-guard";
import { getContent } from "@/lib/content-server";
import { demoStorage, saveUploadToTmp } from "@/lib/demos-db";
import { DEFAULT_ORDER_EMAIL, MAX_ORDER_FILE } from "@/lib/order-email";
import { getOrderEmail, orderEmailsCol, orderFileDir, removeOrderFile } from "@/lib/order-email-db";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
type Props = { params: Promise<{ id: string }> };

// The file buyers of this product download. Sent as the request body, so a big ZIP goes straight to disk.
export async function POST(req: Request, props: Props) {
  const deny = await guard("billing");
  if (deny) return deny;
  const { id } = await props.params;
  const product = (await getContent()).products.find((p) => p.id === id);
  if (!product) return NextResponse.json({ error: "Save the product first." }, { status: 404 });
  if ((await getOrderEmail(id)).files.length >= 20) return NextResponse.json({ error: "A product can have up to 20 files. Put them in one ZIP." }, { status: 400 });
  if (!req.body) return NextResponse.json({ error: "No file was sent." }, { status: 400 });
  const declared = Number(req.headers.get("content-length") || 0);
  const tooBig = NextResponse.json({ error: "The file is bigger than 1 GB. Put it on Google Drive and paste the link instead." }, { status: 413 });
  if (declared > MAX_ORDER_FILE) return tooBig;
  const free = (await demoStorage().catch(() => ({ freeBytes: 0 }))).freeBytes;
  if (free && free < declared * 2 + 2 * 1024 ** 3) return NextResponse.json({ error: "The server is almost out of space. Paste a Google Drive link instead." }, { status: 507 });
  let name = "download.zip";
  try {
    name = decodeURIComponent(req.headers.get("x-name") || "").replace(/[\\/\u0000-\u001f]/g, "").trim().slice(0, 150) || name;
  } catch { /* keep the plain name */ }
  let saved;
  try {
    saved = await saveUploadToTmp(req.body, MAX_ORDER_FILE);
  } catch (e) {
    return e instanceof Error && e.message === "too big" ? tooBig : NextResponse.json({ error: "The upload stopped. Please try again." }, { status: 400 });
  }
  if (!saved.size || (declared && saved.size !== declared)) {
    await fs.rm(saved.file, { force: true });
    return NextResponse.json({ error: "The file didn't arrive completely. Please try again." }, { status: 400 });
  }
  const stored = `${Date.now()}-${randomBytes(8).toString("hex")}`;
  await fs.copyFile(saved.file, path.join(await orderFileDir(), stored));
  await fs.rm(saved.file, { force: true });
  const file = { id: randomBytes(6).toString("hex"), name, size: saved.size, at: new Date().toISOString(), stored };
  await (await orderEmailsCol()).updateOne({ _id: id }, { $push: { files: file }, $setOnInsert: { ...DEFAULT_ORDER_EMAIL, custom: false, link: "", attachPdf: true, access: "", keysOn: false, keys: [] } }, { upsert: true });
  await logActivity(await getSession(), "Online orders", `Uploaded ${name} for buyers of ${product.name}`, "", req);
  return NextResponse.json(await getOrderEmail(id));
}

export async function DELETE(req: Request, props: Props) {
  const deny = await guard("billing");
  if (deny) return deny;
  const { id } = await props.params;
  await removeOrderFile(id, new URL(req.url).searchParams.get("f") || "");
  await logActivity(await getSession(), "Online orders", "Removed a product's download file", "", req);
  return NextResponse.json(await getOrderEmail(id));
}
