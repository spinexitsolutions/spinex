"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { CheckCircle2, Clock, FileText, Loader2, Lock, ShoppingBag } from "lucide-react";
import Modal from "@/components/admin/Modal";
import HumanCheck from "@/components/HumanCheck";
import { useContent } from "@/components/ContentProvider";
import WhatsAppIcon from "@/components/WhatsAppIcon";
import { INDIAN_STATES, inr } from "@/lib/billing";
import { attributionForLead } from "@/lib/attribution";
import { checkPhone, isEmail, PHONE_HELP } from "@/lib/phone";
import { loadCheckout, type RazorpayHandlerResponse } from "@/lib/razorpay-checkout";
import { track } from "@/lib/track";
import type { BuyOption } from "@/lib/content";

type Form = { name: string; phone: string; email: string; state: string; company: string; gstin: string };
const OPEN = "spinex:buy";

// Any "Buy now" button on the page: opens the one BuyDialog below.
export function BuyButton({ label, className }: { label: string; className: string }) {
  return (
    <button type="button" onClick={() => window.dispatchEvent(new Event(OPEN))} className={className} data-buy-now="razorpay">
      <ShoppingBag size={17} /> {label}
    </button>
  );
}

// Buyer's details, then Razorpay's payment window (UPI, cards, netbanking, wallets).
export default function BuyDialog({ productId, product, options, whatsapp }: { productId: string; product: string; options: BuyOption[]; whatsapp: string }) {
  const [open, setOpen] = useState(false);
  const [pick, setPick] = useState(0);
  const [form, setForm] = useState<Form>({ name: "", phone: "", email: "", state: "Rajasthan", company: "", gstin: "" });
  const [gst, setGst] = useState(false);
  const [errors, setErrors] = useState<Partial<Record<keyof Form, string>>>({});
  const [error, setError] = useState("");
  const [busy, setBusy] = useState("");
  const [done, setDone] = useState<{ ok: boolean; text: string; invoice?: string } | null>(null);
  const { turnstileKey } = useContent();
  const cfToken = useRef("");
  const [hcKey, setHcKey] = useState(0);
  const startedAt = useRef(0);
  const option = options[pick] ?? options[0];

  useEffect(() => {
    const show = () => {
      startedAt.current = Date.now();
      setOpen(true);
      void loadCheckout();
    };
    window.addEventListener(OPEN, show);
    // Product cards link here with #buy.
    const fromHash = () => { if (window.location.hash === "#buy") show(); };
    fromHash();
    window.addEventListener("hashchange", fromHash);
    return () => {
      window.removeEventListener(OPEN, show);
      window.removeEventListener("hashchange", fromHash);
    };
  }, []);

  const close = useCallback(() => {
    if (busy === "check") return; // don't lose the result while the payment is being confirmed
    setOpen(false);
    setError("");
    if (window.location.hash === "#buy") history.replaceState(null, "", window.location.pathname + window.location.search);
    if (done) setDone(null);
  }, [busy, done]);

  const set = (k: keyof Form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    setForm((f) => ({ ...f, [k]: e.target.value }));
    setErrors((x) => ({ ...x, [k]: undefined }));
  };

  const confirm = async (r: RazorpayHandlerResponse, orderAmount: number) => {
    setBusy("check");
    let d: { ok?: boolean; invoice?: string; message?: string; error?: string } = {};
    try {
      const v = await fetch("/api/buy/verify", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ orderId: r.razorpay_order_id, paymentId: r.razorpay_payment_id, signature: r.razorpay_signature }) });
      d = await v.json().catch(() => ({}));
    } catch {
      // Paid, but our check couldn't run. The scheduler and the webhook pick it up.
    }
    setBusy("");
    if (d.ok) {
      track("purchase", { transaction_id: r.razorpay_payment_id, value: orderAmount / 100, currency: "INR", product });
      setDone({ ok: true, text: `Your invoice is also on its way to ${form.email}.`, invoice: d.invoice });
    } else setDone({ ok: false, text: `${d.message || "Your payment went through but we couldn't confirm it yet. We'll email your invoice shortly. Please don't pay again."} Payment ID: ${r.razorpay_payment_id}` });
  };

  const pay = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const website = (e.currentTarget.elements.namedItem("website") as HTMLInputElement | null)?.value ?? "";
    const errs: typeof errors = {};
    if (!form.name.trim()) errs.name = "Enter your name.";
    if (!checkPhone(form.phone).ok) errs.phone = PHONE_HELP;
    if (!isEmail(form.email)) errs.email = "Enter a correct email address. Your invoice is sent there.";
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setBusy("start");
    setError("");
    try {
      if (!(await loadCheckout()) || !window.Razorpay) throw new Error("The payment window couldn't load. Check your internet and try again.");
      // The spam check runs quietly in the background. Give it a few seconds if the buyer was faster.
      for (let i = 0; turnstileKey && !cfToken.current && i < 32; i++) await new Promise((r) => setTimeout(r, 250));
      const res = await fetch("/api/buy", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ ...form, ...(gst ? {} : { company: "", gstin: "" }), product: productId, option: option.label, website, cfToken: cfToken.current, elapsed: Date.now() - startedAt.current, track: attributionForLead() }),
      });
      const o = await res.json().catch(() => ({}));
      cfToken.current = "";
      setHcKey((k) => k + 1);
      if (!res.ok) {
        if (o.errors) setErrors(o.errors);
        throw new Error(o.error || "Couldn't start the payment.");
      }
      track("begin_checkout", { value: o.amount / 100, currency: "INR", product });
      const rz = new window.Razorpay({
        key: o.keyId, order_id: o.orderId, amount: o.amount, currency: o.currency, name: o.name, description: o.description, prefill: o.prefill,
        theme: { color: "#6e59d9" },
        modal: { ondismiss: () => setBusy("") },
        handler: (r: RazorpayHandlerResponse) => void confirm(r, o.amount),
      });
      rz.on("payment.failed", (r) => setError(r.error?.description || "The payment failed. Please try again."));
      rz.open();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't start the payment.");
      setBusy("");
    }
  };

  return (
    <Modal open={open} title={done ? "Payment" : `Buy ${product}`} onClose={close}>
      {done ? (
        <div className="py-4 text-center" role="status">
          {done.ok ? <CheckCircle2 className="mx-auto text-emerald-600" size={48} /> : <Clock className="mx-auto text-amber-600" size={48} />}
          <p className="mt-4 font-display text-2xl font-semibold tracking-tight">{done.ok ? "Payment successful. Thank you!" : "Payment is being confirmed"}</p>
          <p className="mx-auto mt-2 max-w-sm text-muted">{done.text}</p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            {done.invoice && <a href={done.invoice} target="_blank" rel="noreferrer" className="btn-dark"><FileText size={17} /> View invoice</a>}
            {whatsapp && <a href={`https://wa.me/${whatsapp}?text=${encodeURIComponent(`Hi, I just bought ${product} on your website.`)}`} target="_blank" rel="noreferrer" className="btn-ghost"><WhatsAppIcon size={17} /> Message us</a>}
          </div>
        </div>
      ) : busy === "check" ? (
        <p className="flex items-center justify-center gap-3 py-14 text-muted" role="status"><Loader2 className="animate-spin" size={20} /> Confirming your payment. Please keep this page open.</p>
      ) : (
        <form onSubmit={pay} noValidate className="text-ink">
          {options.length > 1 ? (
            <fieldset className="mb-5 grid gap-2">
              <legend className="mb-2 text-sm font-medium">Choose a plan</legend>
              {options.map((o, i) => (
                <label key={o.label} className={`flex cursor-pointer items-center gap-3 rounded-2xl border px-4 py-3 transition ${i === pick ? "border-lav-500 bg-lav-100/50" : "border-line hover:border-lav-300"}`}>
                  <input type="radio" name="plan" checked={i === pick} onChange={() => setPick(i)} className="accent-lav-600" />
                  <span className="flex-1 font-medium">{o.label}</span>
                  <span className="font-display font-semibold">{inr(o.amount, 0)}</span>
                </label>
              ))}
            </fieldset>
          ) : (
            <p className="mb-5 flex items-center justify-between gap-4 rounded-2xl bg-lav-100/60 px-4 py-3">
              <span className="font-medium">{option.label || product}</span>
              <span className="font-display text-xl font-semibold">{inr(option.amount, 0)}</span>
            </p>
          )}
          <div className="grid gap-4 sm:grid-cols-2">
            <F label="Your name" error={errors.name}><input className="input" value={form.name} onChange={set("name")} autoComplete="name" aria-invalid={!!errors.name} /></F>
            <F label="Phone" error={errors.phone}><input className="input" type="tel" value={form.phone} onChange={set("phone")} autoComplete="tel" aria-invalid={!!errors.phone} /></F>
            <F label="Email" error={errors.email}><input className="input" type="email" value={form.email} onChange={set("email")} autoComplete="email" aria-invalid={!!errors.email} /></F>
            <F label="State" error={errors.state}><select className="input" value={form.state} onChange={set("state")}>{INDIAN_STATES.map((x) => <option key={x}>{x}</option>)}</select></F>
            <label className="flex items-center gap-2.5 text-sm sm:col-span-2"><input type="checkbox" checked={gst} onChange={(e) => setGst(e.target.checked)} className="h-4 w-4 accent-lav-600" /> Add my company and GSTIN to the invoice</label>
            {gst && <F label="Company name"><input className="input" value={form.company} onChange={set("company")} autoComplete="organization" /></F>}
            {gst && <F label="GSTIN" error={errors.gstin}><input className="input uppercase" value={form.gstin} onChange={set("gstin")} maxLength={15} aria-invalid={!!errors.gstin} /></F>}
          </div>
          <input type="text" name="website" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden />
          <HumanCheck key={hcKey} onToken={(t) => { cfToken.current = t; }} />
          {error && <p className="mt-4 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700" role="alert">{error}{whatsapp && <> <a href={`https://wa.me/${whatsapp}?text=${encodeURIComponent(`Hi, I want to buy ${product} but the online payment isn't working for me.`)}`} target="_blank" rel="noreferrer" className="font-semibold underline">Buy on WhatsApp instead</a></>}</p>}
          <button disabled={!!busy} className="btn-dark mt-5 w-full py-3.5 disabled:opacity-60">{busy ? <Loader2 size={17} className="animate-spin" /> : <Lock size={16} />} Pay {inr(option.amount, 0)}</button>
          <p className="mt-3 text-center text-xs leading-relaxed text-muted">UPI, cards, netbanking and wallets, secured by Razorpay. By paying you agree to our <Link href="/terms" target="_blank" className="underline">Terms</Link> and <Link href="/refund" target="_blank" className="underline">Refund Policy</Link>.</p>
        </form>
      )}
    </Modal>
  );
}

function F({ label, error, children }: { label: string; error?: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-medium">{label}</span>
      {children}
      {error && <span className="mt-1 block text-sm text-red-600" role="alert">{error}</span>}
    </label>
  );
}
