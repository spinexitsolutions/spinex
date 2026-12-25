// Server only: the email texts, and the private link or file each product's buyers get.
// These are kept apart from the website content, which every visitor's browser receives.
import { promises as fs } from "fs";
import path from "path";
import { getDb } from "./db";
import { demoDir } from "./demos-db";
import { lastEmailError, sendMail, smtpSettings } from "./notify";
import { DEFAULT_ORDER_EMAIL, fileSize, renderOrderEmail, type OrderEmailDoc, type OrderFile, type OrderVars } from "./order-email";
import { SITE_URL } from "./site";

type Doc = Omit<OrderEmailDoc, "id" | "files"> & { _id: string; files: (OrderFile & { stored: string })[] };
export const orderEmailsCol = async () => (await getDb()).collection<Doc>("order_emails");

const blank = (id: string): OrderEmailDoc => ({ ...DEFAULT_ORDER_EMAIL, id, custom: false, link: "", files: [], attachPdf: true, access: "", keysOn: false, keys: [] });
// The name on the disk stays on the server.
const toDoc = ({ _id, files, ...rest }: Doc): OrderEmailDoc => ({ ...blank(_id), ...rest, id: _id, files: (files ?? []).map(({ stored: _s, ...f }) => { void _s; return f; }) });
export async function getOrderEmail(id: string): Promise<OrderEmailDoc> {
  const d = await (await orderEmailsCol()).findOne({ _id: id });
  return d ? toDoc(d) : blank(id);
}
export async function allOrderEmails() {
  return Object.fromEntries((await (await orderEmailsCol()).find({}).toArray()).map((d) => [d._id, toDoc(d)])) as Record<string, OrderEmailDoc>;
}

// The product's own text when it has one, else the common text; the download always belongs to the product.
export async function emailForProduct(productId: string) {
  const [own, common] = await Promise.all([getOrderEmail(productId), getOrderEmail("default")]);
  return { text: own.custom ? own : common, own, hasDownload: !!(own.link || own.files.length) };
}

export async function orderFileDir() {
  const dir = path.join(await demoDir(), "order-files");
  await fs.mkdir(dir, { recursive: true });
  return dir;
}
export async function orderFilePath(productId: string, fileId: string) {
  const f = (await (await orderEmailsCol()).findOne({ _id: productId }))?.files?.find((x) => x.id === fileId);
  return f ? { name: f.name, path: path.join(await orderFileDir(), path.basename(f.stored)) } : null;
}
export async function removeOrderFile(productId: string, fileId: string) {
  const before = await (await orderEmailsCol()).findOneAndUpdate({ _id: productId }, { $pull: { files: { id: fileId } } });
  const f = before?.files?.find((x) => x.id === fileId);
  if (f) await fs.rm(path.join(await orderFileDir(), path.basename(f.stored)), { force: true }).catch(() => undefined);
}

// The next unused login or licence key of a product, taken in one step so two buyers never get the same one.
export async function takeKey(productId: string) {
  const before = await (await orderEmailsCol()).findOneAndUpdate({ _id: productId, keysOn: true, "keys.0": { $exists: true } }, { $pop: { keys: -1 } });
  if (before) return { on: true, key: before.keys[0], left: before.keys.length - 1 };
  return { on: !!(await getOrderEmail(productId)).keysOn, key: "", left: 0 };
}

// What a buyer can download, with links that carry their private token.
export function downloadItems(own: OrderEmailDoc, token: string) {
  const url = `${SITE_URL}/api/buy/download/${token}`;
  return [
    ...own.files.map((f) => ({ name: f.name, note: fileSize(f.size), url: `${url}?f=${f.id}` })),
    ...(own.link ? [{ name: own.files.length ? "More files" : "Source code", note: "opens a link", url: `${url}?f=link` }] : []),
  ];
}

const MAX_ATTACH = 10 * 1024 * 1024; // bigger PDFs stay as download links: mail servers refuse large emails
async function pdfAttachments(own: OrderEmailDoc) {
  if (!own.attachPdf) return [];
  const out: { filename: string; path: string; contentType: string }[] = [];
  let total = 0;
  for (const f of own.files) {
    if (!/\.pdf$/i.test(f.name) || total + f.size > MAX_ATTACH) continue;
    const p = await orderFilePath(own.id, f.id);
    if (!p || !(await fs.access(p.path).then(() => true, () => false))) continue;
    total += f.size;
    out.push({ filename: f.name, path: p.path, contentType: "application/pdf" });
  }
  return out;
}

export async function sendOrderEmail(to: string, productId: string, vars: Omit<OrderVars, "download">, p: { invoiceUrl: string; downloadToken: string; key: string; accountUrl: string; downloadOff?: boolean }, test = false) {
  const { text, own } = await emailForProduct(productId);
  const items = p.downloadOff ? [] : downloadItems(own, p.downloadToken);
  const mail = renderOrderEmail(text, { ...vars, download: items.length ? `${SITE_URL}/api/buy/download/${p.downloadToken}` : "" }, { invoiceUrl: p.invoiceUrl, items, login: [own.access, p.key].filter(Boolean).join("\n\n"), accountUrl: p.accountUrl });
  const s = await smtpSettings();
  if (!s.SMTP_HOST || !s.SMTP_USER || !s.SMTP_PASS) return { ok: false, error: "Email isn't set up (Connections → Email alerts)." };
  try {
    await sendMail({ from: `"Spinex IT Solutions" <${s.SMTP_USER}>`, replyTo: s.NOTIFY_EMAIL || s.SMTP_USER, to, subject: `${test ? "[Test] " : ""}${mail.subject}`, html: mail.html, text: mail.text, attachments: p.downloadOff ? [] : await pdfAttachments(own) }, { socketTimeout: 60000 });
    return { ok: true, error: "" };
  } catch (e) {
    console.error("Order email failed:", e);
    return { ok: false, error: lastEmailError() || "The email couldn't be sent." };
  }
}
