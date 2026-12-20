"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { motion } from "framer-motion";
import { ArrowUpRight, CheckCircle2, Loader2, Mail, MapPin, Phone, Send } from "lucide-react";
import WhatsAppIcon from "@/components/WhatsAppIcon";
import { submitLead } from "@/lib/leads";
import HumanCheck from "../HumanCheck";
import { useContent } from "../ContentProvider";
import { SplitHeading, ease } from "../Reveal";
import { checkPhone, isEmail, PHONE_HELP } from "@/lib/phone";
import DarkBackdrop from "../DarkBackdrop";

// Home page contact: one-tap ways to reach us, plus a short form that opens WhatsApp or email.
export default function QuickContact({ source = "home", note = "" }: { source?: "home" | "city"; note?: string } = {}) {
  const { content } = useContent();
  const c = content.contact;
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [need, setNeed] = useState<string[]>([]);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [sending, setSending] = useState(false);
  const [done, setDone] = useState("");
  const startedAt = useRef(Date.now());
  const [cfToken, setCfToken] = useState("");
  const [hcKey, setHcKey] = useState(0);

  // One-tap ways to reach us, shown as tiles under the heading.
  const methods = [
    { Icon: WhatsAppIcon, label: "WhatsApp", value: "Chat with us now", href: `https://wa.me/${c.whatsapp}`, tone: "bg-[#25D366] text-white" },
    { Icon: Phone, label: "Call us", value: `+91 ${c.phone}`, href: `tel:+91${c.phone}`, tone: "bg-lav-600 text-white" },
    { Icon: MapPin, label: "Visit", value: c.location, href: `https://maps.google.com/?q=${encodeURIComponent(c.location)}`, tone: "bg-white/10 text-white" },
  ];
  const sec = content.sections.contact;
  const eyebrow = sec.eyebrow ?? "Start a project";

  const text = () =>
    [
      `Hi Spinex, I'm ${name}.`,
      phone && `Phone: ${phone}`,
      email && `Email: ${email}`,
      need.length ? `I need: ${need.join(", ")}` : "",
      message,
    ].filter(Boolean).join("\n");

  // Saves the enquiry to the admin Leads inbox; WhatsApp stays as a backup.
  const send = async (honeypot: string) => {
    if (!name.trim() || !checkPhone(phone).ok || !isEmail(email)) {
      setError(!name.trim() ? "Add your name." : !checkPhone(phone).ok ? PHONE_HELP : "Add your email address.");
      return;
    }
    setError("");
    setSending(true);
    const res = await submitLead({ name, phone, email, services: need.join(", "), message: [note, message].filter(Boolean).join("\n"), source, website: honeypot, startedAt: String(startedAt.current), cfToken });
    setSending(false);
    if (res.ok) {
      setDone(name.split(" ")[0]);
      setCfToken("");
      setHcKey((k) => k + 1);
      setName("");
      setPhone("");
      setEmail("");
      setNeed([]);
      setMessage("");
    } else {
      setError(res.error ?? "Couldn't send.");
      setCfToken("");
      setHcKey((k) => k + 1);
    }
  };

  return (
    <section id="contact" className="scroll-mt-24 relative overflow-hidden bg-[#07060b] text-white">
      <div className="relative px-5 py-20 sm:px-10 sm:py-28">
        <DarkBackdrop glow="left" beams={[14, 30, 46]} />
        <div aria-hidden className="pointer-events-none absolute -left-40 -top-72 h-[1100px] w-[520px] -rotate-[40deg] bg-[radial-gradient(50%_50%_at_50%_50%,rgba(136,115,238,.20),rgba(136,115,238,.04)_55%,transparent_80%)]" />
        <div className="relative mx-auto grid w-full max-w-[1180px] gap-12 lg:grid-cols-[1fr_1.05fr] lg:items-stretch lg:gap-16">
          <div className="flex flex-col">
            {eyebrow && <p className="text-[13px] font-medium uppercase tracking-[0.16em] text-lav-300">{eyebrow}</p>}
            <SplitHeading key={sec.heading} text={sec.heading} className="h-display mt-4 text-4xl sm:text-6xl" />
            {sec.intro && <p className="mt-5 max-w-md text-lg text-white/65">{sec.intro}</p>}

            <a href={`mailto:${c.email}`} className="group mt-8 inline-flex max-w-full items-center gap-3 self-start border-b-2 border-white/25 pb-1.5 font-display text-xl font-medium transition-colors hover:border-lav-300 sm:text-2xl [overflow-wrap:anywhere]">
              {c.email}
              <ArrowUpRight size={20} className="shrink-0 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
            </a>

            <div className="mt-auto grid gap-3 pt-10" data-contact-tiles>
              {methods.map(({ Icon, label, value, href, tone }, i) => (
                <motion.a
                  key={label}
                  href={href}
                  target={href.startsWith("http") ? "_blank" : undefined}
                  rel="noreferrer"
                  initial={{ opacity: 0, y: 16 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ delay: i * 0.07, duration: 0.6, ease }}
                  className="group flex items-center gap-4 rounded-[20px] border border-white/10 bg-white/[0.05] p-4 transition-colors hover:border-white/25 hover:bg-white/10"
                >
                  <span className={`grid h-12 w-12 shrink-0 place-items-center rounded-[14px] transition-transform duration-300 group-hover:-rotate-6 group-hover:scale-105 ${tone}`}>
                    <Icon size={label === "WhatsApp" ? 24 : 19} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-[13px] text-white/55">{label}</span>
                    <span className="block font-medium leading-snug [overflow-wrap:break-word]">{value}</span>
                  </span>
                  <ArrowUpRight size={18} className="shrink-0 text-white/50 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-white" />
                </motion.a>
              ))}
            </div>
          </div>

          <motion.form
            initial={{ opacity: 0, y: 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: "-60px 0px" }}
            transition={{ duration: 0.7, ease }}
            onSubmit={(e) => {
              e.preventDefault();
              send(((e.currentTarget as HTMLFormElement).elements.namedItem("website") as HTMLInputElement | null)?.value ?? "");
            }}
            noValidate
            className="relative flex flex-col rounded-[28px] bg-white p-6 text-ink shadow-[0_30px_80px_-30px_rgba(136,115,238,0.55)] sm:p-8"
          >
            {/* Glowing border */}
            <span aria-hidden className="pointer-events-none absolute -inset-px rounded-[28px] p-[1.5px] [background:conic-gradient(from_150deg,transparent_0_50%,#dd7bbb_58%,#d79f1e_64%,#5a922c_70%,#4c7894_76%,transparent_84%)] [mask-composite:exclude] [mask:linear-gradient(#000_0_0)_content-box,linear-gradient(#000_0_0)] [-webkit-mask-composite:xor]" />
            <h3 className="font-display text-2xl font-semibold tracking-tight">Send a quick message</h3>
            <div className="mt-6 grid gap-4 sm:grid-cols-2">
              <label className="block">
                <span className="mb-1.5 block text-sm font-medium">Your name *</span>
                <input className="input" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" required />
              </label>
              <label className="block">
                <span className="mb-1.5 block text-sm font-medium">Phone *</span>
                <input className="input" type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} autoComplete="tel" />
              </label>
            </div>
            <label className="mt-4 block">
              <span className="mb-1.5 block text-sm font-medium">Email *</span>
              <input className="input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" required />
            </label>

            <fieldset className="mt-5">
              <legend className="mb-2 text-sm font-medium">What do you need?</legend>
              <div className="flex flex-wrap gap-2">
                {content.services.map((s) => {
                  const on = need.includes(s.title);
                  return (
                    <button
                      key={s.id}
                      type="button"
                      aria-pressed={on}
                      onClick={() => setNeed(on ? need.filter((x) => x !== s.title) : [...need, s.title])}
                      className={`min-h-10 rounded-full border px-4 text-sm transition-colors ${on ? "border-ink bg-ink text-white" : "border-line text-muted hover:border-ink hover:text-ink"}`}
                    >
                      {s.title}
                    </button>
                  );
                })}
              </div>
            </fieldset>

            <label className="mt-5 flex flex-1 flex-col">
              <span className="mb-1.5 block text-sm font-medium">Message (optional)</span>
              <textarea className="input min-h-[100px] flex-1 resize-y" value={message} onChange={(e) => setMessage(e.target.value)} />
            </label>

            <input type="text" name="website" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden />

            {error && (
              <p className="mt-3 text-sm text-red-600" role="alert">
                {error}{" "}
                {name && <a href={`https://wa.me/${c.whatsapp}?text=${encodeURIComponent(text())}`} target="_blank" rel="noreferrer" className="font-semibold underline">Send on WhatsApp instead</a>}
              </p>
            )}

            {done && (
              <p className="mt-4 flex items-center gap-2 rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-800" role="status">
                <CheckCircle2 size={16} /> Thanks {done}, we got your message and will call you within a day.
              </p>
            )}

            <HumanCheck key={hcKey} onToken={setCfToken} />
            <div className="mt-6 flex flex-wrap items-center gap-3">
              <button type="submit" disabled={sending} className="btn-dark disabled:opacity-60">
                {sending ? <><Loader2 size={17} className="animate-spin" /> Sending</> : <><Send size={17} /> Send message</>}
              </button>
              <a href={`mailto:${c.email}`} className="inline-flex min-h-11 items-center gap-2 text-sm font-medium text-muted hover:text-ink"><Mail size={16} /> Or email us</a>
            </div>
            <p className="mt-4 text-xs text-muted">By sending this form you agree to our <Link href="/privacy" className="underline hover:text-ink">Privacy Policy</Link>.</p>
          </motion.form>
        </div>
      </div>
    </section>
  );
}

