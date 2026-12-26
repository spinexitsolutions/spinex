"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Building2, Check, Clock, Download, FileText, Headset, Loader2, Lock, Mail, Phone, ShieldCheck, ShoppingBag, TicketPercent, User, X } from "lucide-react";
import WhatsAppIcon from "@/components/WhatsAppIcon";
import { INDIAN_STATES, inr, validGstin, withGst, type BuyGst } from "@/lib/billing";
import { checkPhone, isEmail, PHONE_HELP } from "@/lib/phone";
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

// Any "Buy now" button on the page: opens the purchase window below.
export function BuyButton({ options, className, gst = null }: { gst?: BuyGst; options: BuyOption[]; className: string }) {
  const [busy, setBusy] = useState(false);
  const coupon = useCoupon();
  const prices = options.map((o) => coupon?.prices[o.label] ?? o.amount);
  const label = `Buy now · ${options.length > 1 ? "from " : ""}${inr(Math.min(...prices), 0)}${gst?.extra ? " + GST" : ""}`;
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

type Step = "" | "form" | "check" | "done" | "pending";
type Form = { name: string; phone: string; email: string; company: string; gstin: string; state: string };

// The purchase window: order summary on the left, buyer's details on the right, then Razorpay.
export default function BuyDialog({ productId, product, tagline, options, coupons, whatsapp, gst: gstRule = null }: { gst?: BuyGst; productId: string; product: string; tagline: string; options: BuyOption[]; coupons: boolean; whatsapp: string }) {
  const [mounted, setMounted] = useState(false);
  const [step, setStep] = useState<Step>("");
  const [pick, setPick] = useState(0);
  const [form, setForm] = useState<Form>({ name: "", phone: "", email: "", company: "", gstin: "", state: "" });
  const [forCompany, setForCompany] = useState(false);
  const [errors, setErrors] = useState<Partial<Record<keyof Form, string>>>({});
  const [error, setError] = useState("");
  const [busy, setBusyState] = useState(false);
  const [text, setText] = useState("");
  const [invoice, setInvoice] = useState("");
  const [download, setDownload] = useState("");
  const [paymentId, setPaymentId] = useState("");
  const box = useRef<HTMLDivElement>(null);
  const coupon = useCoupon();
  const option = options[pick] ?? options[0];
  const price = coupon?.prices[option.label] ?? option.amount;
  const { tax, total } = withGst(price, gstRule);

  const setBusy = (on: boolean) => {
    setBusyState(on);
    window.dispatchEvent(new CustomEvent(BUSY, { detail: on }));
  };

  useEffect(() => {
    setMounted(true);
    const start = () => { setError(""); setStep("form"); void loadCheckout(); };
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
  }, []);

  // Not closable while the payment is being confirmed, so the result isn't lost.
  const close = useCallback(() => setStep((s) => (s === "check" ? s : "")), []);
  const shown = !!step;
  useEffect(() => {
    if (!shown) return;
    const back = document.activeElement as HTMLElement | null;
    const old = document.documentElement.style.overflow;
    document.documentElement.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !document.querySelector('.razorpay-container[style*="display: block"]')) close();
      if (e.key !== "Tab" || !box.current) return;
      const f = Array.from(box.current.querySelectorAll<HTMLElement>("a[href],button:not([disabled]),input:not([disabled]),select:not([disabled])")).filter((x) => x.offsetParent);
      if (!f.length) return;
      if (e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
      else if (!e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.documentElement.style.overflow = old;
      back?.focus?.();
    };
  }, [shown, close]);

  const confirm = async (r: RazorpayHandlerResponse, amount: number) => {
    setBusy(false);
    setPaymentId(r.razorpay_payment_id);
    setStep("check");
    let d: { ok?: boolean; invoice?: string; download?: string; message?: string } = {};
    try {
      const v = await fetch("/api/buy/verify", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ orderId: r.razorpay_order_id, paymentId: r.razorpay_payment_id, signature: r.razorpay_signature }) });
      d = await v.json().catch(() => ({}));
    } catch {
      // Paid, but our check couldn't run. The scheduler and the webhook pick it up.
    }
    if (d.ok) {
      track("purchase", { transaction_id: r.razorpay_payment_id, value: amount / 100, currency: "INR", product });
      setInvoice(d.invoice || "");
      setDownload(d.download || "");
      setStep("done");
    } else {
      setText(d.message || "Your payment went through but we couldn't confirm it yet. Please don't pay again.");
      setStep("pending");
    }
  };

  const pay = async (e: React.FormEvent) => {
    e.preventDefault();
    const errs: typeof errors = {};
    if (!form.name.trim()) errs.name = "Enter your name.";
    if (!checkPhone(form.phone).ok) errs.phone = PHONE_HELP;
    if (!isEmail(form.email)) errs.email = "Enter a correct email address. Your order is sent there.";
    if (forCompany && !validGstin(form.gstin)) errs.gstin = "Check the GSTIN. It has 15 letters and numbers.";
    if (gstRule && !forCompany && !form.state) errs.state = "Choose your state.";
    setErrors(errs);
    setError("");
    const first = (["name", "phone", "email", "gstin", "state"] as const).find((k) => errs[k]);
    if (first) { box.current?.querySelector<HTMLElement>(`[name="${first}"]`)?.focus(); return; }
    setBusy(true);
    try {
      const code = applied?.product === productId && applied.prices[option.label] !== undefined ? applied.code : "";
      const [loaded, res] = await Promise.all([
        loadCheckout(),
        fetch("/api/buy", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ ...form, ...(forCompany ? {} : { company: "", gstin: "" }), product: productId, option: option.label, coupon: code, track: attributionForLead() }) }),
      ]);
      const o = await res.json().catch(() => ({}));
      if (!res.ok) {
        if (o.errors) setErrors(o.errors);
        if (o.coupon) setCoupon(null); // expired or used up since it was applied
        throw new Error(o.coupon ? `${o.error} The price is back to normal.` : o.error || "Couldn't start the payment.");
      }
      if (!loaded || !window.Razorpay) throw new Error("The payment window couldn't load. Check your internet and try again.");
      track("begin_checkout", { value: o.amount / 100, currency: "INR", product });
      const rz = new window.Razorpay({
        key: o.keyId, order_id: o.orderId, amount: o.amount, currency: o.currency, name: o.name, description: o.description, prefill: o.prefill,
        theme: { color: "#6e59d9" },
        modal: { ondismiss: () => setBusy(false) },
        handler: (r: RazorpayHandlerResponse) => void confirm(r, o.amount),
      });
      rz.open();
    } catch (err) {
      setBusy(false);
      setError(err instanceof Error && err.message !== "Failed to fetch" ? err.message : "Couldn't start the payment. Check your internet and try again.");
    }
  };

  const set = (k: keyof Form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    const v = e.target.value;
    setForm((f) => ({ ...f, [k]: v }));
    if (errors[k]) setErrors((x) => ({ ...x, [k]: undefined }));
  };
  const wa = (msg: string) => `https://wa.me/${whatsapp}?text=${encodeURIComponent(msg)}`;

  if (!mounted || !step) return null;
  const closeBtn = <button type="button" onClick={close} aria-label="Close" className="absolute right-4 top-4 z-10 grid h-10 w-10 place-items-center rounded-full text-white/70 transition hover:bg-white/10 hover:text-white md:text-muted md:hover:bg-mist md:hover:text-ink"><X size={19} /></button>;

  return createPortal(
    <div className="fixed inset-0 z-[70] flex items-end justify-center bg-[#0b0912]/70 backdrop-blur-sm motion-safe:animate-[buyFade_.2s_ease-out] sm:items-center sm:p-6" onMouseDown={(e) => { if (e.target === e.currentTarget && !busy) close(); }}>
      <style>{"@keyframes buyFade{from{opacity:0}}@keyframes buyUp{from{opacity:0;transform:translateY(24px)}}"}</style>
      <div ref={box} role="dialog" aria-modal="true" aria-label={`Buy ${product}`} className={`relative max-h-[94dvh] w-full overflow-y-auto overscroll-contain rounded-t-[28px] bg-white text-ink shadow-[0_50px_120px_-30px_rgba(0,0,0,0.6)] motion-safe:animate-[buyUp_.35s_cubic-bezier(.22,1,.36,1)] sm:rounded-[28px] ${step === "form" ? "sm:max-w-[900px]" : "sm:max-w-[480px]"}`}>
        {step === "form" ? (
          <div className="grid md:grid-cols-[0.82fr_1fr]">
            {closeBtn}
            {/* Order summary */}
            <div className="relative flex flex-col overflow-hidden bg-night p-6 text-white sm:p-8">
              <div aria-hidden className="pointer-events-none absolute -left-24 -top-24 h-64 w-64 rounded-full bg-lav-600/45 blur-3xl" />
              <div className="relative">
                <span className="flex items-center gap-2 font-display text-[15px] font-semibold"><img src="/brand/icon.svg" alt="" className="h-5 w-5" /> Spinex</span>
                <h2 className="mt-6 pr-10 font-display text-[26px] font-semibold leading-tight tracking-tight md:mt-9 md:pr-0">{product}</h2>
                {tagline && <p className="mt-2 line-clamp-2 text-[14.5px] leading-relaxed text-white/60">{tagline}</p>}

                {options.length > 1 && (
                  <fieldset className="mt-6 grid gap-2">
                    <legend className="mb-2 text-[13px] font-medium text-white/60">Choose a plan</legend>
                    {options.map((o, i) => (
                      <label key={o.label} className={`flex cursor-pointer items-center gap-3 rounded-2xl px-4 py-3 text-[14.5px] transition has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-lav-300 ${i === pick ? "bg-white/[0.12] shadow-[inset_0_0_0_1.5px_rgb(var(--c-lav-400))]" : "bg-white/[0.04] shadow-[inset_0_0_0_1px_rgba(255,255,255,0.1)] hover:bg-white/[0.08]"}`}>
                        <input type="radio" name="plan" checked={i === pick} onChange={() => setPick(i)} className="sr-only" />
                        <span aria-hidden className={`grid h-[18px] w-[18px] shrink-0 place-items-center rounded-full ${i === pick ? "bg-lav-500" : "shadow-[inset_0_0_0_1.5px_rgba(255,255,255,0.35)]"}`}>{i === pick && <span className="h-1.5 w-1.5 rounded-full bg-white" />}</span>
                        <span className="flex-1 font-medium">{o.label}</span>
                        <span className="font-semibold tabular-nums">{inr(coupon?.prices[o.label] ?? o.amount, 0)}</span>
                      </label>
                    ))}
                  </fieldset>
                )}

                <dl className="mt-6 space-y-2.5 border-t border-white/10 pt-5 text-[14.5px]">
                  <div className="flex justify-between gap-4"><dt className="text-white/60">{option.label}</dt><dd className="tabular-nums">{inr(option.amount, 0)}</dd></div>
                  {price < option.amount && <div className="flex justify-between gap-4 text-emerald-300"><dt>Coupon {coupon?.code}</dt><dd className="tabular-nums">− {inr(option.amount - price, 0)}</dd></div>}
                  {tax > 0 && gstRule && <div className="flex justify-between gap-4"><dt className="text-white/60">GST {gstRule.rate}%</dt><dd className="tabular-nums">{inr(tax, tax % 1 ? 2 : 0)}</dd></div>}
                  <div className="flex items-baseline justify-between gap-4 border-t border-white/10 pt-4"><dt className="font-medium">Total <span className="block text-[12px] font-normal text-white/50">{gstRule ? "GST included" : "No extra charges"}</span></dt><dd className="font-display text-[32px] font-semibold leading-none tracking-tight tabular-nums">{inr(total, 0)}</dd></div>
                </dl>
                {coupons && <CouponBox productId={productId} options={options} />}
              </div>
              <ul className="relative mt-8 hidden gap-3 text-[13.5px] text-white/65 md:mt-auto md:grid md:pt-10">
                <li className="flex items-center gap-2.5"><ShieldCheck size={16} className="text-lav-300" /> Secure payment by Razorpay</li>
                <li className="flex items-center gap-2.5"><FileText size={16} className="text-lav-300" /> Invoice on your email right away</li>
                <li className="flex items-center gap-2.5"><Headset size={16} className="text-lav-300" /> Our team helps you get started</li>
              </ul>
            </div>

            {/* Buyer's details */}
            <form onSubmit={pay} noValidate className="flex flex-col p-6 sm:p-8">
              <h3 className="font-display text-[21px] font-semibold tracking-tight">Your details</h3>
              <p className="mt-1 text-[14px] text-muted">We send your order and invoice to this email.</p>
              <div className="mt-6 grid gap-4">
                <Field icon={<User size={17} />} label="Full name" name="name" value={form.name} onChange={set("name")} error={errors.name} autoComplete="name" autoFocus />
                <Field icon={<Phone size={17} />} label="Mobile number" name="phone" type="tel" inputMode="tel" value={form.phone} onChange={set("phone")} error={errors.phone} autoComplete="tel" />
                <Field icon={<Mail size={17} />} label="Email" name="email" type="email" value={form.email} onChange={set("email")} error={errors.email} autoComplete="email" />
                {gstRule && !forCompany && (
                  <label className="block">
                    <span className="mb-1.5 block text-[13.5px] font-medium">State</span>
                    <select name="state" value={form.state} onChange={set("state")} aria-invalid={!!errors.state} autoComplete="address-level1" className={`h-[50px] w-full rounded-2xl border bg-white px-4 text-[15.5px] outline-none transition focus:ring-4 ${errors.state ? "border-red-400 focus:ring-red-50" : "border-line focus:border-lav-500 focus:ring-lav-100"}`}>
                      <option value="">Choose your state</option>
                      {INDIAN_STATES.filter((x) => x !== "Outside India").map((x) => <option key={x} value={x}>{x}</option>)}
                    </select>
                    {errors.state && <span className="mt-1.5 block text-[13px] text-red-600">{errors.state}</span>}
                  </label>
                )}
                <label className="flex w-fit cursor-pointer items-center gap-2.5 text-[14px] text-ink/80"><input type="checkbox" checked={forCompany} onChange={(e) => setForCompany(e.target.checked)} className="h-[18px] w-[18px] rounded accent-lav-600" /> I need a GST invoice for my company</label>
                {forCompany && <Field icon={<Building2 size={17} />} label="Company name" name="company" value={form.company} onChange={set("company")} autoComplete="organization" />}
                {forCompany && <Field icon={<FileText size={17} />} label="GSTIN" name="gstin" value={form.gstin} onChange={(e) => { e.target.value = e.target.value.toUpperCase(); set("gstin")(e); }} error={errors.gstin} maxLength={15} />}
              </div>
              {error && <p className="mt-4 rounded-2xl bg-red-50 px-4 py-3 text-[14px] text-red-700" role="alert">{error}{whatsapp && <> <a href={wa(`Hi, ${form.name ? `I'm ${form.name}. ` : ""}I want to buy ${product} but the online payment isn't working for me.${form.phone ? `\nMy number: ${form.phone}` : ""}`)} target="_blank" rel="noreferrer" className="font-semibold underline">Buy on WhatsApp instead</a></>}</p>}
              <div className="mt-auto pt-7">
                <button disabled={busy} className="flex h-[54px] w-full items-center justify-center gap-2.5 rounded-full bg-lav-600 text-[16px] font-semibold text-white shadow-[0_18px_34px_-16px_rgb(var(--c-lav-600))] transition hover:bg-lav-700 active:scale-[0.99] disabled:opacity-70">{busy ? <Loader2 size={18} className="animate-spin" /> : <Lock size={16} />} Pay {inr(total, 0)}</button>
                <p className="mt-3.5 text-center text-[12.5px] leading-relaxed text-muted">UPI, cards, netbanking and wallets. By paying you agree to our <a href="/terms" target="_blank" className="underline hover:text-ink">Terms</a> and <a href="/refund" target="_blank" className="underline hover:text-ink">Refund Policy</a>.</p>
              </div>
            </form>
          </div>
        ) : (
          <div className="p-7 text-center sm:p-10" role="status">
            {step === "check" ? (
              <>
                <Loader2 className="mx-auto animate-spin text-lav-600" size={40} />
                <p className="mt-5 font-display text-2xl font-semibold tracking-tight">Confirming your payment</p>
                <p className="mt-2 text-muted">Please keep this page open.</p>
              </>
            ) : (
              <>
                <span className={`mx-auto grid h-16 w-16 place-items-center rounded-full ${step === "done" ? "bg-emerald-50 text-emerald-600" : "bg-amber-50 text-amber-600"}`}>{step === "done" ? <Check size={32} strokeWidth={2.6} /> : <Clock size={30} />}</span>
                <p className="mt-5 font-display text-[26px] font-semibold leading-tight tracking-tight">{step === "done" ? "Payment successful. Thank you!" : "Payment is being confirmed"}</p>
                <p className="mt-2 text-muted">{step === "done" ? <>We&apos;ve emailed everything for {product} to <b className="font-semibold text-ink">{form.email}</b>.</> : text}</p>
                <p className="mt-5 rounded-2xl bg-mist px-4 py-3 text-[13px] text-muted">Payment ID <span className="font-mono text-ink">{paymentId}</span></p>
                <div className="mt-6 grid gap-2.5">
                  {download && <a href={download} className="btn-dark justify-center"><Download size={17} /> Download now</a>}
                  {invoice && <a href={invoice} target="_blank" rel="noreferrer" className={`${download ? "btn-ghost" : "btn-dark"} justify-center`}><FileText size={17} /> View invoice</a>}
                  {whatsapp && <a href={wa(`Hi, I'm ${form.name}. I just bought ${product} on your website.\nMy number: ${form.phone}\nMy email: ${form.email}\nPayment ID: ${paymentId}`)} target="_blank" rel="noreferrer" className="btn-ghost justify-center"><WhatsAppIcon size={17} /> Message us on WhatsApp</a>}
                  <button type="button" onClick={close} className="py-2 text-sm font-medium text-muted hover:text-ink">Close</button>
                </div>
              </>
            )}
          </div>
        )}
      </div>
    </div>,
    document.body,
  );
}

function Field({ icon, label, error, ...input }: { icon: React.ReactNode; label: string; error?: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-[13.5px] font-medium">{label}</span>
      <span className={`flex h-[50px] items-center gap-3 rounded-2xl border bg-white px-4 transition focus-within:ring-4 ${error ? "border-red-400 focus-within:ring-red-50" : "border-line focus-within:border-lav-500 focus-within:ring-lav-100"}`}>
        <span className="text-muted">{icon}</span>
        <input {...input} aria-invalid={!!error} className="h-full min-w-0 flex-1 bg-transparent text-[15.5px] !outline-none" />
      </span>
      {error && <span className="mt-1.5 block text-[13px] text-red-600" role="alert">{error}</span>}
    </label>
  );
}
