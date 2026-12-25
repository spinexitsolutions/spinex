// Server only: the email texts, and the private link or file each product's buyers get.
// These are kept apart from the website content, which every visitor's browser receives.
import { promises as fs } from "fs";
import path from "path";
import { getDb } from "./db";
import { demoDir } from "./demos-db";
import { lastEmailError, sendMail, smtpSettings } from "./notify";
import { DEFAULT_ORDER_EMAIL, renderOrderEmail, type OrderEmailDoc, type OrderVars } from "./order-email";
import { SITE_URL } from "./site";

type Doc = Omit<OrderEmailDoc, "id"> & { _id: string; stored?: string };
export const orderEmailsCol = async () => (await getDb()).collection<Doc>("order_emails");

const blank = (id: string): OrderEmailDoc => ({ ...DEFAULT_ORDER_EMAIL, id, custom: false, link: "", file: null });
export async function getOrderEmail(id: string): Promise<OrderEmailDoc> {
  const d = await (await orderEmailsCol()).findOne({ _id: id });
  if (!d) return blank(id);
  const { _id, stored: _s, ...rest } = d;
  void _s;
  return { ...blank(id), ...rest, id: _id };
}
export async function allOrderEmails() {
  return Object.fromEntries((await (await orderEmailsCol()).find({}).toArray()).map(({ _id, stored: _s, ...rest }) => { void _s; return [_id, { ...blank(_id), ...rest, id: _id }]; })) as Record<string, OrderEmailDoc>;
}

// The product's own text when it has one, else the common text; the download always belongs to the product.
export async function emailForProduct(productId: string) {
  const [own, common] = await Promise.all([getOrderEmail(productId), getOrderEmail("default")]);
  return { text: own.custom ? own : common, hasDownload: !!(own.link || own.file) };
}

export async function orderFileDir() {
  const dir = path.join(await demoDir(), "order-files");
  await fs.mkdir(dir, { recursive: true });
  return dir;
}
export async function productDownload(productId: string) {
  const d = await (await orderEmailsCol()).findOne({ _id: productId });
  if (d?.file && d.stored) return { type: "file" as const, name: d.file.name, path: path.join(await orderFileDir(), path.basename(d.stored)) };
  return d?.link ? { type: "link" as const, url: d.link } : null;
}
export async function removeOrderFile(productId: string) {
  const col = await orderEmailsCol();
  const d = await col.findOneAndUpdate({ _id: productId }, { $set: { file: null }, $unset: { stored: "" } });
  if (d?.stored) await fs.rm(path.join(await orderFileDir(), path.basename(d.stored)), { force: true }).catch(() => undefined);
}

export async function sendOrderEmail(to: string, productId: string, vars: Omit<OrderVars, "download">, p: { invoiceUrl: string; downloadToken: string }, test = false) {
  const { text, hasDownload } = await emailForProduct(productId);
  const mail = renderOrderEmail(text, { ...vars, download: hasDownload ? `${SITE_URL}/api/buy/download/${p.downloadToken}` : "" }, { invoiceUrl: p.invoiceUrl, hasDownload });
  const s = await smtpSettings();
  if (!s.SMTP_HOST || !s.SMTP_USER || !s.SMTP_PASS) return { ok: false, error: "Email isn't set up (Connections → Email alerts)." };
  try {
    await sendMail({ from: `"Spinex IT Solutions" <${s.SMTP_USER}>`, replyTo: s.NOTIFY_EMAIL || s.SMTP_USER, to, subject: `${test ? "[Test] " : ""}${mail.subject}`, html: mail.html, text: mail.text });
    return { ok: true, error: "" };
  } catch (e) {
    console.error("Order email failed:", e);
    return { ok: false, error: lastEmailError() || "The email couldn't be sent." };
  }
}
