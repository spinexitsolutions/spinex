import { createReadStream, promises as fs } from "fs";
import { Readable } from "stream";
import { hasDb } from "@/lib/db";
import { clientIp, rateLimited } from "@/lib/antispam";
import { downloadItems, emailForProduct, orderFilePath } from "@/lib/order-email-db";
import { noteDownload, orderByDownload } from "@/lib/product-orders";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const say = (title: string, text: string, status: number) =>
  new Response(`<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${title}</title><body style="margin:0;min-height:100vh;display:grid;place-items:center;background:#120F1B;color:#fff;font-family:system-ui,sans-serif;text-align:center;padding:24px;box-sizing:border-box"><div style="max-width:420px"><h1 style="font-size:26px;margin:0 0 10px">${title}</h1><p style="color:rgba(255,255,255,.65);line-height:1.6;margin:0 0 24px">${text}</p><a href="/contact" style="background:#fff;color:#120F1B;padding:13px 24px;border-radius:999px;font-weight:600;text-decoration:none">Contact us</a></div></body>`, { status, headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" } });

const esc = (t: string) => t.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
// All files of an order on one page.
const listPage = (product: string, items: { name: string; note: string; url: string }[], login: string) =>
  new Response(`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${esc(product)}: your files</title><style>body{margin:0;min-height:100vh;box-sizing:border-box;display:grid;place-items:center;background:#120F1B;color:#120F1B;font-family:system-ui,-apple-system,"Segoe UI",sans-serif;padding:24px}main{background:#fff;border-radius:26px;padding:30px;width:100%;max-width:520px;box-sizing:border-box}h1{font-size:25px;letter-spacing:-.02em;margin:0 0 6px}p{color:#625C74;margin:0;line-height:1.55}a.f{display:flex;gap:14px;align-items:center;justify-content:space-between;text-decoration:none;color:inherit;border:1px solid #E6E2EF;border-radius:16px;padding:14px 16px;margin-top:10px}a.f:hover,a.f:focus-visible{border-color:#6E59D9;background:#F8F6FD;outline:0}b{display:block;word-break:break-word;font-size:15px}small{color:#7A738C}span.g{background:#6E59D9;color:#fff;font-weight:600;font-size:14px;border-radius:99px;padding:9px 16px;flex:none}pre{white-space:pre-wrap;word-break:break-word;font:inherit;font-size:15px;line-height:1.7;background:#F8F6FD;border-radius:16px;padding:16px;margin:8px 0 0}h2{font-size:15px;margin:24px 0 0}</style><main><h1>${esc(product)}</h1><p>Your files are ready. Keep this link private.</p><div style="margin-top:18px">${items.map((f) => `<a class="f" href="${esc(f.url)}"><span><b>${esc(f.name)}</b><small>${esc(f.note)}</small></span><span class="g">Download</span></a>`).join("")}</div>${login ? `<h2>Your login details</h2><pre>${esc(login)}</pre>` : ""}</main></html>`, { headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store", "referrer-policy": "no-referrer" } });

// The buyer's private download link from the order email.
export async function GET(req: Request, props: { params: Promise<{ token: string }> }) {
  const token = String((await props.params).token || "");
  if (!hasDb() || !/^[A-Za-z0-9_-]{20,60}$/.test(token)) return say("Link not found", "Please open the link from your order email again.", 404);
  if (await rateLimited(`order-dl:${clientIp(req)}`, 60, 60 * 60 * 1000)) return say("Please wait a while", "This link was opened too many times.", 429);
  const order = await orderByDownload(token);
  if (!order) return say("Link not found", "Please open the link from your order email again.", 404);
  if (order.downloadOff) return say("This download is turned off", "Message us and we will help you.", 410);
  const { own } = await emailForProduct(order.productId);
  const items = downloadItems(own, token);
  if (!items.length) return say("Your download is being prepared", "Message us and we will send it to you.", 404);
  const pick = new URL(req.url).searchParams.get("f") || (items.length === 1 ? new URL(items[0].url).searchParams.get("f") : "");
  if (!pick) return listPage(order.product, items, [own.access, order.key].filter(Boolean).join("\n\n"));
  if (pick === "link" && own.link) {
    await noteDownload(order._id);
    return new Response(null, { status: 302, headers: { location: own.link, "cache-control": "no-store", "referrer-policy": "no-referrer" } });
  }
  const d = await orderFilePath(order.productId, pick);
  if (!d) return say("This file was changed", "Open the main link from your order email to see the latest files.", 404);
  const st = await fs.stat(d.path).catch(() => null);
  if (!st) return say("Your download is being prepared", "Message us and we will send it to you.", 404);
  const headers: Record<string, string> = {
    "content-type": "application/octet-stream", "accept-ranges": "bytes", "cache-control": "private, no-store", "x-robots-tag": "noindex",
    "content-disposition": `attachment; filename="${d.name.replace(/[^\w.() -]/g, "_")}"; filename*=UTF-8''${encodeURIComponent(d.name)}`,
  };
  // A stopped download can carry on where it was.
  const m = req.headers.get("range")?.match(/^bytes=(\d+)-(\d*)$/);
  const start = m ? Number(m[1]) : 0;
  const end = m?.[2] ? Math.min(Number(m[2]), st.size - 1) : st.size - 1;
  if (start > end) return new Response(null, { status: 416, headers: { ...headers, "content-range": `bytes */${st.size}` } });
  if (start === 0) await noteDownload(order._id);
  return new Response(Readable.toWeb(createReadStream(d.path, { start, end })) as unknown as ReadableStream, {
    status: m ? 206 : 200, headers: { ...headers, "content-length": String(end - start + 1), ...(m ? { "content-range": `bytes ${start}-${end}/${st.size}` } : {}) },
  });
}
