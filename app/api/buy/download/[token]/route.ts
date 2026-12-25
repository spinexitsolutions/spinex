import { createReadStream, promises as fs } from "fs";
import { Readable } from "stream";
import { hasDb } from "@/lib/db";
import { clientIp, rateLimited } from "@/lib/antispam";
import { productDownload } from "@/lib/order-email-db";
import { noteDownload, orderByDownload } from "@/lib/product-orders";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const say = (title: string, text: string, status: number) =>
  new Response(`<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${title}</title><body style="margin:0;min-height:100vh;display:grid;place-items:center;background:#120F1B;color:#fff;font-family:system-ui,sans-serif;text-align:center;padding:24px;box-sizing:border-box"><div style="max-width:420px"><h1 style="font-size:26px;margin:0 0 10px">${title}</h1><p style="color:rgba(255,255,255,.65);line-height:1.6;margin:0 0 24px">${text}</p><a href="/contact" style="background:#fff;color:#120F1B;padding:13px 24px;border-radius:999px;font-weight:600;text-decoration:none">Contact us</a></div></body>`, { status, headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" } });

// The buyer's private download link from the order email.
export async function GET(req: Request, props: { params: Promise<{ token: string }> }) {
  const token = String((await props.params).token || "");
  if (!hasDb() || !/^[A-Za-z0-9_-]{20,60}$/.test(token)) return say("Link not found", "Please open the link from your order email again.", 404);
  if (await rateLimited(`order-dl:${clientIp(req)}`, 60, 60 * 60 * 1000)) return say("Please wait a while", "This link was opened too many times.", 429);
  const order = await orderByDownload(token);
  if (!order) return say("Link not found", "Please open the link from your order email again.", 404);
  if (order.downloadOff) return say("This download is turned off", "Message us and we will help you.", 410);
  const d = await productDownload(order.productId);
  if (!d) return say("Your download is being prepared", "Message us and we will send it to you.", 404);
  if (d.type === "link") {
    await noteDownload(order._id);
    return new Response(null, { status: 302, headers: { location: d.url, "cache-control": "no-store", "referrer-policy": "no-referrer" } });
  }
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
