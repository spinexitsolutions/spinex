"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowUp, ArrowUpRight } from "lucide-react";

export type PostItem = { id: string; slug: string; title: string; excerpt: string; cover: string; coverAlt: string; category: string; date: string; mins: number };

// Home page blog block (dark): heading, a search box whose placeholder cycles through real post titles,
// topic buttons, and a slowly moving row of the latest posts that pauses on hover.
export default function LatestPostsView({ items, heading }: { items: PostItem[]; heading: string; intro?: string }) {
  // Topic buttons: the most used categories, up to five.
  const cats = useMemo(() => {
    const count = new Map<string, number>();
    items.forEach((p) => p.category && count.set(p.category, (count.get(p.category) ?? 0) + 1));
    return [...count.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([c]) => c);
  }, [items]);
  const [cat, setCat] = useState("");
  const shown = (cat ? items.filter((p) => p.category === cat) : items).slice(0, 12);
  // The row scrolls by half its width, so it holds the cards twice; few cards are repeated more to fill it.
  const loop = useMemo(() => {
    if (!shown.length) return [];
    const base: PostItem[] = [];
    while (base.length < 6) base.push(...shown);
    return [...base, ...base];
  }, [shown]);

  // Search box: placeholder cycles through post titles; sending opens the blog page with the search filled in.
  const hints = useMemo(() => items.slice(0, 6).map((p) => p.title), [items]);
  const [hint, setHint] = useState(0);
  const [q, setQ] = useState("");
  const [leaving, setLeaving] = useState(false);
  useEffect(() => {
    if (hints.length < 2) return;
    const t = setInterval(() => setHint((h) => (h + 1) % hints.length), 3200);
    return () => clearInterval(t);
  }, [hints.length]);
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const text = q.trim();
    setLeaving(true);
    // A full page load, so the blog page reads the search from the address.
    setTimeout(() => window.location.assign(text ? `/blog?q=${encodeURIComponent(text)}` : "/blog"), text ? 380 : 0);
  };

  return (
    <section className="relative overflow-hidden bg-[#07060b] py-24 text-white sm:py-28" data-home-blog>
      {/* Grid and falling light beams in the background */}
      <div aria-hidden className="pointer-events-none absolute inset-0 bg-[linear-gradient(rgba(255,255,255,.05)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,.05)_1px,transparent_1px)] bg-[size:60px_60px] [mask-image:radial-gradient(ellipse_60%_55%_at_50%_35%,#000_20%,transparent_75%)]" />
      {[
        { left: "20%", delay: 0, h: 300 },
        { left: "76%", delay: 2.2, h: 260 },
        { left: "52%", delay: 4.1, h: 220 },
      ].map((b) => (
        <motion.span
          key={b.left}
          aria-hidden
          className="pointer-events-none absolute top-0 w-px bg-gradient-to-b from-transparent via-lav-400 to-transparent motion-reduce:hidden"
          style={{ left: b.left, height: b.h }}
          initial={{ y: -b.h, opacity: 0 }}
          animate={{ y: [-b.h, 520], opacity: [0, 1, 0] }}
          transition={{ duration: 6, delay: b.delay, repeat: Infinity, repeatDelay: 1.5, ease: "easeInOut" }}
        />
      ))}

      <div className="container-x relative text-center">
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-lav-300">Blog</p>
        <h2 className="mx-auto mt-3 max-w-3xl bg-gradient-to-b from-white from-30% to-[#a59cc4] bg-clip-text font-display text-4xl font-semibold leading-[1.05] tracking-tight text-transparent sm:text-6xl">{heading}</h2>

        <form onSubmit={submit} className="relative mx-auto mt-8 flex h-14 w-full max-w-xl items-center rounded-full border border-white/15 bg-[#0f0d16] pl-6 pr-1.5 shadow-[0_10px_40px_-10px_rgba(139,108,255,0.55)] focus-within:border-lav-400/60">
          <label htmlFor="home-blog-search" className="sr-only">Search articles</label>
          <input
            id="home-blog-search"
            value={q}
            onChange={(e) => { setQ(e.target.value); setLeaving(false); }}
            className={`relative z-10 h-full w-full bg-transparent text-[15px] outline-none transition-all duration-300 ${leaving ? "translate-x-3 opacity-0 blur-sm" : ""}`}
            autoComplete="off"
          />
          {!q && hints.length > 0 && (
            <span aria-hidden className="pointer-events-none absolute inset-y-0 left-6 right-16 flex items-center overflow-hidden text-left text-[15px] text-white/45">
              <AnimatePresence mode="wait">
                <motion.span key={hint} className="truncate" initial={{ y: 14, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -14, opacity: 0 }} transition={{ duration: 0.3 }}>
                  Search: <span className="text-white/80">{hints[hint]}</span>
                </motion.span>
              </AnimatePresence>
            </span>
          )}
          <button type="submit" aria-label="Search articles" className="relative z-10 grid h-11 w-11 shrink-0 place-items-center rounded-full bg-white text-ink transition-transform hover:scale-105">
            <ArrowUp size={18} />
          </button>
        </form>

        {cats.length > 1 && (
          <div className="mx-auto mt-5 flex max-w-full justify-start gap-2 overflow-x-auto px-1 pb-1 [scrollbar-width:none] sm:justify-center" role="group" aria-label="Filter articles by topic">
            {["", ...cats].map((c) => (
              <button
                key={c || "all"}
                type="button"
                aria-pressed={cat === c}
                onClick={() => setCat(c)}
                className={`relative min-h-10 shrink-0 rounded-full border px-4 text-sm font-medium transition-colors ${cat === c ? "border-white text-ink" : "border-white/15 text-white/75 hover:border-white/40 hover:text-white"}`}
              >
                {cat === c && <motion.span layoutId="home-blog-cat" className="absolute inset-0 rounded-full bg-white" transition={{ type: "spring", stiffness: 400, damping: 34 }} />}
                <span className="relative">{c || "All"}</span>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Moving row of posts; stops while the mouse is over it */}
      <div className="group relative mt-10 [mask-image:linear-gradient(90deg,transparent,#000_10%,#000_90%,transparent)] motion-reduce:overflow-x-auto motion-reduce:[mask-image:none]">
        <ul key={cat} className="flex w-max gap-4 px-2 py-2 animate-marquee [animation-duration:60s] group-hover:[animation-play-state:paused] group-focus-within:[animation-play-state:paused] motion-reduce:animate-none">
          {loop.map((p, i) => (
            <li key={`${p.id}-${i}`} className="w-[300px] shrink-0 sm:w-[330px]" aria-hidden={i >= loop.length / 2 || undefined}>
              <Link href={`/blog/${p.slug}`} tabIndex={i >= loop.length / 2 ? -1 : undefined} className="block overflow-hidden rounded-[20px] border border-white/10 bg-[#0f0d16] text-left transition-colors hover:border-lav-400/50">
                <span className="block aspect-[16/9] overflow-hidden bg-[#1b1727]">
                  {p.cover ? (
                    <img src={p.cover} alt={p.coverAlt} loading="lazy" decoding="async" className="h-full w-full object-cover transition-transform duration-700 hover:scale-105" />
                  ) : (
                    <span className="grid h-full place-items-center font-display text-4xl font-semibold text-lav-300">{p.title.slice(0, 1)}</span>
                  )}
                </span>
                <span className="block p-4">
                  {p.category && <span className="block text-xs font-semibold uppercase tracking-wide text-lav-300">{p.category}</span>}
                  <span className="mt-1.5 line-clamp-2 block font-display text-[17px] font-semibold leading-snug tracking-tight text-white">{p.title}</span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </div>

      <div className="relative mt-8 text-center">
        <Link href="/blog" className="inline-flex items-center gap-1.5 text-sm font-semibold text-white/80 hover:text-white">All articles <ArrowUpRight size={15} /></Link>
      </div>
    </section>
  );
}
