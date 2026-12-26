"use client";

import Link from "next/link";
import { motion, useReducedMotion } from "framer-motion";
import { ChevronUp } from "lucide-react";
import { useContent } from "./ContentProvider";
import { openCookieSettings } from "@/lib/consent";
import { productSlug } from "@/lib/content";
import { footerLinks, footerSettings, type FooterItem } from "@/lib/footer";
import { sized } from "@/lib/img";
import DarkBackdrop from "./DarkBackdrop";

const ease = [0.22, 1, 0.36, 1] as const;

// Brand icons (Simple Icons paths) so each social button looks like the real app.
const social = {
  Instagram: { bg: "bg-[linear-gradient(45deg,#f9ce34,#ee2a7b_50%,#6228d7)]", size: 18, d: "M12 2.16c3.2 0 3.58.01 4.85.07 3.25.15 4.77 1.69 4.92 4.92.06 1.27.07 1.65.07 4.85s-.01 3.58-.07 4.85c-.15 3.23-1.66 4.77-4.92 4.92-1.27.06-1.64.07-4.85.07s-3.58-.01-4.85-.07c-3.26-.15-4.77-1.7-4.92-4.92C2.17 15.58 2.16 15.2 2.16 12s.01-3.58.07-4.85C2.38 3.92 3.9 2.38 7.15 2.23 8.42 2.17 8.8 2.16 12 2.16zM12 0C8.74 0 8.33.01 7.05.07 2.7.27.27 2.69.07 7.05.01 8.33 0 8.74 0 12s.01 3.67.07 4.95c.2 4.36 2.62 6.78 6.98 6.98C8.33 23.99 8.74 24 12 24s3.67-.01 4.95-.07c4.35-.2 6.78-2.62 6.98-6.98.06-1.28.07-1.69.07-4.95s-.01-3.67-.07-4.95c-.2-4.35-2.62-6.78-6.98-6.98C15.67.01 15.26 0 12 0zm0 5.84a6.16 6.16 0 100 12.32 6.16 6.16 0 000-12.32zM12 16a4 4 0 110-8 4 4 0 010 8zm6.4-11.85a1.44 1.44 0 100 2.88 1.44 1.44 0 000-2.88z" },
  LinkedIn: { bg: "bg-[#0A66C2]", size: 17, d: "M20.45 20.45h-3.55v-5.57c0-1.33-.03-3.04-1.85-3.04-1.85 0-2.14 1.45-2.14 2.94v5.67H9.35V9h3.41v1.56h.05c.48-.9 1.64-1.85 3.37-1.85 3.6 0 4.27 2.37 4.27 5.46v6.28zM5.34 7.43a2.06 2.06 0 110-4.12 2.06 2.06 0 010 4.12zM7.12 20.45H3.56V9h3.56v11.45zM22.22 0H1.77C.79 0 0 .77 0 1.73v20.54C0 23.23.79 24 1.77 24h20.45c.98 0 1.78-.77 1.78-1.73V1.73C24 .77 23.2 0 22.22 0z" },
  YouTube: { bg: "bg-[#FF0000]", size: 19, d: "M23.5 6.19a3.02 3.02 0 00-2.12-2.14C19.5 3.55 12 3.55 12 3.55s-7.5 0-9.38.5A3.02 3.02 0 00.5 6.19C0 8.07 0 12 0 12s0 3.93.5 5.81a3.02 3.02 0 002.12 2.14c1.88.5 9.38.5 9.38.5s7.5 0 9.38-.5a3.02 3.02 0 002.12-2.14C24 15.93 24 12 24 12s0-3.93-.5-5.81zM9.55 15.57V8.43L15.82 12l-6.27 3.57z" },
} as const;

export default function Footer({ gstin = "" }: { gstin?: string }) {
  const { content } = useContent();
  const c = content.contact;
  // Everything here is set in Admin → Site settings → Footer.
  const ft = footerSettings(content);
  const hidden = new Set(ft.hide);
  const on = (key: string) => !hidden.has(key);
  const products = ft.products ? content.products.filter((p) => p.name).slice(0, Math.max(1, ft.productsCount)) : [];
  const all = footerLinks(content, products.length > 0);
  const services = on("col:services") ? all.services.filter((x) => on(x.key)) : [];
  const company = on("col:company") ? all.company.filter((x) => on(x.key)) : [];
  const legal = all.legal.filter((x) => on(x.key));
  const cols = 1 + (services.length ? 1 : 0) + (company.length ? 1 : 0) + (products.length ? 1 : 0);
  const links = ([
    ["Instagram", c.instagram],
    ["LinkedIn", c.linkedin],
    ["YouTube", c.youtube],
  ] as const).filter(([, href]) => href && on("info:social"));

  return (
    <footer className="relative overflow-hidden border-t border-white/[0.06] bg-[#07060b] text-white" data-footer>
      <DarkBackdrop glow="right" beams={[24, 70]} />

      <div className={`container-x relative grid gap-12 pb-12 pt-16 sm:pt-20 md:grid-cols-2 ${["lg:grid-cols-1", "lg:grid-cols-[1.4fr_1fr]", "lg:grid-cols-[1.4fr_1fr_1fr]", "lg:grid-cols-[1.4fr_1fr_1fr_1fr]"][cols - 1]} lg:gap-10`}>
        <div className="max-w-xs">
          <Link href="/" className="flex items-center gap-3">
            {content.brand.logo && <img loading="lazy" decoding="async" src={content.brand.logo} alt={`${content.brand.name || "Spinex"} logo`} className="h-10 w-10 object-contain" />}
            <span className="font-display text-xl font-semibold">{content.brand.name}</span>
          </Link>
          {on("info:tagline") && content.brand.tagline && <p className="mt-4 text-[15px] leading-relaxed text-white/60">{content.brand.tagline}</p>}
          {(on("info:email") || on("info:phone")) && (
            <div className="mt-5 space-y-1.5 text-[15px] text-white/80">
              {on("info:email") && c.email && <a href={`mailto:${c.email}`} className="flex min-h-10 items-center break-all hover:text-white sm:min-h-0">{c.email}</a>}
              {on("info:phone") && c.phone && <a href={`tel:+91${c.phone}`} className="flex min-h-10 items-center hover:text-white sm:min-h-0">+91 {c.phone}</a>}
            </div>
          )}
          {links.length > 0 && (
            <div className="mt-6 flex gap-2.5">
              {links.map(([label, href]) => {
                const s = social[label];
                return (
                  <a key={label} href={href} target="_blank" rel="noreferrer" aria-label={label} className={`grid h-10 w-10 place-items-center rounded-xl ${s.bg} transition-transform duration-300 hover:-translate-y-0.5`}>
                    <svg width={s.size} height={s.size} viewBox="0 0 24 24" aria-hidden><path fill="#fff" d={s.d} /></svg>
                  </a>
                );
              })}
            </div>
          )}
        </div>

        {services.length > 0 && <FooterCol title={ft.titles.services} items={services} />}
        {company.length > 0 && <FooterCol title={ft.titles.company} items={company} />}

        {products.length > 0 && (
          <div data-footer-products>
            <h3 className="mb-5 text-xs font-medium uppercase tracking-[0.14em] text-white/50">
              <Link href="/products" className="hover:text-white">{ft.titles.products}</Link>
            </h3>
            <ul className="space-y-3">
              {products.map((p) => (
                <li key={p.id}>
                  <Link href={`/products/${productSlug(p)}`} className="group flex items-center gap-3">
                    <span className="h-10 w-16 shrink-0 overflow-hidden rounded-lg border border-white/10 bg-white/5">
                      {(p.cardImage || p.image) && <img loading="lazy" decoding="async" src={sized(p.cardImage || p.image, 160)} alt="" className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-110" />}
                    </span>
                    <span className="min-w-0">
                      <span className="block text-[15px] leading-snug text-white/85 group-hover:text-lav-300">{p.name}</span>
                      {p.category && <span className="block text-xs text-white/45">{p.category}</span>}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>

      {ft.wordmark.trim() && <Wordmark text={ft.wordmark.trim()} animate={ft.animate} />}

      <div data-footer-bottom className="container-x relative flex flex-col gap-3 pb-7 pt-3 text-sm text-white/55 sm:flex-row sm:items-center sm:justify-between">
        <p suppressHydrationWarning>© {new Date().getFullYear()} {ft.copyright.trim() || `${content.brand.name}. All rights reserved.`}{gstin && <span className="mt-1 block sm:ml-4 sm:mt-0 sm:inline">GSTIN {gstin}</span>}</p>
        <div className="flex flex-wrap items-center gap-x-5">
          <nav aria-label="Legal" className="flex flex-wrap gap-x-5">
            {legal.map((l) => <FooterA key={l.key} item={l} className="flex min-h-10 items-center hover:text-white" />)}
            {content.integrations?.cookieBanner && on("legal:cookie") && <button type="button" onClick={openCookieSettings} className="flex min-h-10 items-center text-left hover:text-white">Cookie settings</button>}
          </nav>
          {on("info:top") && <button
            type="button"
            aria-label="Back to top"
            onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
            className="hidden h-10 w-10 place-items-center rounded-full border border-white/20 text-white transition hover:border-white hover:bg-white hover:text-ink sm:grid"
          >
            <ChevronUp size={18} />
          </button>}
        </div>
      </div>
    </footer>
  );
}

// Big spaced-out word (e.g. S P I N E X). Letters rise in one after another when it scrolls into view
// (no blur and no width change: both made scrolling stutter).
function Wordmark({ text, animate }: { text: string; animate: boolean }) {
  const reduce = useReducedMotion();
  const still = !animate || reduce;
  const letters = [...text];
  return (
    <div className="container-x relative">
      <motion.p
        aria-label={text}
        data-footer-wordmark
        className="flex select-none items-center justify-center border-t border-white/10 py-10 font-display font-medium leading-none text-[#f3f1f8] sm:py-14"
        style={{ fontSize: `clamp(34px, ${Math.min(9, 62 / letters.length)}vw, 110px)` }}
        initial={still ? false : "hidden"}
        whileInView="show"
        viewport={{ once: true, margin: "-40px 0px" }}
      >
        {letters.map((ch, i) => (
          <motion.span
            key={i}
            aria-hidden
            className="inline-block text-center"
            style={{ width: "1.05em" }}
            variants={{
              hidden: { opacity: 0, y: "0.35em" },
              show: { opacity: 1, y: 0, transition: { duration: 0.7, delay: i * 0.06, ease } },
            }}
          >
            {ch === " " ? " " : ch}
          </motion.span>
        ))}
      </motion.p>
    </div>
  );
}

// Own links that start with http open in a new tab.
function FooterA({ item, className }: { item: FooterItem; className: string }) {
  return item.newTab
    ? <a href={item.href} target="_blank" rel="noreferrer" className={className}>{item.label}</a>
    : <Link href={item.href} className={className}>{item.label}</Link>;
}

function FooterCol({ title, items }: { title: string; items: FooterItem[] }) {
  return (
    <div>
      <h3 className="mb-5 text-xs font-medium uppercase tracking-[0.14em] text-white/50">{title}</h3>
      {/* On phones every link gets a 40 px tall touch area so the right one is easy to tap. */}
      <ul className="sm:space-y-2.5">
        {items.map((i) => (
          <li key={i.key}>
            <FooterA item={i} className="flex min-h-10 items-center text-[15px] text-white/80 transition hover:text-lav-300 sm:inline sm:min-h-0" />
          </li>
        ))}
      </ul>
    </div>
  );
}
