"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { CheckCircle2, Clock, FileText, Loader2, ShoppingBag } from "lucide-react";
import Modal from "@/components/admin/Modal";
import WhatsAppIcon from "@/components/WhatsAppIcon";
import { inr } from "@/lib/billing";
import { attributionForLead } from "@/lib/attribution";
import { loadCheckout, type RazorpayHandlerResponse } from "@/lib/razorpay-checkout";
import { track } from "@/lib/track";
import type { BuyOption } from "@/lib/content";

const OPEN = "spinex:buy";
const BUSY = "spinex:buy-busy";

// Any "Buy now" button on the page. One price: Razorpay opens at once. Several plans: pick one first.
export function BuyButton({ label, className }: { label: string; className: string }) {
  const [busy, setBusy] = useState(false);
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
        fetch("/api/buy", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ product: productId, option: option.label, track: attributionForLead() }) }),
      ]);
      const o = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(o.error || "Couldn't start the payment.");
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
              <span className="font-display text-lg font-semibold">{inr(o.amount, 0)}</span>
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
