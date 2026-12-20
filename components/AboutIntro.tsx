"use client";

import { motion } from "framer-motion";
import { Code2, Gauge, Handshake, LayoutGrid, MapPin, Megaphone, PenTool, ShieldCheck, Video } from "lucide-react";
import { useContent } from "./ContentProvider";
import { Reveal, SplitHeading } from "./Reveal";

const values = [
  { Icon: Gauge, title: "Speed is a feature", text: "Every page is tuned to load fast on mobile data, because slow sites lose customers." },
  { Icon: LayoutGrid, title: "Clarity over decoration", text: "Visitors should know what you do and how to reach you within seconds." },
  { Icon: ShieldCheck, title: "Built to last", text: "Secure setups, clean code and backups, so your site keeps working after launch." },
  { Icon: Handshake, title: "You own everything", text: "Domains, code, accounts and designs stay in your name. No lock-in." },
];

// One team for everything (shown under the intro).
const TEAM = [
  { Icon: PenTool, title: "Design", text: "Brand, UI, creatives" },
  { Icon: Code2, title: "Development", text: "Websites, apps, software" },
  { Icon: Megaphone, title: "Marketing", text: "SEO, ads, social" },
  { Icon: Video, title: "Content", text: "Video, reels, copy" },
];

// Lines from the four skill boxes (corners) to Spinex in the middle; order matches TEAM.
const PATHS = ["M70 40 C 200 40 200 110 280 110", "M490 40 C 360 40 360 110 280 110", "M70 180 C 200 180 200 110 280 110", "M490 180 C 360 180 360 110 280 110"];

// "A, b c." → "A, *b c.*" so the part after the first comma can show lighter.
function softTail(title: string) {
  const t = title.replace(/\*/g, "");
  const i = t.indexOf(",");
  if (i < 0 || i === t.length - 1) return t;
  return `${t.slice(0, i + 1)} *${t.slice(i + 1).trim()}*`;
}

export default function AboutIntro() {
  const { content } = useContent();

  return (
    <>
      {/* Who we are: team photo (Admin → About → Image) and the four skills joining in the middle */}
      <section className="overflow-hidden bg-white py-24 sm:py-32" data-about-who>
        <div className="container-x grid items-center gap-14 xl:grid-cols-[minmax(0,480px)_1fr] xl:gap-16">
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: "-80px 0px" }}
            transition={{ duration: 0.7 }}
            className="relative mx-auto w-full max-w-xl [perspective:1000px] xl:max-w-none"
          >
            <motion.div
              whileHover={{ rotateY: 0, rotateX: 0 }}
              initial={{ rotateY: 8 }}
              transition={{ type: "spring", stiffness: 120, damping: 16 }}
              className="aspect-[4/5] overflow-hidden rounded-[28px] bg-mist shadow-[0_40px_80px_-35px_rgba(60,40,140,0.45)] sm:aspect-[4/3] xl:aspect-[26/25]"
            >
              {content.about.image ? (
                <img src={content.about.image} alt={`${content.brand.name || "Spinex"} team`} loading="lazy" decoding="async" className="h-full w-full object-cover" />
              ) : (
                <div className="grid h-full place-items-center bg-gradient-to-br from-lav-100 to-lav-300 font-display text-6xl font-semibold text-lav-700">{(content.brand.name || "S").slice(0, 1)}</div>
              )}
            </motion.div>
            {content.contact.location && (
              <div className="absolute -bottom-5 right-4 flex items-center gap-3 rounded-2xl bg-white px-4 py-3 shadow-[0_24px_40px_-14px_rgba(60,40,140,0.45)] ring-1 ring-line sm:-right-6 sm:bottom-10">
                <span className="grid h-10 w-10 place-items-center rounded-xl bg-lav-100 text-lav-600"><MapPin size={18} /></span>
                <span>
                  <span className="block text-xs text-muted">Based in</span>
                  <span className="block font-display text-[15px] font-semibold">{content.contact.location.split(",").slice(0, 2).join(",")}</span>
                </span>
              </div>
            )}
          </motion.div>

          <div>
            <p className="text-[13px] font-semibold uppercase tracking-[0.12em] text-lav-700">Who we are</p>
            <SplitHeading text={softTail(content.about.title)} markClass="text-ink/25" className="h-display mt-4 text-[2.4rem] sm:text-5xl xl:text-[3.4rem]" />
            <Reveal delay={0.1}><p className="mt-5 text-lg leading-relaxed text-muted">{content.about.body}</p></Reveal>
            {content.about.philosophy && (
              <Reveal delay={0.15}><p className="mt-5 border-l-2 border-lav-500 pl-4 text-[15.5px] italic leading-relaxed text-ink/75">{content.about.philosophy}</p></Reveal>
            )}

            {/* Four skills joined to Spinex with moving light (computers) */}
            <div className="relative mt-10 hidden h-[220px] sm:block" aria-hidden>
              <svg viewBox="0 0 560 220" preserveAspectRatio="none" className="absolute inset-0 h-full w-full">
                {PATHS.map((d) => <path key={d} d={d} fill="none" stroke="rgb(var(--c-lav-200))" strokeWidth="2" />)}
                {PATHS.map((d, i) => (
                  <motion.path
                    key={`b${i}`}
                    d={d}
                    fill="none"
                    stroke="rgb(var(--c-lav-500))"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    pathLength={1}
                    strokeDasharray="0.18 1"
                    initial={{ strokeDashoffset: 1.18 }}
                    animate={{ strokeDashoffset: [1.18, 0] }}
                    transition={{ duration: 2.4, delay: i * 0.6, repeat: Infinity, repeatDelay: 0.8, ease: "easeInOut" }}
                    style={{ filter: "drop-shadow(0 0 4px rgb(var(--c-lav-400)))" }}
                  />
                ))}
              </svg>
              {TEAM.map(({ Icon, title }, i) => (
                <span key={title} className={`absolute flex items-center gap-2 rounded-xl border border-line bg-white px-3.5 py-2.5 text-sm font-semibold shadow-sm ${["left-0 top-[6%]", "right-0 top-[6%]", "left-0 bottom-[6%]", "right-0 bottom-[6%]"][i]}`}>
                  <Icon size={16} className="text-lav-600" />{title}
                </span>
              ))}
              <span className="absolute left-1/2 top-1/2 grid h-16 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-2xl bg-ink px-5 font-display text-[15px] font-semibold text-white shadow-[0_0_0_8px_rgb(var(--c-lav-100)),0_20px_40px_-12px_rgba(18,15,27,0.5)]">
                {content.brand.name || "Spinex"}
              </span>
            </div>
            {/* Phones: the four skills as tiles */}
            <ul className="mt-8 grid grid-cols-2 gap-3 sm:hidden">
              {TEAM.map(({ Icon, title, text }) => (
                <li key={title} className="flex items-center gap-3 rounded-[18px] border border-line p-3.5">
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-lav-100 text-lav-600"><Icon size={18} /></span>
                  <span className="min-w-0"><span className="block text-sm font-semibold">{title}</span><span className="block text-xs text-muted">{text}</span></span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      <section className="bg-night py-24 text-white sm:py-32">
        <div className="container-x">
          <SplitHeading text="What we hold ourselves to." className="h-display mb-14 max-w-2xl text-4xl sm:text-6xl" />
          <div className="grid gap-px overflow-hidden rounded-[28px] bg-white/10 sm:grid-cols-2">
            {values.map(({ Icon, title, text }, i) => (
              <motion.div
                key={title}
                initial={{ opacity: 0 }}
                whileInView={{ opacity: 1 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.1, duration: 0.6 }}
                className="group bg-night p-8 transition-colors duration-500 hover:bg-[#100d18] sm:p-10"
              >
                <Icon size={28} className="text-lav-300 transition-transform duration-500 group-hover:-rotate-12 group-hover:scale-110" />
                <h3 className="mt-8 font-display text-2xl font-semibold">{title}</h3>
                <p className="mt-3 max-w-sm text-white/60">{text}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}
