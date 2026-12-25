import Link from "next/link";
import { ArrowUpRight, Check, MonitorPlay, PlayCircle, ShoppingBag } from "lucide-react";
import { buyLinkOut, buyOptions, productSlug, type Product } from "@/lib/content";
import { sized } from "@/lib/img";

const TONES: Record<string, string> = {
  "": "#2a1f6b",
  purple: "#2a1f6b",
  orange: "#5a3a08",
  pink: "#5a1240",
  blue: "#163a7a",
  green: "#0f3d2a",
};

// Products page: cards in pairs; a product set as big in Admin goes on top as a wide card. A product left on its own
// becomes a wide card too, so the grid never has an empty gap however many products there are.
// The home page uses the same cards; there "featured" comes from the product's "On the home page" setting.
export default function ProductsGrid({ products, whatsapp, home = false, lead = false }: { products: Product[]; whatsapp: string; home?: boolean; lead?: boolean }) {
  const set = products.findIndex((p) => (home ? p.home : p.page) === "featured");
  // Products page: all normal cards unless one is set as big in Admin. Home page: the first product is big if none is set.
  const fi = home ? Math.max(0, set) : set;
  const first = fi >= 0 ? products[fi] : undefined;
  const rest = products.filter((_, i) => i !== fi);
  if (lead && !first && products.length > 0) {
    // "Our products": bigger cards two in a row first, then three in a row, so no row is left with a gap.
    const n = products.length;
    if (n === 1) return <Wide p={products[0]} whatsapp={whatsapp} />;
    const big = n % 3 === 0 ? 0 : n % 3 === 2 ? 2 : 4;
    return (
      <div className="space-y-5">
        {big > 0 && <div className="grid gap-5 md:grid-cols-2">{products.slice(0, big).map((p) => <Card key={p.id} p={p} whatsapp={whatsapp} small />)}</div>}
        {n > big && <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{products.slice(big).map((p) => <Card key={p.id} p={p} whatsapp={whatsapp} small />)}</div>}
      </div>
    );
  }
  if (!home && !first) {
    return (
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {products.map((p) => <Card key={p.id} p={p} whatsapp={whatsapp} small />)}
      </div>
    );
  }
  const pairs = rest.length - (rest.length % 2);
  return (
    <div className="space-y-6 sm:space-y-7">
      {first && <Wide p={first} whatsapp={whatsapp} />}
      {pairs > 0 && (
        <div className="grid gap-6 sm:gap-7 md:grid-cols-2">
          {rest.slice(0, pairs).map((p) => <Card key={p.id} p={p} whatsapp={whatsapp} />)}
        </div>
      )}
      {rest.length % 2 === 1 && <Wide p={rest[rest.length - 1]} whatsapp={whatsapp} flip />}
    </div>
  );
}

function Visual({ p, big, small }: { p: Product; big?: boolean; small?: boolean }) {
  // The big card can be taller than its picture, so the picture is shown whole (no cropped edges).
  const tone = TONES[p.cardTone ?? ""] ?? TONES[""];
  return (
    <div className="relative h-full overflow-hidden text-white" style={{ background: `radial-gradient(110% 110% at 0% 0%, ${tone}, #0e0b17 70%)` }}>
      {p.cardImage ? (
        <>
        {/* Big card: the picture's own colours fill the space above and below it, so no dark bands show. */}
        {big && <img src={sized(p.cardImage, 1600)} alt="" aria-hidden loading="lazy" decoding="async" className="absolute inset-0 h-full w-full scale-125 object-cover blur-2xl" />}
        <img src={sized(p.cardImage, 1600)} alt={`${p.name} preview`} loading="lazy" decoding="async" className={`absolute inset-0 h-full w-full transition duration-700 group-hover:scale-[1.02] ${big ? "object-contain" : "object-cover"}`} />
        </>
      ) : (
        <>
          <span aria-hidden className="pointer-events-none absolute inset-0 [background-image:radial-gradient(rgba(255,255,255,.07)_1px,transparent_1px)] [background-size:18px_18px]" />
          {p.image && (
            <div className={`absolute bottom-0 right-0 overflow-hidden rounded-tl-[14px] bg-[#1d1a26] shadow-[0_30px_60px_-20px_rgba(0,0,0,.7)] ${big ? "left-[7%] top-[22%]" : "left-[9%] top-[26%]"}`}>
              <div className="flex gap-1.5 px-3 py-2.5" aria-hidden><i className="h-2 w-2 rounded-full bg-white/20" /><i className="h-2 w-2 rounded-full bg-white/20" /><i className="h-2 w-2 rounded-full bg-white/20" /></div>
              <img src={sized(p.image, 1280)} alt={`${p.name} screenshot`} loading="lazy" decoding="async" className="block w-full object-cover object-top" />
            </div>
          )}
        </>
      )}
      {/* Small cards with their own card picture skip this label: it would sit on top of the picture's own text. */}
      {!(small && p.cardImage) && <div className={`absolute flex items-center gap-2.5 ${small ? "left-4 top-4" : "left-6 top-6 sm:left-8 sm:top-8"}`}>
        <span className={`flex items-center gap-1.5 font-display font-semibold tracking-tight ${small ? "text-[14px]" : "text-[17px]"}`}>
          <img src="/brand/icon.svg" alt="" className={small ? "h-4 w-4" : "h-5 w-5"} /> Spinex
        </span>
        {p.status && (
          <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-bold uppercase tracking-[0.06em] ${p.status === "Live" ? "bg-emerald-400/15 text-emerald-300" : "bg-white/10 text-white/80"}`}>
            {p.status === "Live" && <span className="h-1.5 w-1.5 rounded-full bg-emerald-300" />}{p.status}
          </span>
        )}
      </div>}
    </div>
  );
}

function Info({ p, whatsapp, big, small }: { p: Product; whatsapp: string; big?: boolean; small?: boolean }) {
  const href = `/products/${productSlug(p)}`;
  const [main, ...more] = (p.price || "Price on request").split(/,\s+(?=[A-Za-z])/);
  // The product's own live demo link, or else its YouTube video (both set in Admin → Products).
  const demo = p.demoUrl?.trim() ? { href: p.demoUrl.trim(), label: "Live demo", Icon: MonitorPlay } : p.videoUrl?.trim() ? { href: p.videoUrl.trim(), label: "Watch video", Icon: PlayCircle } : null;
  const plansUrl = buyLinkOut(p);
  const buy = plansUrl || (buyOptions(p).length ? `${href}#buy` : "");
  return (
    <div className={`flex flex-1 flex-col ${big ? "p-7 sm:p-10" : small ? "p-5 sm:p-6" : "p-7 sm:p-8"}`}>
      {(p.category || p.audience) && <p className={`${small ? "text-[11px]" : "text-[12.5px]"} font-bold uppercase tracking-[0.12em] text-lav-700`}>{p.category || p.audience}</p>}
      <h2 className={`mt-2 font-display font-semibold tracking-[-0.035em] ${big ? "text-4xl sm:text-5xl" : small ? "text-2xl" : "text-3xl sm:text-4xl"}`}>
        <Link href={href} className="hover:text-lav-700">{p.name}</Link>
      </h2>
      <p className={`mt-2 leading-relaxed text-muted ${small ? "line-clamp-2 text-[14.5px]" : "text-[16.5px]"}`}>{p.tagline || p.description}</p>
      {p.features.length > 0 && (
        <ul className={`grid ${small ? "mb-5 mt-4 gap-2" : "mb-7 mt-6 gap-3"}`}>
          {p.features.slice(0, big ? 4 : small ? 2 : 3).map((f) => (
            <li key={f} className={`flex gap-3 leading-snug ${small ? "text-[13.5px]" : "text-[15px]"}`}>
              <span className="mt-px grid h-[22px] w-[22px] shrink-0 place-items-center rounded-full bg-lav-100 text-lav-600"><Check size={13} strokeWidth={3} /></span>
              {f}
            </li>
          ))}
        </ul>
      )}
      <div className={`mt-auto flex flex-wrap items-center justify-between border-t border-line ${small ? "gap-3 pt-4" : "gap-4 pt-6"}`}>
        <div>
          <p className={`font-display font-semibold tracking-tight ${small ? "text-lg" : "text-[22px]"}`}>{main}</p>
          {more.length > 0 && <p className="text-[13px] text-muted">{more.join(" · ")}</p>}
        </div>
        <div className="flex flex-wrap gap-2">
          {demo && (
            <a href={demo.href} target="_blank" rel="noreferrer" className={`inline-flex items-center gap-2 rounded-full border border-line font-semibold transition hover:border-ink ${small ? "min-h-10 px-3.5 text-[13px]" : "min-h-11 px-4 text-sm"}`}>
              <demo.Icon size={16} /> {demo.label}
            </a>
          )}
          {buy && (
            <a href={buy} {...(plansUrl ? { target: "_blank", rel: "noreferrer" } : {})} className={`inline-flex items-center gap-1.5 rounded-full bg-lav-600 font-semibold text-white transition hover:bg-lav-700 ${small ? "min-h-10 px-3.5 text-[13px]" : "min-h-11 px-4 text-sm"}`}>
              <ShoppingBag size={15} /> Buy now
            </a>
          )}
          <Link href={href} className={`inline-flex items-center gap-1.5 rounded-full bg-ink font-semibold text-white transition hover:bg-lav-700 ${small ? "min-h-10 px-3.5 text-[13px]" : "min-h-11 px-4 text-sm"}`}>
            {small ? "View" : "View product"} <ArrowUpRight size={15} />
          </Link>
        </div>
      </div>
    </div>
  );
}

function Wide({ p, whatsapp, flip = false }: { p: Product; whatsapp: string; flip?: boolean }) {
  return (
    <article className="group grid overflow-hidden rounded-[32px] border border-line bg-white shadow-[0_40px_80px_-50px_rgba(18,15,27,0.4)] lg:grid-cols-[1.25fr_1fr]">
      <div className={`aspect-[4/3] lg:aspect-auto lg:min-h-[520px] ${flip ? "lg:order-2" : ""}`}><Visual p={p} big /></div>
      <Info p={p} whatsapp={whatsapp} big />
    </article>
  );
}

function Card({ p, whatsapp, small = false }: { p: Product; whatsapp: string; small?: boolean }) {
  return (
    <article className={`group flex flex-col overflow-hidden border border-line bg-white ${small ? "rounded-[24px]" : "rounded-[32px]"}`}>
      <div className="aspect-[16/9]"><Visual p={p} small={small} /></div>
      <Info p={p} whatsapp={whatsapp} small={small} />
    </article>
  );
}
