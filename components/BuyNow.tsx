"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { CheckCircle2, Clock, FileText, Loader2, ShoppingBag, TicketPercent, X } from "lucide-react";
import Modal from "@/components/admin/Modal";
import WhatsAppIcon from "@/components/WhatsAppIcon";
import { inr } from "@/lib/billing";
import { attributionForLead } from "@/lib/attribution";
import { loadCheckout, type RazorpayHandlerResponse } from "@/lib/razorpay-checkout";
import { track } from "@/lib/track";
import type { BuyOption } from "@/lib/content";

const OPEN = "spinex:buy";
const BUSY = "spinex:buy-busy";

// The coupon applied on this page, shared by the buttons, the coupon box and the payment.
type Applied = { product: string; code: string; prices: Record<string, number> } | null;
let applied: Applied = null;
const COUPON = "spinex:coupon";
const setCoupon = (c: Applied) => {
  applied = c;
  window.dispatchEvent(new Event(COUPON));
};
function useCoupon() {
  const [c, set] = useState<Applied>(null);
  useEffect(() => {
    const on = () => set(applied);
    on();
    window.addEventListener(COUPON, on);
    return () => window.removeEventListener(COUPON, on);
  }, []);
  return c;
}

// "Have a coupon?" under the Buy now button. A link with ?coupon=CODE applies it by itself.
export function CouponBox({ productId, options }: { productId: string; options: BuyOption[] }) {
  const coupon = useCoupon();
  const [open, setOpen] = useState(false);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const apply = useCallback(async (value: string) => {
    if (!value.trim()) return;
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/buy/coupon", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ product: productId, code: value }) });
      const d = await res.json().catch(() => ({}));
      if (res.ok) setCoupon({ product: productId, code: d.code, prices: d.prices });
      else setError(d.error || "Couldn't check the coupon. Please try again.");
    } catch {
      setError("Couldn't check the coupon. Please try again.");
    }
    setBusy(false);
  }, [productId]);
  useEffect(() => {
    if (applied && applied.product !== productId) setCoupon(null); // came from another product's page
    const fromLink = new URLSearchParams(window.location.search).get("coupon");
    if (fromLink && !applied) {
      setCode(fromLink.toUpperCase());
      setOpen(true);
      void apply(fromLink);
    }
  }, [productId, apply]);

  if (coupon) {
    const o = options.find((x) => coupon.prices[x.label] !== undefined);
    const saved = o ? o.amount - coupon.prices[o.label] : 0;
    return (
      <p className="mt-4 inline-flex flex-wrap items-center gap-x-2.5 gap-y-1 rounded-full bg-emerald-400/15 py-2 pl-4 pr-2 text-sm text-emerald-200" role="status">
        <TicketPercent size={16} /> <span><b>{coupon.code}</b> applied{options.length === 1 && o ? <>: you save {inr(saved, 0)} <s className="ml-1 text-white/45">{inr(o.amount, 0)}</s></> : null}</span>
        <button type="button" onClick={() => { setCoupon(null); setCode(""); setOpen(false); }} aria-label="Remove coupon" className="grid h-7 w-7 place-items-center rounded-full hover:bg-white/10"><X size={14} /></button>
      </p>
    );
  }
  if (!open) return <button type="button" onClick={() => setOpen(true)} className="mt-4 flex items-center gap-2 text-sm font-medium text-lav-200 hover:text-white"><TicketPercent size={16} /> Have a coupon?</button>;
  return (
    <form onSubmit={(e) => { e.preventDefault(); void apply(code); }} className="mt-4 max-w-sm">
      <div className="flex items-center rounded-full border border-white/20 bg-white/[0.06] p-1 pl-4 focus-within:border-lav-300">
        <input autoFocus value={code} onChange={(e) => { setCode(e.target.value.toUpperCase()); setError(""); }} placeholder="Coupon code" aria-label="Coupon code" aria-invalid={!!error} autoComplete="off" className="min-w-0 flex-1 bg-transparent text-sm uppercase tracking-wide text-white outline-none placeholder:normal-case placeholder:tracking-normal placeholder:text-white/45" />
        <button disabled={busy || !code.trim()} className="inline-flex h-9 items-center gap-1.5 rounded-full bg-white px-4 text-sm font-semibold text-ink transition hover:bg-lav-100 disabled:opacity-60">{busy && <Loader2 size={14} className="animate-spin" />} Apply</button>
      </div>
      {error && <p className="mt-2 pl-4 text-sm text-red-300" role="alert">{error}</p>}
    </form>
  );
}

// Any "Buy now" button on the page. One price: Razorpay opens at once. Several plans: pick one first.
export function BuyButton({ options, className }: { options: BuyOption[]; className: string }) {
  const [busy, setBusy] = useState(false);
  const coupon = useCoupon();
  const prices = options.map((o) => coupon?.prices[o.label] ?? o.amount);
  const label = `Buy now · ${options.length > 1 ? "from " : ""}${inr(Math.min(...prices), 0)}`;
  useEffect(() => {
    const on = (e: Event) => setBusy(!!(e as CustomEvent<boolean>).detail);
    window.addEventListener(BUSY, on);
    return () => window.removeEventListener(BUSY, on);
  }, []);
  return (
    <button type="button" disabled={busy} onPointerEnter={() => void loadCheckout()} onClick={() => window.dispatchEvent(new Event(OPEN))} className={`${className} disabled:opacity-70`} data-buy-now="razorpay">
      {busy ? <Loader2 size={17} className="animate-spin" /> : <ShoppingBag size={17} />} {label}
    </button>
  );
}

type Step = "" | "plans" | "check" | "done" | "pending" | "error";

export default function BuyDialog({ productId, product, options, whatsapp }: { productId: string; product: string; options: BuyOption[]; whatsapp: string }) {
  const [step, setStep] = useState<Step>("");
  const [text, setText] = useState("");
  const [invoice, setInvoice] = useState("");
  const [paid, setPaid] = useState<RazorpayHandlerResponse | null>(null);
  const [form, setForm] = useState({ name: "", email: "", company: "", gstin: "" });
  const [gst, setGst] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [formError, setFormError] = useState("");
  const starting = useRef(false);
  const coupon = useCoupon();

  const setBusy = (on: boolean) => {
    starting.current = on;
    window.dispatchEvent(new CustomEvent(BUSY, { detail: on }));
  };

  const confirm = useCallback(async (r: RazorpayHandlerResponse, amount: number) => {
    setBusy(false);
    setPaid(r);
    setStep("check");
    let d: { ok?: boolean; invoice?: string; message?: string } = {};
    try {
      const v = await fetch("/api/buy/verify", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ orderId: r.razorpay_order_id, paymentId: r.razorpay_payment_id, signature: r.razorpay_signature }) });
      d = await v.json().catch(() => ({}));
    } catch {
      // Paid, but our check couldn't run. The scheduler and the webhook pick it up.
    }
    if (d.ok) {
      track("purchase", { transaction_id: r.razorpay_payment_id, value: amount / 100, currency: "INR", product });
      setInvoice(d.invoice || "");
      setStep("done");
    } else {
      setText(`${d.message || "Your payment went through but we couldn't confirm it yet. Please don't pay again."} Payment ID: ${r.razorpay_payment_id}`);
      setStep("pending");
    }
  }, [product]);

  const pay = useCallback(async (option: BuyOption) => {
    if (starting.current) return;
    setBusy(true);
    try {
      const [loaded, res] = await Promise.all([
        loadCheckout(),
        fetch("/api/buy", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ product: productId, option: option.label, coupon: applied?.product === productId && applied.prices[option.label] !== undefined ? applied.code : "", track: attributionForLead() }) }),
      ]);
      const o = await res.json().catch(() => ({}));
      if (!res.ok) {
        if (o.coupon) setCoupon(null); // expired or used up since it was applied
        throw new Error(o.coupon ? `${o.error} The price is back to normal.` : o.error || "Couldn't start the payment.");
      }
      if (!loaded || !window.Razorpay) throw new Error("The payment window couldn't load. Check your internet and try again.");
      track("begin_checkout", { value: o.amount / 100, currency: "INR", product });
      const rz = new window.Razorpay({
        key: o.keyId, order_id: o.orderId, amount: o.amount, currency: o.currency, name: o.name, description: o.description,
        theme: { color: "#6e59d9" },
        modal: { ondismiss: () => setBusy(false) },
        handler: (r: RazorpayHandlerResponse) => void confirm(r, o.amount),
      });
      setStep("");
      rz.open();
    } catch (e) {
      setBusy(false);
      setText(e instanceof Error && e.message !== "Failed to fetch" ? e.message : "Couldn't start the payment. Check your internet and try again.");
      setStep("error");
    }
  }, [productId, product, confirm]);

  useEffect(() => {
    const start = () => (options.length > 1 ? setStep("plans") : void pay(options[0]));
    // Product cards link here with #buy.
    const fromHash = () => {
      if (window.location.hash !== "#buy") return;
      history.replaceState(null, "", window.location.pathname + window.location.search);
      start();
    };
    window.addEventListener(OPEN, start);
    window.addEventListener("hashchange", fromHash);
    fromHash();
    return () => {
      window.removeEventListener(OPEN, start);
      window.removeEventListener("hashchange", fromHash);
    };
    // The plans of a page don't change while it is open.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pay]);

  const close = useCallback(() => setStep((s) => (s === "check" ? s : "")), []);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!paid) return;
    setSaving(true);
    setFormError("");
    try {
      const res = await fetch("/api/buy/details", {
        method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ ...form, ...(gst ? {} : { company: "", gstin: "" }), orderId: paid.razorpay_order_id, paymentId: paid.razorpay_payment_id, signature: paid.razorpay_signature }),
      });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(d.error || "Couldn't save. Please try again.");
      setSaved(true);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Couldn't save. Please try again.");
    }
    setSaving(false);
  };
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const wa = (msg: string) => (whatsapp ? `https://wa.me/${whatsapp}?text=${encodeURIComponent(msg)}` : "");

  return (
    <Modal open={!!step} title={step === "plans" ? `Buy ${product}` : "Payment"} onClose={close}>
      {step === "plans" && (
        <div className="grid gap-2.5">
          {options.map((o) => (
            <button key={o.label} type="button" onClick={() => void pay(o)} className="flex items-center gap-4 rounded-2xl border border-line px-5 py-4 text-left transition hover:border-lav-500 hover:bg-lav-100/50">
              <span className="flex-1 font-medium">{o.label}</span>
              {coupon?.prices[o.label] !== undefined && <s className="text-sm text-muted">{inr(o.amount, 0)}</s>}
              <span className="font-display text-lg font-semibold">{inr(coupon?.prices[o.label] ?? o.amount, 0)}</span>
            </button>
          ))}
        </div>
      )}
      {step === "check" && <p className="flex items-center justify-center gap-3 py-14 text-muted" role="status"><Loader2 className="animate-spin" size={20} /> Confirming your payment. Please keep this page open.</p>}
      {step === "error" && (
        <div role="alert">
          <p className="rounded-xl bg-red-50 px-4 py-3 text-red-700">{text}</p>
          <div className="mt-5 flex flex-wrap gap-3">
            <button type="button" onClick={() => (options.length > 1 ? setStep("plans") : (setStep(""), void pay(options[0])))} className="btn-dark">Try again</button>
            {whatsapp && <a href={wa(`Hi, I want to buy ${product} but the online payment isn't working for me.`)} target="_blank" rel="noreferrer" className="btn-ghost"><WhatsAppIcon size={17} /> Buy on WhatsApp</a>}
          </div>
        </div>
      )}
      {(step === "done" || step === "pending") && (
        <div>
          <div className="text-center" role="status">
            {step === "done" ? <CheckCircle2 className="mx-auto text-emerald-600" size={48} /> : <Clock className="mx-auto text-amber-600" size={48} />}
            <p className="mt-4 font-display text-2xl font-semibold tracking-tight">{step === "done" ? "Payment successful. Thank you!" : "Payment is being confirmed"}</p>
            {step === "pending" && <p className="mx-auto mt-2 max-w-sm text-muted">{text}</p>}
          </div>
          {step === "done" && !saved && (
            <form onSubmit={save} className="mt-6 grid gap-4 rounded-2xl bg-lav-100/40 p-5">
              <p className="font-medium">Where should we send your invoice?</p>
              <label className="block"><span className="mb-1.5 block text-sm font-medium">Your name</span><input className="input" required value={form.name} onChange={set("name")} autoComplete="name" /></label>
              <label className="block"><span className="mb-1.5 block text-sm font-medium">Email</span><input className="input" required type="email" value={form.email} onChange={set("email")} autoComplete="email" /></label>
              <label className="flex items-center gap-2.5 text-sm"><input type="checkbox" checked={gst} onChange={(e) => setGst(e.target.checked)} className="h-4 w-4 accent-lav-600" /> Add my company and GSTIN</label>
              {gst && <label className="block"><span className="mb-1.5 block text-sm font-medium">Company name</span><input className="input" required value={form.company} onChange={set("company")} autoComplete="organization" /></label>}
              {gst && <label className="block"><span className="mb-1.5 block text-sm font-medium">GSTIN</span><input className="input uppercase" required maxLength={15} value={form.gstin} onChange={set("gstin")} /></label>}
              {formError && <p className="text-sm text-red-600" role="alert">{formError}</p>}
              <button disabled={saving} className="btn-dark disabled:opacity-60">{saving && <Loader2 size={16} className="animate-spin" />} Send my invoice</button>
            </form>
          )}
          {saved && <p className="mt-3 text-center text-muted">Your invoice is on its way to {form.email}.</p>}
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            {invoice && <a href={invoice} target="_blank" rel="noreferrer" className="btn-ghost"><FileText size={17} /> View invoice</a>}
            {whatsapp && <a href={wa(`Hi, I just bought ${product} on your website. Payment ID: ${paid?.razorpay_payment_id ?? ""}`)} target="_blank" rel="noreferrer" className="btn-ghost"><WhatsAppIcon size={17} /> Message us</a>}
          </div>
        </div>
      )}
    </Modal>
  );
}
