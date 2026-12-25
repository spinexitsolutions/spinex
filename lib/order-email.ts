// The email a buyer gets after paying (Money → Online orders → Email). Pure code: the admin preview and the real
// email are made by the same function, so what you see is what is sent.
export type OrderEmailText = { subject: string; heading: string; body: string; downloadLabel: string; showSummary: boolean; showInvoice: boolean; footer: string };
export type OrderFile = { name: string; size: number; at: string };
export type OrderEmailDoc = OrderEmailText & {
  id: string; // "default" or a product id
  custom: boolean; // this product has its own text (else the common one is used)
  link: string; // where the source code is (Drive, GitHub, Dropbox…); never sent to the website's pages
  file: OrderFile | null; // or a file kept on our server
};

export const DEFAULT_ORDER_EMAIL: OrderEmailText = {
  subject: "Your order: {product}",
  heading: "Thank you, {name}!",
  body: "We received your payment of {amount} for {product}.\n\nUse the button below to download it. Your invoice is ready too.\n\nOur team will contact you within one working day to help you set it up. If you need anything, just reply to this email.",
  downloadLabel: "Download source code",
  showSummary: true,
  showInvoice: true,
  footer: "Spinex IT Solutions, Jaipur\nspinexitsolutions.com",
};

export type OrderVars = { name: string; product: string; plan: string; amount: string; invoice: string; payment_id: string; coupon: string; email: string; phone: string; date: string; download: string };
export const ORDER_VARS: [keyof OrderVars, string][] = [
  ["name", "Buyer's first name"], ["product", "Product"], ["plan", "Plan bought"], ["amount", "Amount paid"], ["invoice", "Invoice number"], ["payment_id", "Razorpay payment ID"],
  ["date", "Date"], ["coupon", "Coupon used"], ["email", "Buyer's email"], ["phone", "Buyer's mobile"], ["download", "Download link"],
];
export const SAMPLE_VARS: OrderVars = { name: "Rahul", product: "WABA Panel 2026", plan: "One-time payment", amount: "₹9,999", invoice: "INV/2026-27/042", payment_id: "pay_QxSample12345", coupon: "DIWALI20", email: "rahul@example.com", phone: "+91 98765 43210", date: "26 Dec 2026", download: "https://spinexitsolutions.com/api/buy/download/sample" };

export function cleanOrderText(b: Record<string, unknown>): OrderEmailText {
  const s = (k: keyof OrderEmailText, max: number) => String(b[k] ?? "").replace(/\r/g, "").trim().slice(0, max);
  const d = DEFAULT_ORDER_EMAIL;
  return {
    subject: s("subject", 200).replace(/\n/g, " ") || d.subject, heading: s("heading", 200), body: s("body", 8000) || d.body, downloadLabel: s("downloadLabel", 60) || d.downloadLabel,
    showSummary: b.showSummary !== false, showInvoice: b.showInvoice !== false, footer: s("footer", 500),
  };
}

const esc = (t: string) => t.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
const fill = (t: string, v: OrderVars) => t.replace(/\{(\w+)\}/g, (m, k: string) => (k in v ? v[k as keyof OrderVars] : m));
// **bold** and links work in the text; everything else is shown as typed.
const rich = (t: string) =>
  esc(t).replace(/\*\*([^*\n]+)\*\*/g, "<b>$1</b>").replace(/(https?:\/\/[^\s<]+[^\s<.,;:!?)])/g, '<a href="$1" style="color:#6E59D9">$1</a>');

export function renderOrderEmail(t: OrderEmailText, v: OrderVars, o: { invoiceUrl: string; hasDownload: boolean }) {
  const subject = fill(t.subject, v).replace(/\s+/g, " ").trim();
  // Without a file or link, sentences about the download are left out: they would promise something that isn't there.
  const keep = (line: string) => (/\bdownload\b/i.test(line) ? line.split(/(?<=[.!?])\s+/).filter((x) => !/\bdownload\b/i.test(x)).join(" ") : line);
  const bodyText = o.hasDownload ? t.body : t.body.split("\n").map(keep).join("\n");
  const paras = fill(bodyText, v).split(/\n{2,}/).map((p) => p.trim()).filter(Boolean);
  const rows: [string, string][] = [["Product", v.product], ["Plan", v.plan], ["Amount paid", v.amount], ["Coupon", v.coupon], ["Invoice", v.invoice], ["Payment ID", v.payment_id], ["Date", v.date]];
  const shown = rows.filter(([, x]) => x);
  const heading = fill(t.heading, v);
  const btn = (label: string, url: string, main: boolean) =>
    `<a href="${esc(url)}" style="display:inline-block;margin:0 8px 10px 0;padding:13px 24px;border-radius:999px;font-weight:bold;font-size:15px;text-decoration:none;${main ? "background:#6E59D9;color:#ffffff" : "background:#ffffff;color:#120F1B;border:1px solid #D9D3E8"}">${esc(label)}</a>`;
  const buttons = `${o.hasDownload ? btn(t.downloadLabel, v.download, true) : ""}${t.showInvoice ? btn("View invoice", o.invoiceUrl, !o.hasDownload) : ""}`;
  const html = `<!doctype html><html><body style="margin:0;background:#F3F1F8;padding:24px 12px;font-family:Arial,Helvetica,sans-serif;color:#120F1B">
<div style="max-width:580px;margin:0 auto">
  <div style="background:#120F1B;color:#ffffff;padding:22px 28px;border-radius:20px 20px 0 0;font-size:18px;font-weight:bold">Spinex IT Solutions</div>
  <div style="background:#ffffff;padding:30px 28px;border-radius:0 0 20px 20px">
    ${heading ? `<h1 style="margin:0 0 16px;font-size:25px;line-height:1.25">${esc(heading)}</h1>` : ""}
    ${paras.map((p) => `<p style="margin:0 0 15px;font-size:15.5px;line-height:1.65;white-space:pre-line">${rich(p)}</p>`).join("")}
    ${buttons ? `<div style="margin:24px 0 14px">${buttons}</div>` : ""}
    ${t.showSummary ? `<table role="presentation" cellspacing="0" cellpadding="0" style="width:100%;margin-top:12px;background:#F8F6FD;border-radius:14px;font-size:14px">${shown.map(([k, x], i) => `<tr><td style="padding:${i ? 7 : 14}px 8px ${i === shown.length - 1 ? 14 : 7}px 18px;color:#625C74">${k}</td><td style="padding:${i ? 7 : 14}px 18px ${i === shown.length - 1 ? 14 : 7}px 8px;text-align:right;font-weight:bold;word-break:break-word">${esc(x)}</td></tr>`).join("")}</table>` : ""}
  </div>
  ${t.footer ? `<p style="margin:18px 0 0;text-align:center;font-size:12.5px;line-height:1.6;color:#7A738C;white-space:pre-line">${rich(fill(t.footer, v))}</p>` : ""}
</div></body></html>`;
  const text = [heading, ...paras.map((p) => p.replace(/\*\*/g, "")), o.hasDownload ? `${t.downloadLabel}: ${v.download}` : "", t.showInvoice ? `View invoice: ${o.invoiceUrl}` : "", t.showSummary ? shown.map(([k, x]) => `${k}: ${x}`).join("\n") : "", fill(t.footer, v)].filter(Boolean).join("\n\n");
  return { subject, html, text };
}

export const fileSize = (n: number) => (n >= 1024 ** 3 ? `${(n / 1024 ** 3).toFixed(1)} GB` : n >= 1024 ** 2 ? `${(n / 1024 ** 2).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);
export const MAX_ORDER_FILE = 1024 ** 3; // 1 GB
