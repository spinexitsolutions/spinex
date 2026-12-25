import published from "./content.json";

export type Service = {
  id: string;
  title: string;
  short: string;
  description: string;
  tags: string[];
  image: string;
  // Detail page (/services/<slug>)
  slug: string;
  seoTitle: string;
  seoDescription: string;
  body: string; // Markdown
  features: string[];
  faqs: string; // "Question" line, "Answer" line, blank line between pairs
  badge?: string; // small label on the home page card, e.g. New or Popular
  anim?: string; // home page card animation (a service id like "web"); empty = its own, or an icon
};

export type Job = { id: string; title: string; type: string; location: string; experience: string; salary: string; description: string; requirements: string[] };

import type { ProjectDisplay } from "./project-display";
export { PROJECT_DISPLAYS, projectDisplay, projectSlug, type ProjectDisplay } from "./project-display";

export type Project = {
  id: string;
  title: string;
  type?: "client" | "demo"; // demo = made to show our skills, not for a client
  category: string;
  summary: string;
  image: string;
  url: string;
  display?: ProjectDisplay | "";
  hero?: string; // website: screenshot of just the first screen (shown in a Mac window on the cards)
  screen?: string; // website: full-page screenshot · e-commerce: seller dashboard · on-demand: admin panel
  mobile?: string; // website: mobile screenshot · on-demand: customer app
  home?: string; // home page "Our work": "featured" = big card, "" = small card, "hide" = not shown
  page?: string; // Work page: "featured" = big card, "" = small card (default)
  partner?: string; // on-demand: partner app
  video?: string; // YouTube or .mp4 link
  videoShape?: "wide" | "reel";
  images?: string[]; // social posts, design pieces, ad creative, product photos
  results?: string[]; // "Label: value", e.g. "Leads per month: 40 → 180"
  handle?: string; // @account or brand name
  platforms?: string[]; // marketplaces for e-commerce management
  items?: string[]; // e-commerce products: "Name | price | note"
  // Case study page at /work/<slug>. Every project gets a page; empty sections are left out.
  slug?: string;
  client?: string; // client or brand name (leave empty to keep it private)
  industry?: string;
  year?: string;
  duration?: string; // e.g. "6 weeks"
  services?: string[]; // what we did, e.g. Website, SEO, Meta ads
  challenge?: string; // Markdown: the client's problem
  solution?: string; // Markdown: what we did
  outcome?: string; // Markdown: the result
  quote?: string; // client testimonial
  quoteBy?: string; // e.g. "Rahul Sharma, Owner"
  hidePage?: boolean | "" | "hide"; // set = no case study page (card only)
  seoTitle?: string;
  seoDescription?: string;
};



export type Industry = {
  id: string;
  title: string;
  description: string;
  image: string;
  points: string[];
  icon?: string; // a key from lib/industry-icons.ts
};

// photo: client's photo (optional; initials are shown without it). rating: "5", "4" or "" (no stars).
export type Testimonial = { id: string; name: string; role: string; quote: string; photo?: string; rating?: string };

export type Faq = { id: string; q: string; a: string; keywords: string[] };

// Local SEO page for one city: /website-development-<slug> (e.g. /website-development-jaipur).
export type CityPage = {
  id: string;
  show: boolean;
  city: string;
  state: string;
  slug: string; // jaipur → /website-development-jaipur
  heading: string;
  intro: string;
  metaTitle: string;
  metaDescription: string;
  stats: { id: string; value: string; label: string }[];
  services: { id: string; title: string; text: string }[];
  why: string[];
  areas: string[];
  faqs: { id: string; q: string; a: string }[];
  nearby: string[];
};
// Company profile brochure (PDF) at /company-profile. Services, projects, testimonials and the rest come from
// the rest of the site content; these are the brochure's own words and switches.
export type CompanyProfile = {
  public: boolean; // anyone with the link can open it, and the footer shows a download link
  title: string;
  year: string;
  tagline: string;
  cover: string;
  aboutHeading: string;
  about: string; // empty: uses About → body
  mission: string;
  vision: string;
  highlights: string[];
  ctaHeading: string;
  ctaText: string;
  address: string; // empty: uses Contact details → location
  website: string;
  show: { stats: boolean; services: boolean; industries: boolean; process: boolean; work: boolean; testimonials: boolean };
};

export const citySlug = (c: Pick<CityPage, "slug" | "city">) =>
  (c.slug || c.city).toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "city";
export const cityPath = (c: Pick<CityPage, "slug" | "city">) => `/website-development-${citySlug(c)}`;

export type Stat = { id: string; value: string; label: string };

export type ProcessStep = { id: string; title: string; time: string; text: string; gets: string[]; short?: string };
// Extras for the home page Process section: seconds per step and the strip under it.
export type ProcessExtras = { seconds: number; ctaShow: boolean; ctaPoints: string[]; ctaLabel: string; ctaLink: string };
export const defaultProcessExtras: ProcessExtras = {
  seconds: 3,
  ctaShow: true,
  ctaPoints: ["First call is free", "Written quote within a day", "Most websites live in 2–4 weeks"],
  ctaLabel: "Start your project",
  ctaLink: "/contact",
};
// Opening animation of the website (and the short transition between pages), set in Admin → Intro animation.
export const INTRO_STYLES = ["particles", "warp", "agency", "ripple", "spotlight", "pendraw", "logo", "counter", "letters", "split", "circle", "typing", "stripes", "minimal"] as const;
export type IntroStyle = (typeof INTRO_STYLES)[number];
export const PAGE_TRANSITIONS = ["none", "fade", "curtain", "wipe", "logo"] as const;
export type PageTransition = (typeof PAGE_TRANSITIONS)[number];
export type IntroSettings = {
  enabled: boolean;
  style: IntroStyle;
  when: "session" | "always"; // first page of each visit, or every time the website is opened
  pages: "all" | "home"; // which page can start with the intro
  speed: "fast" | "normal" | "slow";
  title: string;
  tagline: string;
  cornerLeft: string;
  cornerRight: string;
  showLogo: boolean;
  background: string; // "" = brand dark
  accent: string; // "" = brand colour
  text: string; // "" = white
  pageTransition: PageTransition;
  admin: boolean; // play it when the admin panel opens too
};
export const defaultIntro: IntroSettings = {
  enabled: true,
  style: "logo",
  when: "session",
  pages: "all",
  speed: "normal",
  title: "Spinex",
  tagline: "Websites · Apps · Digital growth",
  cornerLeft: "Spinex IT Solutions",
  cornerRight: "Jaipur, India",
  showLogo: true,
  background: "",
  accent: "",
  text: "",
  pageTransition: "curtain",
  admin: false,
};

// Homepage hero: one of several designs, picked and customised in Admin → Homepage hero.
export const HERO_DESIGNS = ["classic", "centered", "split", "fullscreen", "bento", "aurora", "type"] as const;
export type HeroDesign = (typeof HERO_DESIGNS)[number];
// Moving background behind the Classic and Centered hero designs (components/home/HeroBackground.tsx).
export const HERO_BGS = ["dots", "aurora", "wave", "trail", "icons", "torch", "orb", "india", "none"] as const;
export type HeroBg = (typeof HERO_BGS)[number];
// Scenes the box on the right of the hero can show, one per service (components/home/LiveBuild.tsx).
export const HERO_SCENES = ["web", "ai", "ecommerce", "saas", "marketing", "social", "app", "video", "design", "promotion"] as const;
export type HeroScene = (typeof HERO_SCENES)[number];
export const HERO_SCENES_DEFAULT: HeroScene[] = ["web", "ai", "ecommerce", "saas"];
// Background pattern drawn under the moving effect (components/home/HeroPattern.tsx).
export const HERO_PATTERNS = [
  "none",
  "dots", "plus", "graph", "topo", "honeycomb", "circuit", "isometric", "diagonal", "radar", "stars", "floor", "grain",
  "mesh", "beams", "rays", "ribbons", "halftone", "constellation", "tunnel", "holo", "coderain", "flow", "glowgrid", "orbits",
  "aurora-curtains", "aurora-top", "aurora-grain", "blobs", "orbs", "prism", "bokeh", "aurora-grid", "waves", "swirl", "sunset", "colordots",
] as const;
export type HeroPattern = (typeof HERO_PATTERNS)[number];
export type HeroSettings = {
  kicker: string; title: string; subtitle: string; primaryCta: string; secondaryCta: string;
  design: HeroDesign;
  bg?: HeroBg; // background effect, "dots" when not set
  pattern?: HeroPattern; // still or slow background under the effect, "none" when not set
  highlight: string; // words of the headline shown in the highlight colour ("" = none)
  primaryLink: string; secondaryLink: string;
  image: string; // split and full-screen designs
  video: string; // full-screen design (.mp4), optional
  overlay: number; // full-screen design: how dark the layer over the photo is, 0–90
  accent: string; // highlight colour, "" = brand
  showStats: boolean; showLocation: boolean; showTicker: boolean;
  scenes?: HeroScene[]; // up to 4, in this order, for the box on the right (Classic design)
};
export const heroDefaults: Omit<HeroSettings, "kicker" | "title" | "subtitle" | "primaryCta" | "secondaryCta"> = {
  design: "classic", bg: "dots", pattern: "none", highlight: "", primaryLink: "/contact", secondaryLink: "/work",
  image: "/images/stock/photo-1522071820081-009f0129c71c.jpg", video: "", overlay: 55, accent: "",
  showStats: true, showLocation: true, showTicker: true, scenes: HERO_SCENES_DEFAULT,
};

// "The people behind Spinex" on the About page, set in Admin → About and stats → Founders.
export type Founder = { id: string; name: string; role: string; bio: string; photo: string; linkedin: string };
export type Founders = { show: boolean; heading: string; intro: string; people: Founder[] };
export const foundersDefaults: Founders = {
  show: true,
  heading: "The people behind Spinex.",
  intro: "A small team you can call directly. You talk to the people who build your project.",
  people: [
    { id: "palak", name: "Palak Parik", role: "Founder", bio: "Builds websites and runs digital marketing for Spinex clients.", photo: "", linkedin: "https://www.linkedin.com/in/palakparik" },
    { id: "shiva", name: "Shiva Pareek", role: "Co-Founder", bio: "Works with clients from the first call to launch, so every project is delivered on time.", photo: "", linkedin: "https://www.linkedin.com/in/shivapareek" },
    { id: "supriya", name: "Supriya", role: "Co-Founder", bio: "Looks after design and client support, so every brand looks right and gets quick help.", photo: "", linkedin: "" },
  ],
};

// Custom mouse cursor on the website (desktop only; phones and tablets keep the normal touch), set in Admin → Site settings → Intro & cursor.
export const CURSOR_STYLES = ["ring", "dot", "blend", "glow"] as const;
export type CursorStyle = (typeof CURSOR_STYLES)[number];
// Moving trail drawn behind the mouse (components/CursorTrail.tsx). Works with or without the custom cursor.
export const CURSOR_TRAILS = [
  "none", "fluid", "work", "pills", "letters", "ink", "shards", "mosaic", "sparkles", "code",
  "gooey", "pixels", "ribbon", "rings", "neon", "orbit", "comet", "lightning", "glitch",
] as const;
export type CursorTrail = (typeof CURSOR_TRAILS)[number];
// Look and hover effect of the website's buttons (app/button-fx.css), set in the same admin section.
export const BUTTON_STYLES = ["default", "split", "glass", "sticker", "ring", "keycap", "minimal", "techcut", "beam", "mesh"] as const;
export type ButtonStyle = (typeof BUTTON_STYLES)[number];
export const BUTTON_HOVERS = ["default", "liquid", "roll", "glow", "spotlight", "burst", "lift", "follow", "aurora", "holo", "draw", "spark", "doors", "wave", "magnet", "flip"] as const;
export type ButtonHover = (typeof BUTTON_HOVERS)[number];
// Look of the navbar links: how the current page and hover are shown (components/Navbar.tsx, app/nav-fx.css).
export const NAV_STYLES = ["default", "underline", "capsule", "dot", "segmented", "brackets", "gradient", "elastic", "neon", "marker", "icons", "glowbar"] as const;
export type NavStyle = (typeof NAV_STYLES)[number];
export type CursorSettings = {
  enabled: boolean; style: CursorStyle; color: string /* "" = brand colour */; admin: boolean; trail?: CursorTrail;
  btnStyle?: ButtonStyle; btnHover?: ButtonHover; navStyle?: NavStyle;
  smoothScroll?: boolean; // extra-smooth mouse-wheel scrolling on computers (Lenis); off = the browser's own scrolling
};
export const defaultCursor: CursorSettings = { enabled: true, style: "ring", color: "", admin: false, trail: "none", btnStyle: "default", btnHover: "default", navStyle: "default", smoothScroll: false };

export type Goal = { id: string; short: string; label: string; steps: string[]; services: string[] };
export type Heading = { heading: string; intro: string; eyebrow?: string; helpTitle?: string; helpText?: string; helpNote?: string };
export type PageText = { title: string; intro: string };
export type HomeBlock = { id: string; visible: boolean };

// Home page sections that can be shown, hidden and reordered from the admin panel.
export const HOME_BLOCKS: Record<string, string> = {
  trusted: "Trusted by (client logos)",
  marquee: "Tools strip",
  services: "Services",
  why: "Why Spinex",
  process: "Process",
  work: "Projects",
  products: "Our products",
  showreel: "Showreel video",
  industries: "Who we work with",
  goals: "Goal picker",
  testimonials: "Testimonials",
  reviews: "Google reviews",
  planner: "Project planner",
  blog: "Latest articles",
  seo: "SEO text",
  faq: "FAQ",
  contact: "Contact section",
};

// Saved order of home sections plus any section added later. "trusted" (added later) goes to the top,
// right under the hero; other new sections go to the end.
export function homeOrder(layout: HomeBlock[] | undefined): HomeBlock[] {
  const saved = (layout ?? []).filter((b) => b && b.id in HOME_BLOCKS);
  const missing = Object.keys(HOME_BLOCKS).filter((id) => !saved.some((b) => b.id === id)).map((id) => ({ id, visible: true }));
  // Google reviews (added later) go right after Testimonials.
  const out = [...missing.filter((b) => b.id === "trusted"), ...saved, ...missing.filter((b) => b.id !== "trusted" && b.id !== "reviews" && b.id !== "products")];
  // "Our products" (added later) goes right after Projects.
  if (missing.some((b) => b.id === "products")) {
    const at = out.findIndex((b) => b.id === "work");
    out.splice(at >= 0 ? at + 1 : out.length, 0, { id: "products", visible: true });
  }
  if (missing.some((b) => b.id === "reviews")) {
    const at = out.findIndex((b) => b.id === "testimonials");
    out.splice(at >= 0 ? at + 1 : out.length, 0, { id: "reviews", visible: true });
  }
  return out;
}

// Bar fixed to the bottom of the screen on phones: Call, WhatsApp and Get a quote.
export type MobileBar = { show: boolean; call: boolean; whatsapp: boolean; quote: boolean; quoteLabel: string; quoteLink: string };
export const FAQ_HELP = { helpTitle: "Still have a question?", helpText: "Talk to a real person, or get an instant answer from our assistant.", helpNote: "We usually reply within an hour, Mon–Sat" };
// Footer (Admin → Site settings → Footer). Every link has a key; keys listed in `hide` are not shown.
export type FooterLink = { id: string; label: string; href: string; column: "services" | "company" | "legal" };
export type FooterSettings = {
  wordmark: string; animate: boolean; products: boolean;
  productsCount?: number; // how many products the "Our products" column shows
  titles?: { services: string; company: string; products: string };
  hide?: string[]; // keys from footerLinks(), e.g. "company:careers", "service:<id>", "info:phone"
  extra?: FooterLink[]; // own links added in the admin
  copyright?: string; // text after the year; empty = "<brand>. All rights reserved."
};
export const defaultFooter: FooterSettings = {
  wordmark: "SPINEX", animate: true, products: true, productsCount: 3,
  titles: { services: "Services", company: "Company", products: "Our products" },
  hide: [], extra: [], copyright: "",
};
export const defaultMobileBar: MobileBar = { show: false, call: true, whatsapp: true, quote: true, quoteLabel: "Get a quote", quoteLink: "/contact" };

// "Trusted by" strip: client logos (or names) and an optional Google rating line.
export type ClientLogo = { id: string; name: string; logo: string; url: string };
export type TrustedBy = {
  show: boolean; // logo strip on or off
  title: string;
  items: ClientLogo[];
  ratingShow: boolean; // rating line on or off
  rating: string; // e.g. "4.9"
  reviewCount: string; // e.g. "25"
  ratingSource: string; // e.g. "Google"
  reviewUrl: string; // link to the reviews
};

// Email sent to the visitor right after an enquiry, and the WhatsApp alert to you (Admin → Lead emails and alerts).
export type LeadReplies = {
  autoReply: boolean;
  replySubject: string; // {name} {service} {phone} {email} {company} are filled in
  replyTitle: string;
  replyBody: string; // blank line = new paragraph
  replyWhatsappButton: boolean; // "Chat with us on WhatsApp" button (number from Contact details)
  whatsappAlert: boolean; // WhatsApp message to you for every new enquiry (set up in API keys)
  waTemplates: WaTemplate[]; // ready WhatsApp messages for the team to send to leads
};

// A ready WhatsApp message picked from a lead ({name} {service} {company} {phone} are filled in).
export type WaTemplate = { id: string; label: string; text: string };
export const defaultWaTemplates: WaTemplate[] = [
  { id: "hello", label: "First reply", text: "Namaste {name}! This is {company}. Thank you for your enquiry about {service}. When is a good time to call you for 5 minutes?" },
  { id: "quote", label: "Quotation sent", text: "Hi {name}, we have sent you the quotation for {service}. Please have a look and tell us if you would like any changes." },
  { id: "follow", label: "Follow-up", text: "Hi {name}, just checking in. Did you get a chance to look at our proposal for {service}? Happy to answer any questions." },
  { id: "missed", label: "Missed your call", text: "Hi {name}, we tried calling you about {service} but couldn't reach you. Please tell us a good time to call back." },
  { id: "work", label: "Our work", text: "Hi {name}, here are some of the websites and projects we have built: https://spinexitsolutions.com/work" },
];

export type Signer = { id: string; name: string; title: string; image: string };

export type InternRole = { id: string; title: string; description: string; skills: string[] };

// Our own software and SaaS, shown on /products.
export type Product = {
  id: string;
  name: string;
  slug: string; // /products/<slug>
  tagline: string; // one line under the name
  description: string; // short paragraph for cards and Google
  category: string; // e.g. "WhatsApp marketing", "CRM"
  group?: string; // Products page filter chip, e.g. "Education", "Healthcare" (products with the same group are filtered together)
  audience: string; // who it is for
  status: string; // "Live", "Beta", "Coming soon"
  image: string; // cover screenshot
  gallery: string[]; // more screenshots (image links)
  features: string[];
  price: string; // e.g. "₹2,999/month" or "Price on request"
  demoUrl: string; // live demo link (optional)
  demoUser?: string; // demo account login ID, shown on the product page (demo accounts only: it is public)
  demoPass?: string; // demo account password, shown on the product page
  demoNote?: string; // short line under the demo login, e.g. "Demo data resets every night"
  buy?: string; // Buy now button: "" or "whatsapp" = online payment when there is a price ("whatsapp" opens WhatsApp when there isn't), "none" = no button
  buyPlans?: string[]; // what can be bought online, one per line: "Lifetime licence | 9999". Empty = the price, when it is a single one-time amount
  buyUrl?: string; // the product sells its own plans: Buy now opens this link instead
  home?: string; // home page "Our products": "featured" = big card, "" = small card, "hide" = not shown
  homePoints?: string[]; // short points for the home page cards (falls back to the first features)
  section?: string; // Products page part: "main" = Our products (top), "crm" = CRM and management software (below), "" = automatic
  page?: string; // Products page: "featured" = the big card at the top, "" = normal card
  cardImage?: string; // Products page card picture (Spinex-style design); falls back to the cover screenshot in a frame
  cardTone?: string; // colour behind the card picture: purple, orange, pink, blue, green
  videoUrl: string; // YouTube link (optional)
  body: string; // Markdown, page text
  faqs: string; // Q line, A line, blank line between
  seoTitle: string;
  seoDescription: string;
};

// Products page headings of the two parts (Admin → Products → Products list).
export type ProductSections = { mainTitle: string; mainText: string; crmTitle: string; crmText: string };
export const PRODUCT_SECTIONS: ProductSections = {
  mainTitle: "Our products",
  mainText: "Software we designed ourselves and run every day.",
  crmTitle: "CRM and management software",
  crmText: "Ready-made systems for each type of business, set up with your name, logo and data.",
};
export const productSections = (c: { productSections?: Partial<ProductSections> }): ProductSections => ({
  mainTitle: c.productSections?.mainTitle?.trim() || PRODUCT_SECTIONS.mainTitle,
  mainText: c.productSections?.mainText ?? PRODUCT_SECTIONS.mainText,
  crmTitle: c.productSections?.crmTitle?.trim() || PRODUCT_SECTIONS.crmTitle,
  crmText: c.productSections?.crmText ?? PRODUCT_SECTIONS.crmText,
});
// The industry systems that were on the page before the two parts existed. Anything else is a main product
// until it is moved in Admin → Products → "Which part".
const CRM_SLUGS = new Set([
  "qr-restaurant-software", "school-college-lms", "gym-management-software", "hospital-management-software", "salon-spa-software", "hotel-management-software",
  "real-estate-crm", "coaching-management-software", "retail-pos-billing-software", "hr-payroll-software", "society-management-app", "fleet-management-software",
]);
export const isCrmProduct = (p: Product) => (p.section ? p.section === "crm" : CRM_SLUGS.has(productSlug(p)));

// What a visitor can pay for on the product page. A monthly or "from" price is never charged by itself: add it under "Buy online".
export type BuyOption = { label: string; amount: number };
export function buyOptions(p: Pick<Product, "price" | "buy" | "buyPlans" | "buyUrl" | "name">): BuyOption[] {
  if (p.buy === "none" || p.buyUrl?.trim()) return [];
  const money = (t: string) => Number(t.replace(/[₹,\s]|rs\.?/gi, ""));
  const ok = (n: number) => Number.isFinite(n) && n >= 1 && n <= 500000;
  const plans = (p.buyPlans ?? []).map((line) => {
    const i = line.lastIndexOf("|");
    return i < 0 ? { label: p.name, amount: money(line) } : { label: line.slice(0, i).trim() || p.name, amount: money(line.slice(i + 1)) };
  }).filter((o) => ok(o.amount));
  if (plans.length) return plans.filter((o, i) => plans.findIndex((x) => x.label === o.label) === i).slice(0, 8);
  const m = (p.price || "").trim().match(/^(?:₹|rs\.?)\s*([\d,]+(?:\.\d+)?)\s*(?:\/-)?\s*(one[\s-]?time|lifetime|once)?$/i);
  return m && ok(money(m[1])) ? [{ label: m[2] ? "One-time payment" : p.name, amount: money(m[1]) }] : [];
}
// Our own SaaS products sell their plans inside the product, which switches the plan on by itself.
const BUY_URLS: Record<string, string> = { "meesho-shipping-checker": "https://seller.spinexitsolutions.com/pricing", agencyvault: "https://agencyvault.tech/#pricing" };
export const buyLinkOut = (p: Product) => (p.buy === "none" || p.buyPlans?.length ? p.buyUrl?.trim() || "" : p.buyUrl?.trim() || BUY_URLS[productSlug(p)] || "");

// "Buy now" link: opens WhatsApp with a ready message (Admin → Products → Buy now button).
export function productBuyLink(p: Pick<Product, "name" | "price" | "buy">, whatsapp: string) {
  const to = String(whatsapp || "").replace(/\D/g, "");
  if (p.buy !== "whatsapp" || !to) return "";
  return `https://wa.me/${to}?text=${encodeURIComponent(`Hi, I want to buy ${p.name}${p.price ? ` (${p.price})` : ""}. Please share the payment details.`)}`;
}

// Home page numbers can count things for you: write {products}, {projects} or {services} as the value in Admin → Numbers.
export function liveStats(c: Pick<SiteContent, "stats" | "products" | "projects" | "services">): SiteContent["stats"] {
  const n = {
    products: (c.products ?? []).filter((x) => x.name).length,
    projects: (c.projects ?? []).filter((x) => x.title).length,
    services: (c.services ?? []).length,
  } as Record<string, number>;
  return (c.stats ?? []).map((s) => ({ ...s, value: String(s.value ?? "").replace(/\{(products|projects|services)\}/g, (_, k: string) => String(n[k])) }));
}

export const productSlug = (p: Pick<Product, "slug" | "name" | "id">) =>
  String(p.slug || p.name || p.id || "").toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || p.id;

export type PlanTime = { id: string; min: number; max: number; monthly: boolean }; // id = service id, days
export type PlanSize = { id: string; label: string; hint: string; factor: number };
export type PlanExtra = { id: string; label: string; days: number };
export type PlannerSettings = { times: PlanTime[]; sizes: PlanSize[]; extras: PlanExtra[]; note: string };

import type { ThemeSettings } from "./theme";
import { defaultType, type TypeSettings } from "./typography";

export type SiteContent = {
  contentVersion: number; // format of the saved data; one-time upgrades of old defaults run only below CONTENT_VERSION
  theme: ThemeSettings;
  typography: TypeSettings; // fonts and text animation (Admin → Fonts & text)
  planner: PlannerSettings;
  removedServices: string[]; // built-in service ids the admin deleted on purpose
  brand: { name: string; logo: string; tagline: string };
  hero: HeroSettings;
  sections: {
    services: Heading; why: Heading; process: Heading; work: Heading; industries: Heading; goals: Heading;
    planner: Heading; blog: Heading; faq: Heading; contact: Heading; testimonials: Heading; products: Heading; tools: string[]; toolsTitle?: string;
  };
  process: ProcessStep[];
  processExtras?: ProcessExtras;
  goals: Goal[];
  pages: { about: PageText; services: PageText; products: PageText; work: PageText; contact: PageText; internship: PageText; blog: PageText; careers: PageText };
  homeLayout: HomeBlock[];
  seo: {
    metaTitle: string; metaDescription: string; keywords: string[]; heading: string; text: string; areas: string[];
    googleVerification: string; // code from Google Search Console (HTML tag method)
    bingVerification: string; // code from Bing Webmaster Tools (meta tag method)
    indexNow: boolean; // tell Bing and others when pages change
  };
  about: { title: string; body: string; philosophy: string; image: string };
  founders: Founders;
  stats: Stat[];
  services: Service[];
  projects: Project[];
  products: Product[];
  productSections?: Partial<ProductSections>;
  industries: Industry[];
  testimonials: Testimonial[];
  trusted: TrustedBy;
  leadReplies: LeadReplies;
  showreel: { title: string; video: string; poster: string; videoMobile: string; posterMobile: string; eyebrow?: string; intro?: string }; // *Mobile: portrait 9:16 for phones
  intro: IntroSettings;
  cursor: CursorSettings;
  banners: { about: string; services: string; products: string; work: string; contact: string; internship: string; blog: string; careers: string; blogCover: string };
  certificate: { title: string; body: string; verifyUrl: string; signers: Signer[] };
  careers: { open: boolean; intro: string; perks: string[]; jobs: Job[] };
  integrations: { whatsappButton: boolean; whatsappText: string; mobileBar?: MobileBar; footer?: FooterSettings; gaId: string; clarityId: string; metaPixelId: string; gtmId: string; cookieBanner: boolean; cookieText: string };
  internship: { open: boolean; intro: string; modes: string[]; durations: string[]; perks: string[]; roles: InternRole[] };
  // Contact page: the dark form box, the info cards and the FAQ.
  contactPage: {
    eyebrow: string; heading: string; intro: string;
    steps: { id: string; title: string; note: string }[];
    hours: string; hoursNote: string; emailNote: string; showMap: boolean;
    faqTitle: string; faqs: { id: string; q: string; a: string }[];
  };
  contact: {
    email: string;
    phone: string;
    whatsapp: string;
    location: string;
    instagram: string;
    linkedin: string;
    youtube: string;
  };
  chatbot: { name: string; greeting: string; faqs: Faq[]; voice?: VoiceSettings };
  cities: CityPage[];
  profile: CompanyProfile;
};

// Voice for the website assistant (Admin → Chatbot → Voice assistant). Speech is heard and spoken by the visitor's browser.
export type VoiceSettings = {
  enabled: boolean;
  lang: "en" | "hi" | "hinglish"; // the language it starts in; the visitor can switch
  voice: "female" | "male";
  voiceName?: string; // Gemini voice, e.g. Kore; empty = default for the chosen gender
  engine: "natural" | "browser"; // natural = Gemini text-to-speech (human-like, free limits); browser = the device's own voice
  greeting: string; // spoken when voice mode opens
  notes: string; // extra things the AI should know or follow
  askAfter: number; // ask for name, phone and email after this many questions (0 = only when the visitor wants a quote)
};
export const defaultVoice: VoiceSettings = {
  enabled: true,
  lang: "hinglish",
  voice: "female",
  voiceName: "",
  engine: "natural",
  greeting: "Namaste! Main Spinex AI hoon. Website, online store, SEO ya ads ke baare me kuch bhi poochiye.",
  notes: "",
  askAfter: 2,
};
export const voiceSettings = (c: SiteContent): VoiceSettings => ({ ...defaultVoice, ...(c.chatbot.voice ?? {}) });

// Stock photos live in public/images/stock (run `npm run offline-images` once to download them).
const img = (id: string, _w = 1400) => `/images/stock/${id}.jpg`;

// Saved data with a lower (or no) contentVersion gets the one-time upgrades in mergeContent.
export const CONTENT_VERSION = 3;

// Website timeline in the default FAQs. Saved copies of the old text ("1 to 2 weeks") are upgraded.
const WEB_TIME_NEW = "A business website usually takes 2 to 4 weeks, depending on pages and content.";
const WEB_TIME_OLD_FAQ = "A business website usually takes 1 to 2 weeks after we receive your content.";
const CHAT_TIME_NEW = `${WEB_TIME_NEW} Online stores also take 2 to 4 weeks, depending on products and integrations.`;
const CHAT_TIME_OLD = "A business website usually takes 1 to 2 weeks. Online stores take 2 to 4 weeks depending on products and integrations.";

const baseContent: SiteContent = {
  contentVersion: CONTENT_VERSION,
  theme: { preset: "lavender", accent: "#6E59D9", dark: "#120F1B" },
  typography: defaultType,
  planner: {
    times: [
      { id: "ai", min: 7, max: 21, monthly: false },
      { id: "saas", min: 30, max: 70, monthly: false },
      { id: "web", min: 7, max: 14, monthly: false },
      { id: "ecommerce", min: 0, max: 0, monthly: true },
      { id: "marketing", min: 0, max: 0, monthly: true },
      { id: "social", min: 0, max: 0, monthly: true },
      { id: "video", min: 2, max: 5, monthly: false },
      { id: "design", min: 3, max: 7, monthly: false },
      { id: "ondemand", min: 30, max: 60, monthly: false },
      { id: "promotion", min: 0, max: 0, monthly: true },
    ],
    sizes: [
      { id: "s", label: "Small", hint: "Up to 5 pages or 20 products", factor: 1 },
      { id: "m", label: "Medium", hint: "5–15 pages or up to 100 products", factor: 1.5 },
      { id: "l", label: "Large", hint: "15+ pages or 100+ products", factor: 2.2 },
    ],
    extras: [
      { id: "payments", label: "Online payments", days: 2 },
      { id: "booking", label: "Booking or appointments", days: 3 },
      { id: "admin", label: "Admin panel", days: 4 },
      { id: "blog", label: "Blog", days: 2 },
      { id: "multilang", label: "Hindi + English", days: 4 },
      { id: "seo", label: "SEO setup", days: 2 },
    ],
    note: "A rough estimate. We confirm the exact timeline and price after a short call.",
  },
  removedServices: [],
  brand: {
    name: "Spinex IT Solutions",
    logo: "/brand/logo.png",
    tagline: "Websites, stores and content that help brands grow.",
  },
  hero: {
    kicker: "IT company in Jaipur, serving all of India",
    title: "We build the websites, stores and content your business runs on.",
    subtitle:
      "Spinex IT Solutions builds fast business websites, Shopify and WooCommerce stores, and runs SEO, social media, ads and video for brands in Jaipur and across India.",
    primaryCta: "Start your project",
    secondaryCta: "See our work",
    ...heroDefaults,
  },
  sections: {
    services: { heading: "What we do, done properly.", intro: "One team for your website, store, ads, social and video, so everything looks and works like one brand." },
    why: { heading: "Built like software, not just designed.", intro: "Try it: switch screen sizes, run a speed test, run the code." },
    process: { heading: "From first call to launch.", intro: "Four clear stages. You always know what's next." },
    work: { heading: "Work we're proud of.", intro: "" },
    industries: { heading: "Who we work with.", intro: "From local shops to leaders and large companies. Here is what we build for each." },
    goals: { heading: "Not sure where to start?", intro: "" },
    testimonials: { heading: "What our clients say.", intro: "Real words from businesses we've worked with." },
    planner: { heading: "Plan your project in a minute.", intro: "Pick what you need and see the scope and a rough timeline. Send it to us and we'll reply with an exact quote." },
    products: { heading: "Software we built.", intro: "Ready-made tools from the Spinex team. Buy once, or ask for a free demo." },
    blog: { heading: "Ideas and guides.", intro: "Practical tips on websites, online stores and marketing for growing businesses." },
    faq: { heading: "Questions we get asked.", intro: "Short, honest answers. Don't see yours? Ask us directly.", helpTitle: "Still have a question?", helpText: "Talk to a real person, or get an instant answer from our assistant.", helpNote: "We usually reply within an hour, Mon–Sat" },
    contact: { eyebrow: "Start a project", heading: "Let's build what your business *needs next.*", intro: "Tell us what you need. The first call and the quote are free." },
    tools: ["Next.js", "React", "WordPress", "Shopify", "WooCommerce", "Figma", "Meta Ads", "Google Ads", "Premiere Pro", "After Effects", "Razorpay", "Google Analytics"],
  },
  processExtras: defaultProcessExtras,
  process: [
    { id: "discover", title: "Discover", time: "1–2 days", text: "A short call to understand your business, customers and goals.", gets: ["Clear scope", "Timeline", "Written quote"] },
    { id: "design", title: "Design", time: "3–5 days", text: "We design the key screens and share them. Changes happen here, before any code.", gets: ["Key screen designs", "Mobile layouts", "Your feedback built in"] },
    { id: "build", title: "Build", time: "1–3 weeks", text: "We develop every page, connect payments and forms, and test on every device.", gets: ["All pages developed", "Payments and forms", "Tested on all devices"] },
    { id: "launch", title: "Launch", time: "Ongoing", text: "We go live, set up analytics and keep improving with support, SEO and campaigns.", gets: ["Site live on your domain", "Analytics set up", "Ongoing support"] },
  ],
  goals: [
    { id: "customers", short: "More customers", label: "get more customers from Google", steps: ["A fast website that shows up on Google", "Your Google Business Profile set up properly", "Ads that bring calls and WhatsApp enquiries"], services: ["web", "marketing"] },
    { id: "sell", short: "Sell online", label: "sell my products online", steps: ["Your products listed on Amazon, Flipkart and Meesho", "Orders, returns and ads managed for you", "Your own online store if you want one"], services: ["ecommerce", "web", "marketing"] },
    { id: "brand", short: "Look professional", label: "look more professional", steps: ["A logo and brand look you're proud of", "A clean website that builds trust", "Matching social media designs"], services: ["design", "web"] },
    { id: "instagram", short: "Grow on Instagram", label: "grow on Instagram", steps: ["A posting plan that fits your business", "Reels that people watch till the end", "Designs that look like one brand"], services: ["social", "video", "design"] },
    { id: "launch", short: "Launch a business", label: "launch a new business", steps: ["Logo, colours and brand look", "Website live from day one", "Social pages ready to post"], services: ["design", "web", "social"] },
    { id: "app", short: "Build an app", label: "build a booking or delivery app", steps: ["Customer app for easy booking and payment", "Partner app for jobs and earnings", "Admin panel to manage everything"], services: ["ondemand", "design"] },
    { id: "known", short: "Get known", label: "make my brand known", steps: ["Influencer and creator collaborations", "Launch campaigns on Instagram and YouTube", "WhatsApp offers to your customers"], services: ["promotion", "social", "video"] },
  ],
  pages: {
    about: { title: "A Jaipur studio that builds for results.", intro: "Design, development, marketing and video under one roof, so your brand looks and works the same everywhere." },
    services: { title: "Everything your brand needs online.", intro: "Pick one service or let us handle the whole thing. Either way you get one team and one point of contact." },
    products: { title: "Software we built and run.", intro: "Ready-made tools and SaaS products from the Spinex team. Ask for a free demo of any of them." },
    work: { title: "Projects we're proud of.", intro: "Websites, online stores, campaigns and films for businesses across India." },
    contact: { title: "Tell us what you're building.", intro: "Share a few details and we'll get back within a day with next steps and a quote." },
    internship: { title: "Start your career with real projects.", intro: "Internships in web development, design, video, social media and marketing. Learn by doing, alongside our team." },
    blog: { title: "Ideas and guides for growing online.", intro: "Practical articles on websites, online stores, SEO and social media, written by the Spinex team." },
    careers: { title: "Build great work with us.", intro: "We're a small Jaipur team that builds websites, stores and content for growing brands. See the open roles below." },
  },
  homeLayout: Object.keys(HOME_BLOCKS).map((id) => ({ id, visible: true })),
  seo: {
    googleVerification: "",
    bingVerification: "",
    indexNow: true,
    metaTitle: "Spinex IT Solutions | IT Company in Jaipur, Serving All India",
    metaDescription:
      "Jaipur-based IT company serving businesses across India: AI automation, SaaS software, websites, online stores, apps, SEO, ads, social media, video and design. Get a free quote.",
    keywords: [
      "IT company in Jaipur",
      "website development company in Jaipur",
      "website development company in India",
      "web design company Jaipur",
      "ecommerce website development",
      "Shopify developer India",
      "on-demand app development company",
      "digital marketing agency Jaipur",
      "digital marketing agency India",
      "SEO services Jaipur",
      "social media marketing agency",
      "brand promotion agency",
      "video editing services",
    ],
    heading: "An IT company in Jaipur, working with businesses across India",
    text: "Spinex IT Solutions is an IT and digital marketing company based in Jaipur, Rajasthan. We work with businesses all over India, from local shops and clinics to growing D2C brands and startups, and handle everything they need to grow online under one roof.\n\nWe design and build business websites, Shopify and WooCommerce stores, and on-demand apps for booking, delivery and services, complete with customer app, partner app and admin panel. Everything we build is fast, works well on mobile and is ready for Google from day one.\n\nOnce you are live, our team takes care of growth: SEO, Google Business Profile, Google and Meta ads, social media management, reels and video editing, graphic design, brand promotion with influencers and launch campaigns, and complete e-commerce management for sellers on Amazon, Flipkart and Meesho.\n\nClients outside Jaipur work with us online through video calls, WhatsApp updates and shared progress links, and get the same team and the same quality. Every project starts with a free call and a clear written quote.",
    areas: ["Jaipur", "Delhi NCR", "Mumbai", "Bengaluru", "Pune", "Hyderabad", "Ahmedabad", "Chennai", "Kolkata", "Indore", "Lucknow", "Chandigarh", "Surat", "Udaipur", "Jodhpur", "Kota"],
  },
  about: {
    title: "Logic and creativity, in equal measure.",
    body: "We don't stop at a good-looking homepage. Every site we ship is built for speed, search and conversion, from the first line of code to the last pixel. You get one team for design, development, marketing and content, so nothing gets lost between agencies.",
    philosophy:
      "We remove what isn't needed and focus on what moves the numbers: load time, clarity and a path that turns visitors into enquiries.",
    image: img("photo-1522071820081-009f0129c71c"),
  },
  stats: [
    { id: "s1", value: "8", label: "Services under one roof" },
    { id: "s2", value: "24 hrs", label: "Usual reply time" },
    { id: "s3", value: "All India", label: "Clients served online" },
    { id: "s4", value: "Free", label: "First call and quote" },
  ],
  services: [
    {
      id: "ai",
      title: "AI automation",
      badge: "New",
      short: "AI chatbots and workflows that reply, sort leads and save hours.",
      description:
        "AI chatbots for WhatsApp and your website, and automations that connect your forms, CRM, sheets and messages, so routine work happens on its own.",
      tags: ["AI chatbots", "WhatsApp automation", "Workflow automation"],
      image: "/images/services/ai-automation.jpg",
      slug: "ai-automation",
      seoTitle: "AI Automation and Chatbot Company in Jaipur | Spinex IT Solutions",
      seoDescription: "AI automation in Jaipur: WhatsApp and website chatbots, lead follow-ups and workflows that connect your CRM, forms and sheets. Get a free consultation.",
      features: ["AI chatbot for WhatsApp and website", "Instant replies to enquiries, day and night", "Leads saved to your CRM or Google Sheet", "Automatic follow-ups and reminders", "Reports and alerts sent to your phone", "Connected to the tools you already use"],
      body: "Most businesses lose time on the same tasks every day: answering the same questions, copying leads into a sheet, sending reminders. AI automation does this work for you, so your team can focus on customers.\n\n## What we automate\n\n- AI chatbots on WhatsApp and your website that answer questions and collect details\n- Lead capture from ads, forms and calls straight into your CRM or Google Sheet\n- Follow-up messages, payment reminders and appointment confirmations\n- Daily and weekly reports sent to your phone\n- Order, invoice and stock updates between your tools\n\n## How we work\n\nWe start by looking at where your team spends the most time. Then we build small automations that save real hours, test them with you, and add more as you see results. Your data stays in your own accounts.",
      faqs: "Do I need technical knowledge to use it?\nNo. We set everything up and show you how it works. Most automations run on their own.\n\nCan the chatbot reply in Hindi?\nYes. It can reply in English, Hindi or Hinglish, based on how the customer writes.\n\nWill it work with my current tools?\nUsually yes. We connect WhatsApp, Google Sheets, CRMs, forms, email and most popular tools.",
    },
    {
      id: "saas",
      title: "SaaS software development",
      badge: "Popular",
      short: "Subscription software, dashboards and portals, built to scale.",
      description:
        "Custom software and SaaS products: CRMs, dashboards, client portals and subscription platforms with logins, payments and an admin panel.",
      tags: ["SaaS products", "CRM and dashboards", "Client portals"],
      image: "/images/services/saas-software-development.jpg",
      slug: "saas-software-development",
      seoTitle: "SaaS and Custom Software Development in Jaipur | Spinex IT Solutions",
      seoDescription: "SaaS and custom software development in Jaipur: CRMs, dashboards, client portals and subscription products with secure logins, payments and admin panel.",
      features: ["Custom CRM, ERP and dashboards", "Subscription plans and online payments", "Secure logins, roles and two-step login", "Admin panel and reports", "Web app that works on phone and computer", "Hosting, backups and support"],
      body: "Spreadsheets and WhatsApp groups work until the business grows. Then you need software built around how you actually work. We build custom software and SaaS products that are fast, secure and easy for your team to use.\n\n## What we build\n\n- CRMs and lead management systems\n- Dashboards and reports for your business data\n- Client and partner portals\n- SaaS products with subscription plans and payments\n- Internal tools for staff, stock, billing and approvals\n\n## Built like a product\n\nWe plan the first version with you, build it in short steps you can test, and launch it on fast, secure hosting. Logins, roles, backups and an admin panel are included. We have built and run our own SaaS, AgencyVault, so we know what a real product needs.",
      faqs: "How long does custom software take?\nA first version usually takes 4 to 10 weeks, depending on features.\n\nWho owns the software and data?\nYou do. The code and data are yours.\n\nCan you turn my idea into a SaaS product?\nYes. We help with planning, pricing plans, payments and launch, not just the code.",
    },
    {
      id: "web",
      title: "Web development",
      short: "Custom-coded and WordPress sites that load fast and rank.",
      description:
        "Custom-coded websites and WordPress builds that are fast, secure and SEO-ready. We set up hosting, analytics and forms so your site starts working the day it goes live.",
      tags: ["Custom code", "WordPress", "React / Next.js"],
      image: "/images/services/website-development.jpg",
      slug: "website-development",
      seoTitle: "Website Development Company in Jaipur | Spinex IT Solutions",
      seoDescription: "Custom websites and WordPress sites in Jaipur that load fast, rank on Google and bring enquiries. Free quote from Spinex IT Solutions.",
      features: ["Custom design for your brand", "Mobile-first and fast loading", "SEO-ready pages and Google Analytics", "Contact forms, WhatsApp and call buttons", "Easy to update admin panel", "Hosting, domain and SSL setup"],
      body: "Your website is often the first thing a customer checks before they call you. We build websites for Jaipur businesses that look professional, load in seconds on mobile data and are set up to show on Google.\n\n## What we build\n\n- Business and company websites\n- Landing pages for ads and campaigns\n- WordPress websites you can update yourself\n- Custom Next.js and React websites for startups\n\n## How it works\n\nWe start with a short call to understand your business and customers. You see the design before any code is written, so changes are quick. Once you approve it, we build, test on every screen size and launch on your domain.\n\n## Why businesses choose Spinex\n\nEvery site we deliver is fast, secure and ready for search from day one. You get one team for design, development and marketing, and you own your domain, code and content.",
      faqs: "How much does a website cost in Jaipur?\nIt depends on the number of pages and features. Share what you need and we send a clear written quote within a day.\n\nHow long does it take to build a website?\nA business website usually takes 2 to 4 weeks, depending on pages and content.\n\nWill I be able to update the website myself?\nYes. We give you an easy admin panel and show you how to change text and images.",
    },
    {
      id: "ecommerce",
      title: "E-commerce management",
      short: "We run your Amazon, Flipkart, Meesho and Shopify stores day to day.",
      description:
        "Complete e-commerce account management: listings, catalogue, pricing, orders, returns, ads and growth on Amazon, Flipkart, Meesho and your own Shopify store, handled by one team.",
      tags: ["Amazon & Flipkart", "Meesho", "Listings & ads"],
      image: "/images/services/ecommerce-management.jpg",
      slug: "ecommerce-management",
      seoTitle: "E-commerce Management Services | Amazon, Flipkart, Meesho",
      seoDescription: "E-commerce account management for Amazon, Flipkart, Meesho and Shopify sellers: listings, catalogue, orders, returns, ads and reports. Spinex IT Solutions, Jaipur, serving all India.",
      features: ["Seller account setup and verification", "Product listing and catalogue with SEO titles", "Pricing, stock and order management", "Returns, claims and account health", "Sponsored ads on every marketplace", "Weekly sales and profit reports"],
      body: "Selling online takes daily work: new listings, price changes, stock, orders, returns, claims and ads. We take that work off your hands so you can focus on your products, and you get one team for every marketplace.\n\n## What we manage\n\n- Seller accounts on Amazon, Flipkart, Meesho and your Shopify store\n- Product listings with search-friendly titles, photos and A+ content\n- Pricing, stock and order processing\n- Returns, claims and account health\n- Sponsored ads and sale events\n\n## Reports you can trust\n\nEvery week you get a simple report: orders, revenue, ad spend, returns and what we plan next. You always know where your money goes and what is working.\n\n## New to selling online?\n\nWe set up your seller accounts, get your brand registered, list your first products and set up your own Shopify store if you want one.",
      faqs: "Which marketplaces do you manage?\nAmazon, Flipkart, Meesho and Shopify stores. We can also help with other marketplaces on request.\n\nDo I need to give you my seller account login?\nWe work through the marketplace's official user access wherever possible, so you keep full control of your account.\n\nHow is e-commerce management priced?\nUsually a monthly fee based on the number of products and marketplaces, with ad spend paid separately. We share a clear quote after a short call.",
    },
    {
      id: "marketing",
      title: "Digital marketing",
      short: "Ads and campaigns measured by leads, not likes.",
      description:
        "Meta and Google ad campaigns planned around enquiries and sales. We set up tracking, test creatives and report what each rupee brought back.",
      tags: ["Meta ads", "Google ads", "Lead generation"],
      image: "/images/services/digital-marketing.jpg",
      slug: "digital-marketing",
      seoTitle: "Digital Marketing Agency in Jaipur | Meta & Google Ads | Spinex",
      seoDescription: "Meta and Google ads, SEO and lead generation for businesses in Jaipur. Campaigns measured by enquiries and sales, not just likes.",
      features: ["Meta (Facebook and Instagram) ads", "Google Search and Maps ads", "SEO and Google Business Profile", "Landing pages for campaigns", "Conversion tracking setup", "Monthly reports in plain language"],
      body: "Marketing should bring calls, WhatsApp messages and sales, not just likes. We plan campaigns around the enquiries your business needs and track what each rupee brings back.\n\n## Our marketing services\n\n- Meta ads for Facebook and Instagram\n- Google ads for search and Google Maps\n- Local SEO and Google Business Profile\n- Lead generation campaigns with landing pages\n\n## How we work\n\nWe set up tracking first, so every lead is counted. Then we test creatives and audiences, keep what works and stop what doesn't. You get a simple monthly report that shows leads, cost per lead and what we'll do next.",
      faqs: "How much should I spend on ads?\nMany local businesses start with a small daily budget and increase it once results are clear. We suggest a budget after understanding your goals.\n\nHow soon will I see results from ads?\nAds can bring enquiries within the first week. SEO takes a few months to build.\n\nDo you work on a monthly plan?\nYes. Marketing is usually managed month to month.",
    },
    {
      id: "social",
      title: "Social media management",
      short: "Instagram, LinkedIn and Facebook, handled end to end.",
      description:
        "Content calendars, posting, community replies and growth for Instagram, LinkedIn and Facebook. Your brand stays active and consistent without taking your time.",
      tags: ["Strategy", "Content", "Community"],
      image: "/images/services/social-media-marketing.jpg",
      slug: "social-media-marketing",
      seoTitle: "Social Media Marketing in Jaipur | Instagram Management | Spinex",
      seoDescription: "Instagram, Facebook and LinkedIn management in Jaipur: content calendars, posts, reels and replies, handled end to end by Spinex IT Solutions.",
      features: ["Monthly content calendar", "Post and reel design", "Captions and hashtags", "Posting and scheduling", "Replies to comments and messages", "Growth and insights report"],
      body: "Staying active on social media takes time every single day. We plan, create and post your content so your brand stays visible and consistent while you run your business.\n\n## What we handle\n\n- Content plan built around your offers and festivals\n- Designed posts, carousels and stories\n- Reels with editing and trending audio\n- Posting, comment replies and community care\n\n## Made for your audience\n\nWe study what your customers engage with and adjust every month. You approve the plan in advance, so nothing goes out without your okay.",
      faqs: "Which platforms do you manage?\nInstagram, Facebook and LinkedIn. We suggest the right mix for your business.\n\nHow many posts per month?\nPlans range from a few posts a week to daily content, depending on your goals.\n\nDo I need to give photos?\nYour own product and team photos work best, and we can also plan shoots and use designed graphics.",
    },
    {
      id: "video",
      title: "Video editing",
      short: "Reels, YouTube and ad edits that hold attention.",
      description:
        "Cinematic edits for Reels, Shorts, YouTube and ads, with motion graphics, colour grading and sound design that keep viewers watching to the end.",
      tags: ["Reels / Shorts", "Motion graphics", "Colour grading"],
      image: "/images/services/video-editing.jpg",
      slug: "video-editing",
      seoTitle: "Video Editing Services in Jaipur | Reels, YouTube & Ads | Spinex",
      seoDescription: "Professional video editing in Jaipur for Instagram reels, YouTube and ads, with motion graphics, colour grading and sound design.",
      features: ["Reels and Shorts editing", "YouTube video editing", "Ad films and promos", "Motion graphics and titles", "Colour grading", "Sound design and subtitles"],
      body: "Good editing keeps people watching till the end. We edit reels, YouTube videos and ads that hold attention and get your message across in the first few seconds.\n\n## What we edit\n\n- Instagram reels and YouTube Shorts\n- Long-form YouTube videos and podcasts\n- Product videos and ad films\n- Event highlights and brand stories\n\n## The Spinex touch\n\nClean cuts, captions people can read on mute, motion graphics that match your brand and colour grading that makes your footage look premium. Send us raw footage and we handle the rest.",
      faqs: "How fast is the turnaround?\nShort reels usually take 2 to 3 days. Longer videos depend on length and effects.\n\nDo you add subtitles?\nYes, in English or Hindi.\n\nCan you edit regularly every month?\nYes. We offer monthly editing plans for creators and brands.",
    },
    {
      id: "design",
      title: "Graphic design",
      short: "Logos, creatives and brand graphics with a point of view.",
      description:
        "Logos, social creatives, brochures and brand graphics that make you recognisable. Every design is made for where it will actually be seen.",
      tags: ["Logo design", "Social creatives", "Brand graphics"],
      image: "/images/services/graphic-design.jpg",
      slug: "graphic-design",
      seoTitle: "Graphic Design and Logo Design in Jaipur | Spinex IT Solutions",
      seoDescription: "Logo design, brand identity, social media creatives and brochures in Jaipur that make your business look professional everywhere.",
      features: ["Logo and brand identity", "Social media creatives", "Brochures and flyers", "Packaging and labels", "Business cards and stationery", "Brand guidelines"],
      body: "A strong visual identity makes your business easy to recognise and trust. We design logos, brand graphics and marketing material that look right everywhere they appear.\n\n## What we design\n\n- Logos and complete brand identity\n- Social media posts and ad creatives\n- Brochures, flyers and menus\n- Packaging, labels and business cards\n\n## Designed with purpose\n\nEvery design starts with your audience and where it will be seen. You get a few concepts to choose from, then we refine your favourite and deliver all files ready for print and web.",
      faqs: "How many logo options do I get?\nWe share a few concepts, then refine the one you like best.\n\nWill I get the source files?\nYes. You receive print-ready and web-ready files, including editable formats.\n\nCan you match my existing brand?\nYes. Share your current logo and colours and we design within your brand.",
    },
    {
      id: "ondemand",
      title: "App development",
      short: "Android and iOS apps, from booking and delivery apps to custom business apps.",
      description:
        "Custom on-demand platforms like food delivery, home services, taxi or appointment booking. Customer app, partner app and admin panel, built to work together.",
      tags: ["Booking apps", "Delivery apps", "Admin panel"],
      image: "/images/services/on-demand-app-development.jpg",
      slug: "on-demand-app-development",
      seoTitle: "On-Demand App Development Company in Jaipur | Spinex IT Solutions",
      seoDescription: "On-demand app development in Jaipur: food delivery, home service, taxi and booking apps with customer app, partner app and admin panel. Get a free quote.",
      features: ["Customer app (Android and iOS)", "Partner or delivery app", "Admin panel and reports", "Online payments and wallet", "Live tracking and notifications", "Ratings, coupons and referrals"],
      body: "On-demand businesses run on speed and trust. Customers want to book in a few taps, partners need clear jobs, and you need one place to see everything. We build all three as one connected platform.\n\n## What we build\n\n- Food and grocery delivery apps\n- Home service booking, like salons, cleaning and repairs\n- Taxi, bike and logistics apps\n- Doctor, tutor and appointment booking\n- Rental and subscription platforms\n\n## One platform, three parts\n\n**Customer app** for browsing, booking, paying and tracking. **Partner app** for accepting jobs, navigation and earnings. **Admin panel** for orders, payouts, pricing, coupons and reports.\n\n## Built to grow\n\nWe start with the features you need to launch, then add more as your orders grow. Payments, maps, SMS and WhatsApp notifications are set up from day one.",
      faqs: "How long does an on-demand app take?\nA first version usually takes 1 to 2 months, depending on features and the number of apps.\n\nWill I get Android and iOS apps?\nYes. We build for both, plus a web admin panel to manage everything.\n\nCan you add features after launch?\nYes. Most clients launch with the essentials and add features like wallets, subscriptions or referrals later.",
    },
    {
      id: "promotion",
      title: "Brand promotion",
      short: "Campaigns that get your name seen and remembered.",
      description:
        "Influencer campaigns, launch promotions, WhatsApp and YouTube marketing that put your brand in front of the right people and keep it there.",
      tags: ["Influencer marketing", "Launch campaigns", "WhatsApp marketing"],
      image: "/images/services/brand-promotion.jpg",
      slug: "brand-promotion",
      seoTitle: "Brand Promotion Agency in Jaipur | Spinex IT Solutions",
      seoDescription: "Brand promotion in Jaipur: influencer marketing, product launch campaigns, YouTube and WhatsApp promotion that build awareness and bring customers.",
      features: ["Influencer marketing", "Product and store launch campaigns", "YouTube and Instagram promotion", "WhatsApp and SMS campaigns", "Local and event promotion", "Campaign reports"],
      body: "People buy from brands they know. Brand promotion makes sure the right people see your name often enough to remember it, and trust it when they are ready to buy.\n\n## How we promote your brand\n\n- Influencer collaborations with creators your customers follow\n- Launch campaigns for new products, stores and offers\n- YouTube and Instagram promotion with reels and short videos\n- WhatsApp and SMS campaigns to your customer list\n- Local promotion for events, openings and festive offers\n\n## Planned around your goal\n\nWe start with what you want: awareness, footfall, followers or sales. Then we pick the channels, creators and content that fit your budget, and share clear reports on reach and results.",
      faqs: "Do you work with influencers in Jaipur?\nYes. We work with local and national creators and pick ones whose audience matches your customers.\n\nWhat budget do I need for brand promotion?\nCampaigns can start small and scale up. We suggest a plan after understanding your goal.\n\nHow do I know the campaign worked?\nYou get a report with reach, views, clicks and enquiries for every campaign.",
    },
  ],
  projects: [], // Real projects are added in Admin → Projects.
  productSections: { ...PRODUCT_SECTIONS },
  products: [], // Our own software, added in Admin → Products.
  industries: [
    { id: "government", title: "Politicians and government", description: "Election campaigns, political branding and social media for leaders.", image: "", points: [], icon: "government" },
    { id: "health", title: "Hospitals and clinics", description: "Appointment booking, online reputation and healthcare marketing.", image: "", points: [], icon: "hospital" },
    { id: "realestate", title: "Real estate", description: "Property websites, lead generation, virtual tours and CRM.", image: "", points: [], icon: "building" },
    { id: "education", title: "Schools and coaching", description: "Admissions campaigns, institute branding and course websites.", image: "", points: [], icon: "education" },
    { id: "ecom", title: "E-commerce and retail", description: "Online stores, plus Amazon, Flipkart and Meesho account management.", image: "", points: [], icon: "cart" },
    { id: "hotels", title: "Hotels and hospitality", description: "Direct booking websites, review management and travel marketing.", image: "", points: [], icon: "hotel" },
    { id: "food", title: "Restaurants and cafes", description: "QR menus, Google reviews and social media for food brands.", image: "", points: [], icon: "food" },
    { id: "corporate", title: "Corporate and enterprise", description: "Company websites, B2B marketing and corporate communication.", image: "", points: [], icon: "corporate" },
    { id: "salons", title: "Salons and spas", description: "Booking pages, Instagram content and local offers.", image: "", points: [], icon: "salon" },
    { id: "manufacturers", title: "Manufacturers and exporters", description: "B2B catalogues, IndiaMART listings and export websites.", image: "", points: [], icon: "factory" },
    { id: "startups", title: "Startups", description: "MVP websites, pitch-ready branding and launch campaigns.", image: "", points: [], icon: "startup" },
    { id: "creators", title: "Creators and coaches", description: "Personal brand websites, reels and YouTube editing.", image: "", points: [], icon: "creator" },
  ],
  testimonials: [],
  trusted: {
    show: false, // off until there are enough clients; turn on in Admin → Trusted by
    title: "Trusted by businesses across India",
    items: [],
    ratingShow: false,
    rating: "",
    reviewCount: "",
    ratingSource: "Google",
    reviewUrl: "",
  },
  leadReplies: {
    autoReply: true,
    replySubject: "Thanks {name}, we got your enquiry",
    replyTitle: "Thanks for reaching out, {name}!",
    replyBody: "We've received your enquiry about {service}. Someone from our team will call you on {phone} within 24 hours.\n\nIf it's urgent, just reply to this email or message us on WhatsApp.\n\nTeam {company}",
    replyWhatsappButton: true,
    whatsappAlert: true,
    waTemplates: defaultWaTemplates,
  },
  banners: {
    about: "/images/banners/about.jpg",
    services: "/images/banners/services.jpg",
    products: "/images/banners/products.jpg",
    work: "/images/banners/work.jpg",
    contact: "/images/banners/contact.jpg",
    internship: "/images/banners/internship.jpg",
    blog: "/images/banners/blog.jpg",
    careers: img("photo-1519389950473-47ba0277781c", 1600),
    blogCover: "", // shown on blog posts that have no cover image
  },
  certificate: {
    title: "Certificate of Internship",
    body: "has successfully completed an internship as {role} at {company} from {start} to {end}, and showed dedication, discipline and a strong willingness to learn.",
    verifyUrl: "spinexitsolutions.com/verify",
    signers: [
      { id: "sg1", name: "Palak Pareek", title: "Founder", image: "" },
      { id: "sg2", name: "Supriya Banetiya", title: "E-commerce and Operations", image: "" },
      { id: "sg3", name: "Shiva Pareek", title: "Video and Creative", image: "" },
    ],
  },
  careers: {
    open: true,
    intro: "Join a small team that ships real work for real clients every week. Tell us about yourself even if no role below fits; we keep good profiles on file.",
    perks: ["Real client projects from day one", "Learn across design, code and marketing", "Small team, quick decisions", "Office in Jaipur"],
    jobs: [
      { id: "j-web", title: "Web Developer", type: "Full-time", location: "Jaipur (on-site)", experience: "1–3 years", salary: "", description: "Build and maintain client websites and online stores using WordPress, Shopify and React/Next.js.", requirements: ["HTML, CSS, JavaScript", "WordPress or Shopify", "React or Next.js is a plus"] },
      { id: "j-social", title: "Social Media Executive", type: "Full-time", location: "Jaipur (on-site)", experience: "0–2 years", salary: "", description: "Plan content calendars, write captions and manage client Instagram and Facebook pages.", requirements: ["Strong Instagram knowledge", "Good writing in English and Hindi", "Basic Canva skills"] },
    ],
  },
  integrations: {
    whatsappButton: true,
    mobileBar: defaultMobileBar,
    footer: defaultFooter,
    whatsappText: "Hi Spinex, I found you on your website and want to know more.",
    gaId: "",
    clarityId: "",
    metaPixelId: "",
    gtmId: "",
    cookieBanner: false, // off by default; turn on in Admin → WhatsApp and analytics
    cookieText: "We use cookies to understand how visitors use our website and to improve our ads. You can accept or reject them.",
  },
  internship: {
    open: true,
    intro: "Learn by working on real client projects with our team. Pick a role, apply in two minutes, and we'll get back to you.",
    modes: ["In office (Jaipur)", "Remote", "Either is fine"],
    durations: ["1 month", "2 months", "3 months", "6 months"],
    perks: ["Work on real client projects", "Learn directly from the team", "Build a portfolio you can show", "Flexible for students"],
    roles: [
      { id: "r-web", title: "Web development", description: "Build and update websites with HTML, CSS, JavaScript, React or WordPress.", skills: ["HTML and CSS", "JavaScript basics", "WordPress or React"] },
      { id: "r-design", title: "Graphic design", description: "Design social posts, logos and brand graphics for real clients.", skills: ["Canva or Photoshop", "Illustrator or Figma", "Eye for layout"] },
      { id: "r-video", title: "Video editing", description: "Edit reels, shorts and ad videos with clean cuts and motion graphics.", skills: ["Premiere Pro or CapCut", "After Effects basics", "Sense of pacing"] },
      { id: "r-social", title: "Social media", description: "Plan posts, write captions and help grow client Instagram pages.", skills: ["Instagram know-how", "Writing captions", "Content ideas"] },
      { id: "r-marketing", title: "Digital marketing", description: "Help run Meta and Google ad campaigns and track what works.", skills: ["Meta Ads basics", "Google Ads basics", "Comfort with numbers"] },
    ],
  },
  intro: defaultIntro,
  cursor: defaultCursor,
  founders: foundersDefaults,
  showreel: {
    eyebrow: "Our story in 30 seconds",
    title: "One team. *Everything online.*",
    intro: "Websites, stores, marketing and video, built by one team in Jaipur.",
    video: "/showreel.mp4",
    poster: "/showreel-poster.jpg",
    videoMobile: "/showreel-mobile.mp4",
    posterMobile: "/showreel-mobile-poster.jpg",
  },
  contactPage: {
    eyebrow: "Start a project",
    heading: "Let's build what your business *needs next.*",
    intro: "Tell us what you need. The first call and the quote are free.",
    steps: [
      { id: "cs1", title: "We call you within a day", note: "Free" },
      { id: "cs2", title: "Plan and written quote", note: "1 to 2 days" },
      { id: "cs3", title: "Work starts", note: "Designs first" },
    ],
    hours: "Monday to Saturday, 10am to 7pm.",
    hoursNote: "WhatsApp answered after hours too.",
    emailNote: "We reply within a day.",
    showMap: true,
    faqTitle: "Before you reach out.",
    faqs: [
      { id: "cf1", q: "How much does a website cost?", a: "Most business websites start from ₹15,000. You get an exact written quote after the first call." },
      { id: "cf2", q: "How long does it take?", a: "A business website takes 1 to 3 weeks. Online stores and apps take a little longer." },
      { id: "cf3", q: "Do you work outside Jaipur?", a: "Yes. We work with clients across India over calls, WhatsApp and Google Meet." },
      { id: "cf4", q: "Do I pay everything upfront?", a: "No. You pay part to start and the rest when the work is ready to go live." },
    ],
  },
  contact: {
    email: "spinexitsolutions@gmail.com",
    phone: "9950394696",
    whatsapp: "919950394696",
    location: "Jaipur, Rajasthan, India",
    instagram: "https://www.instagram.com/spinex_it_solutions/",
    linkedin: "https://in.linkedin.com/company/spinex-it-solutions",
    youtube: "https://www.youtube.com/@SpinexItSolutions1",
  },
  profile: {
    public: true,
    title: "Company Profile",
    year: "2026",
    tagline: "Websites, online stores, apps and marketing for businesses across India.",
    cover: img("photo-1497366216548-37526070297c"),
    aboutHeading: "Who we are",
    about: "",
    mission: "To help businesses across India grow online with websites, stores and marketing that bring real enquiries and sales.",
    vision: "To be the digital partner small and growing businesses trust for everything online, under one roof.",
    highlights: [
      "One team for website, store, apps and marketing",
      "Clear written quote in rupees, with no hidden charges",
      "Fast, mobile-friendly work that is ready for Google",
      "Updates on WhatsApp at every step",
      "Support and improvements after launch",
    ],
    ctaHeading: "Let's build something that grows your business.",
    ctaText: "Tell us what you need. We'll reply within a day with ideas, a timeline and a clear quote.",
    address: "",
    website: "spinexitsolutions.com",
    show: { stats: true, services: true, industries: true, process: true, work: true, testimonials: true },
  },
  cities: [
    {
      id: "jaipur",
      show: true,
      city: "Jaipur",
      state: "Rajasthan",
      slug: "jaipur",
      heading: "Website development company in Jaipur",
      intro: "We design and build fast, mobile-friendly websites, online stores and apps for Jaipur businesses, from showrooms and clinics to jewellers, exporters and startups. Our team is based in Jaipur, so you can meet us in person.",
      metaTitle: "Website Development Company in Jaipur | Spinex IT Solutions",
      metaDescription: "Website design and development in Jaipur: business websites, online stores, apps and local SEO by a Jaipur team you can meet. Free call and written quote.",
      stats: [
        { id: "s1", value: "Jaipur", label: "Local team you can meet" },
        { id: "s2", value: "Free", label: "First call and written quote" },
        { id: "s3", value: "Hindi & English", label: "Talk in your language" },
        { id: "s4", value: "All India", label: "Clients outside Jaipur work with us online" },
      ],
      services: [
        { id: "c1", title: "Business websites", text: "For clinics, CA firms, coaching institutes, showrooms and service businesses. Every enquiry reaches your WhatsApp and email." },
        { id: "c2", title: "Online stores", text: "Shopify and WooCommerce stores for Jaipur's jewellery, gems, handicraft, block-print and textile sellers, with UPI, cards and COD." },
        { id: "c3", title: "Booking and delivery apps", text: "Customer app, partner app and admin panel for salons, home services, restaurants and delivery businesses." },
        { id: "c4", title: "Local SEO and Google Maps", text: "Show up when people in Jaipur search “near me”, and get more calls from your Google Business Profile." },
        { id: "c5", title: "Google and Meta ads", text: "Ads aimed at the Jaipur areas and pin codes you serve, with every lead tracked in one place." },
        { id: "c6", title: "Social media and reels", text: "Posts, reels and graphic design for Jaipur brands, cafes, showrooms and events." },
      ],
      why: [
        "Meet us in person in Jaipur, or on a video call",
        "We understand how customers in Jaipur search and buy",
        "Fixed price in rupees and a GST invoice, with no hidden charges",
        "One team for your website, Google and social media",
      ],
      areas: ["Malviya Nagar", "Vaishali Nagar", "C-Scheme", "Mansarovar", "Jagatpura", "Raja Park", "Tonk Road", "Durgapura", "Sitapura", "Vidhyadhar Nagar", "Johari Bazar", "MI Road", "Bani Park", "Sodala", "Ajmer Road", "Jhotwara"],
      faqs: [
        { id: "q1", q: "How much does a website cost in Jaipur?", a: "It depends on the number of pages and features, and whether you need an online store. After a free call we send a clear written quote in rupees, with GST shown separately and no hidden charges." },
        { id: "q2", q: "Can I meet your team in Jaipur?", a: "Yes. Our team is based in Jaipur. You can meet us at our office or on a video call, whichever suits you." },
        { id: "q3", q: "How long does a website take?", a: "A business website usually takes 1 to 2 weeks and an online store 2 to 4 weeks, depending on content and features. You get a timeline with the quote." },
        { id: "q4", q: "Will my business show on Google in Jaipur?", a: "Every website we build is ready for Google: fast pages, proper titles and a link to your Google Business Profile. For higher rankings in Jaipur searches, we also offer monthly local SEO." },
        { id: "q5", q: "Do you work with businesses outside Jaipur?", a: "Yes. Businesses across India work with us over video calls and WhatsApp, with the same team and the same quality." },
      ],
      nearby: ["Ajmer", "Sikar", "Alwar", "Tonk", "Kota", "Udaipur", "Jodhpur"],
    },
  ],
  chatbot: {
    voice: defaultVoice,
    name: "Spinex Assistant",
    greeting:
      "Hi! I can tell you about our services, timelines and how to get started. What are you looking to build?",
    faqs: [
      {
        id: "f1",
        q: "How much does a website cost?",
        a: "It depends on pages, features and whether you need a store. Share what you need and we'll send a clear quote within a day, with no hidden charges.",
        keywords: ["price", "cost", "rate", "charges", "budget", "kitna", "paisa", "quote", "pricing"],
      },
      {
        id: "f2",
        q: "How long does it take?",
        a: CHAT_TIME_NEW,
        keywords: ["time", "long", "days", "weeks", "kitne din", "timeline", "deadline", "when"],
      },
      {
        id: "f-app",
        q: "Do you build booking or delivery apps?",
        a: "Yes. We build on-demand apps like food delivery, home services, taxi and appointment booking, with a customer app, partner app and admin panel. A first version usually takes 1 to 2 months.",
        keywords: ["app", "booking", "delivery", "on demand", "on-demand", "uber", "zomato", "swiggy", "taxi", "android", "ios"],
      },
      {
        id: "f-promo",
        q: "Do you do brand promotion?",
        a: "Yes. We run influencer campaigns, launch promotions, YouTube and Instagram promotion and WhatsApp campaigns, planned around your goal and budget.",
        keywords: ["promotion", "promote", "influencer", "brand", "awareness", "launch", "whatsapp marketing", "youtube"],
      },
      {
        id: "f3",
        q: "Do you provide support after launch?",
        a: "Yes. We offer support and maintenance plans for updates, backups and security, and you can reach us on WhatsApp.",
        keywords: ["support", "maintenance", "after", "help", "update", "backup"],
      },
      {
        id: "f4",
        q: "Do you work with clients outside Jaipur?",
        a: "Yes. We're based in Jaipur and work with clients across India and abroad over calls and WhatsApp.",
        keywords: ["outside", "location", "where", "jaipur", "remote", "india", "office"],
      },
      {
        id: "f5",
        q: "Can you redesign my existing website?",
        a: "Yes. We can redesign it, speed it up and improve SEO while keeping your content and rankings safe.",
        keywords: ["redesign", "existing", "old", "revamp", "improve", "slow"],
      },
    ],
  },
};

const serviceBlank = { slug: "", seoTitle: "", seoDescription: "", body: "", features: [] as string[], faqs: "" };

// Web address of a service page: /services/<slug>
// Normalised like productSlug, so "/services/Web Design" and "Web Design" both become "web-design".
export const serviceSlug = (s: Pick<Service, "slug" | "title" | "id">) =>
  String(s.slug || s.title || s.id || "")
    .toLowerCase()
    .trim()
    .replace(/^\/?services\//, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "") || s.id;

// Merges saved content over a base, section by section, so fields added later still get values.

// Old built-in SEO text (Jaipur-only). If a saved site still has it unchanged, it is
// upgraded to the new all-India text; anything the admin wrote themselves is kept.
const OLD_SEO_DEFAULTS: Partial<Record<"metaTitle" | "metaDescription" | "heading" | "text", string>> & { areas: string[] } = {
  metaTitle: "Website Development Company in Jaipur | Spinex IT Solutions",
  metaDescription: "Spinex IT Solutions is a website development company in Jaipur. We build fast business websites and Shopify or WooCommerce stores, and handle SEO, social media, ads and video. Get a free quote.",
  heading: "Website development company in Jaipur",
  text: "Spinex IT Solutions is a Jaipur-based website development and digital marketing company. We design and build business websites, online stores and landing pages that load fast, work well on mobile and are ready for Google from day one.\n\nFor shops and brands that want to sell online, we set up Shopify and WooCommerce stores with payment gateways, cash on delivery and inventory. Once your site is live, our team can handle SEO, Google Business Profile, Meta and Google ads, social media management, reels and graphic design, so your brand looks the same everywhere.\n\nWe work with local businesses, clinics, coaching institutes, creators, e-commerce brands and startups in Jaipur, across Rajasthan and all over India. Every project starts with a free call and a clear written quote.",
  areas: ["Malviya Nagar", "Vaishali Nagar", "C-Scheme", "Mansarovar", "Raja Park", "Jagatpura", "Tonk Road", "Sitapura", "Sodala", "Bani Park", "Pratap Nagar", "Jhotwara"],
};

// Sample projects shipped with the first version. Untouched copies are removed
// automatically so only real projects added in the admin panel are shown.
const SAMPLE_PROJECTS: Record<string, string> = { p1: "Handloom brand online store", p2: "Clinic booking website", p3: "Café launch campaign", p4: "Coaching institute lead funnel", p5: "Real estate walkthrough films", p6: "Startup corporate site" };

// The first E-commerce service (store building). Fields a saved site still has unchanged
// are upgraded to E-commerce management; anything edited in the admin panel is kept.
const OLD_ECOMMERCE: Partial<Service> = {
  title: "E-commerce",
  short: "Shopify and WooCommerce stores built to convert.",
  description:
  "Online stores on Shopify or WooCommerce with smooth checkout, payment gateways, inventory and shipping set up properly. Designed so customers find, trust and buy.",
  tags: ["Shopify", "WooCommerce", "Payment gateways"],
  slug: "ecommerce-website-development",
  seoTitle: "E-commerce Website Development in Jaipur | Shopify & WooCommerce",
  seoDescription: "Shopify and WooCommerce online stores in Jaipur with payment gateway, COD and inventory set up. Start selling online with Spinex IT Solutions.",
  features: ["Shopify or WooCommerce store", "Razorpay, UPI and cash on delivery", "Product, stock and order management", "Shipping and delivery setup", "Fast mobile checkout", "Training to run your store"],
  body: "Selling online needs more than a nice-looking shop. Customers must find products quickly, trust the store and pay without friction. We build online stores that do all three.\n\n## What's included\n\n- Store setup on Shopify or WooCommerce\n- Product pages, categories and filters\n- Payment gateway, UPI and cash on delivery\n- Shipping rates, order emails and invoices\n\n## Built to sell\n\nWe design the store around how your customers shop on their phones: clear photos, simple checkout and fast pages. Once you go live, we can run ads and social media to bring buyers to your store.",
  faqs: "Shopify or WooCommerce, which is better?\nShopify is simpler to run and has monthly fees. WooCommerce has no platform fee and more control. We help you choose based on your products and budget.\n\nCan you add cash on delivery?\nYes. We set up COD along with Razorpay, UPI and cards.\n\nHow long does an online store take?\nUsually 2 to 4 weeks, depending on the number of products and integrations.",
};

export const LATER_SERVICES = ["ondemand", "promotion", "ai", "saas"];

export function mergeContent(base: SiteContent, saved: Partial<SiteContent>): SiteContent {
  const out = { ...base } as Record<string, unknown>;
  // Upgrades of old built-in values run only for data saved before contentVersion 2, so a value
  // the admin later sets on purpose (even one equal to an old default) is never overwritten again.
  const legacy = !(Number(saved?.contentVersion) >= 2);
  // Version 3: the company number changed (Dec 2026). Every place it was saved in moves to the new one, once.
  if (saved && !(Number(saved.contentVersion) >= 3)) saved = JSON.parse(JSON.stringify(saved).replace(/95092([ -]?)11852/g, "99503$194696")) as Partial<SiteContent>;
  for (const key of Object.keys(base) as (keyof SiteContent)[]) {
    const value = saved?.[key];
    if (value === undefined || value === null) continue;
    const b = base[key];
    out[key] = Array.isArray(b) || typeof b !== "object" ? value : { ...b, ...(value as object) };
  }
  // Services saved before detail pages existed get the default detail text for the same id.
  out.services = (out.services as Service[]).map((sv) => ({ ...serviceBlank, ...(base.services.find((d) => d.id === sv.id) ?? {}), ...sv }));
  // Upgrade untouched old SEO defaults.
  const seo = { ...(out.seo as SiteContent["seo"]) };
  if (legacy) {
    for (const k of ["metaTitle", "metaDescription", "heading", "text"] as const) {
      if (seo[k] === OLD_SEO_DEFAULTS[k]) seo[k] = base.seo[k];
    }
    if (seo.text === "Spinex IT Solutions is an IT and digital marketing company based in Jaipur, Rajasthan. We work with businesses all over India, from local shops and clinics to growing D2C brands and startups, and handle everything they need to grow online under one roof.\n\nWe design and build business websites, Shopify and WooCommerce stores, and on-demand apps for booking, delivery and services, complete with customer app, partner app and admin panel. Everything we build is fast, works well on mobile and is ready for Google from day one.\n\nOnce you are live, our team takes care of growth: SEO, Google Business Profile, Google and Meta ads, social media management, reels and video editing, graphic design, and brand promotion with influencers and launch campaigns.\n\nClients outside Jaipur work with us online through video calls, WhatsApp updates and shared progress links, and get the same team and the same quality. Every project starts with a free call and a clear written quote.") seo.text = base.seo.text;
    if (Array.isArray(seo.areas) && seo.areas.join("|") === OLD_SEO_DEFAULTS.areas.join("|")) seo.areas = base.seo.areas;
  }
  out.seo = seo;
  // Stock photos on page banners were replaced by our own banner images; saved copies of the old photos move to the new ones.
  const OLD_BANNERS: Partial<Record<keyof SiteContent["banners"], string>> = {
    services: "/images/stock/photo-1531297484001-80022131f5a1.jpg",
    about: "/images/stock/photo-1556761175-5973dc0f32e7.jpg",
    work: "/images/stock/photo-1519389950473-47ba0277781c.jpg",
    contact: "/images/stock/photo-1497366216548-37526070297c.jpg",
    internship: "/images/stock/photo-1522071820081-009f0129c71c.jpg",
  };
  const savedBanners = { ...(out.banners as SiteContent["banners"]) };
  for (const [k, oldSrc] of Object.entries(OLD_BANNERS) as [keyof SiteContent["banners"], string][]) {
    if (savedBanners[k] === oldSrc) savedBanners[k] = base.banners[k];
  }
  out.banners = savedBanners;
  // The "Who we work with" cards are now a grid, so the old "keep scrolling" line no longer fits.
  const secs = out.sections as SiteContent["sections"];
  if (secs?.industries?.intro === "Different businesses need different things. Keep scrolling to see what we build for each.") out.sections = { ...secs, industries: { ...secs.industries, intro: base.sections.industries.intro } };
  out.projects = (out.projects as Project[]).filter((pr) => SAMPLE_PROJECTS[pr.id] !== pr.title);
  // Placeholder numbers from the first version are swapped for honest defaults;
  // stats the admin has edited are kept as they are.
  const OLD_STATS: Record<string, string> = { "100+": "Projects delivered", "98%": "Client satisfaction", "24/7": "Support", "250%": "Avg. visibility lift" };
  if (legacy) out.stats = (out.stats as SiteContent["stats"]).map((st, i) => (OLD_STATS[st.value] === st.label ? base.stats[i] ?? st : st));
  out.chatbot = {
    ...(out.chatbot as SiteContent["chatbot"]),
    faqs: (out.chatbot as SiteContent["chatbot"]).faqs.map((f) =>
      f.a === "Yes. We offer 24/7 support and maintenance plans for updates, backups and security." || f.a === CHAT_TIME_OLD
        ? { ...f, a: base.chatbot.faqs.find((x) => x.id === f.id)?.a ?? f.a }
        : f,
    ),
  };
  // Logo used to load from the old website; it now ships with this site.
  // Only old links are swapped: an empty value means the admin cleared it on purpose.
  const brand = out.brand as SiteContent["brand"];
  if (brand.logo && /spinexwebsolutions\.in\/img\/d\.png/i.test(brand.logo)) out.brand = { ...brand, logo: base.brand.logo };
  // Old stock photo as the blog banner → the designed blog banner (only when it was never changed).
  const bn = out.banners as SiteContent["banners"];
  if (bn.blog === "/images/stock/photo-1504384308090-c894fdcc538d.jpg") out.banners = { ...bn, blog: base.banners.blog };
  // Old LinkedIn page saved in the admin panel → new company page.
  const ct = out.contact as SiteContent["contact"];
  if (ct.linkedin && /linkedin\.com\/company\/spinex-web-solutions/i.test(ct.linkedin)) out.contact = { ...ct, linkedin: base.contact.linkedin };
  // Old YouTube channel link → new channel.
  const yt = out.contact as SiteContent["contact"];
  if (yt.youtube && /youtube\.com\/@SpiNexITSolutions\/?$/.test(yt.youtube)) out.contact = { ...yt, youtube: base.contact.youtube };
  // Old Instagram handle → new account.
  const ig = out.contact as SiteContent["contact"];
  if (ig.instagram && /instagram\.com\/spinex\.websolutions\/?$/i.test(ig.instagram)) out.contact = { ...ig, instagram: base.contact.instagram };
  // Old company email saved in the admin panel → new one.
  const contact = out.contact as SiteContent["contact"];
  if (contact.email?.trim().toLowerCase() === "info.spinexwebsolutions@gmail.com") out.contact = { ...contact, email: base.contact.email };
  // Old domain in the certificate verify address → the new domain.
  const cert = out.certificate as SiteContent["certificate"];
  if (cert?.verifyUrl && /^(https?:\/\/)?(www\.)?spinexwebsolutions\.in\/verify\/?$/i.test(cert.verifyUrl.trim())) out.certificate = { ...cert, verifyUrl: base.certificate.verifyUrl };
  const hero = out.hero as SiteContent["hero"];
  if (legacy && hero.kicker === "Website development company in Jaipur") out.hero = { ...hero, kicker: base.hero.kicker };
  // Planner timings: keep saved values, add defaults for services that have none yet.
  const pl = out.planner as SiteContent["planner"];
  const savedTimes = (Array.isArray(pl.times) ? pl.times : []).map((t) =>
    legacy && t.id === "ecommerce" && t.min === 14 && t.max === 28 && !t.monthly ? { ...t, min: 0, max: 0, monthly: true } : t,
  );
  out.planner = { ...pl, times: [...savedTimes, ...base.planner.times.filter((t) => !savedTimes.some((x) => x.id === t.id))] };
  out.services = (out.services as Service[]).map((sv) => {
    // Old built-in website timeline in a service's FAQs (only when the whole text is still the old default).
    const fresh0 = base.services.find((d) => d.id === sv.id);
    if (fresh0 && typeof sv.faqs === "string" && fresh0.faqs.includes(WEB_TIME_NEW) && sv.faqs === fresh0.faqs.replace(WEB_TIME_NEW, WEB_TIME_OLD_FAQ)) {
      sv = { ...sv, faqs: fresh0.faqs };
    }
    if (!legacy || sv.id !== "ecommerce") return sv;
    const fresh = base.services.find((d) => d.id === "ecommerce");
    if (!fresh) return sv;
    const next = { ...sv } as Record<string, unknown>;
    for (const [k, v] of Object.entries(OLD_ECOMMERCE)) {
      if (JSON.stringify(next[k]) === JSON.stringify(v)) next[k] = (fresh as Record<string, unknown>)[k];
    }
    return next as Service;
  });
  // Social media's old built-in photo showed another company's logo → a phone with social apps.
  out.services = (out.services as Service[]).map((sv) =>
    sv.image === "/images/stock/photo-1611162617474-5b21e879e113.jpg" ? { ...sv, image: "/images/stock/photo-1512941937669-90a1b58e7e9c.jpg" } : sv,
  );
  // Services added to the defaults later (on-demand, brand promotion) also show up on sites
  // whose service list was already saved in the admin panel.
  if (Array.isArray(saved?.services)) {
    const list = out.services as Service[];
    for (const id of LATER_SERVICES) {
      const d = base.services.find((x) => x.id === id);
      if (d && !list.some((x) => x.id === id) && !(saved.removedServices ?? []).includes(id)) list.push(d);
    }
  }
  // "Services under one roof" shows the real number of services (only when it is a plain number).
  const serviceCount = String((out.services as Service[]).length);
  out.stats = (out.stats as SiteContent["stats"]).map((st) =>
    st && st.label === "Services under one roof" && /^\d+$/.test(String(st.value ?? "").trim()) ? { ...st, value: serviceCount } : st,
  );
  out.contentVersion = CONTENT_VERSION;
  return out as SiteContent;
}

// lib/content.json holds content exported from the admin panel; it overrides the built-in defaults.
export const defaultContent: SiteContent = mergeContent(baseContent, published as Partial<SiteContent>);
