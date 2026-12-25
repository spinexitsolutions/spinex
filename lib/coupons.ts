// Discount coupons for "Buy now" on product pages. Pure code, used by the server and the admin screen.
export type Coupon = {
  code: string; // DIWALI20
  type: "percent" | "flat";
  value: number; // 20 (%) or 500 (₹)
  maxDiscount: number; // ₹ cap for percent coupons, 0 = no cap
  minAmount: number; // only on prices of at least this much, 0 = any
  products: string[]; // product ids, empty = every product
  startsOn: string; // yyyy-mm-dd, "" = now
  endsOn: string; // yyyy-mm-dd (last day it works), "" = never ends
  maxUses: number; // paid orders, 0 = no limit
  used: number;
  given: number; // ₹ of discount given so far
  active: boolean;
  note: string; // only for the team
  createdAt: string;
};

export const cleanCode = (v: unknown) => String(v ?? "").toUpperCase().replace(/[^A-Z0-9_-]/g, "").slice(0, 24);

export type CouponState = "on" | "off" | "soon" | "ended" | "used";
export function couponState(c: Coupon, today: string): CouponState {
  if (!c.active) return "off";
  if (c.maxUses > 0 && c.used >= c.maxUses) return "used";
  if (c.endsOn && c.endsOn < today) return "ended";
  if (c.startsOn && c.startsOn > today) return "soon";
  return "on";
}

// The price after the coupon in whole rupees (at least ₹1, the least Razorpay accepts), or why it can't be used.
export function applyCoupon(c: Coupon, productId: string, amount: number, today: string): { ok: true; amount: number; off: number } | { ok: false; error: string } {
  const state = couponState(c, today);
  if (state === "ended") return { ok: false, error: "This coupon has expired." };
  if (state === "used") return { ok: false, error: "This coupon has been fully used." };
  if (state !== "on") return { ok: false, error: "This coupon isn't valid." };
  if (c.products.length && !c.products.includes(productId)) return { ok: false, error: "This coupon doesn't work for this product." };
  if (c.minAmount > 0 && amount < c.minAmount) return { ok: false, error: `This coupon works on orders of ₹${c.minAmount.toLocaleString("en-IN")} or more.` };
  const raw = c.type === "percent" ? (amount * c.value) / 100 : c.value;
  const capped = c.type === "percent" && c.maxDiscount > 0 ? Math.min(raw, c.maxDiscount) : raw;
  const final = Math.max(1, Math.round(amount - capped));
  const off = Math.round((amount - final) * 100) / 100;
  return off > 0 ? { ok: true, amount: final, off } : { ok: false, error: "This coupon doesn't lower this price." };
}

// What the admin form may save. Returns an error text when something is missing.
export function cleanCoupon(b: Record<string, unknown>): { ok: true; data: Omit<Coupon, "code" | "used" | "given" | "createdAt"> } | { ok: false; error: string } {
  const n = (v: unknown) => { const x = Number(v); return Number.isFinite(x) && x > 0 ? Math.round(x * 100) / 100 : 0; };
  const day = (v: unknown) => (/^\d{4}-\d{2}-\d{2}$/.test(String(v ?? "")) ? String(v) : "");
  const type = b.type === "flat" ? "flat" : "percent";
  const value = n(b.value);
  if (!value) return { ok: false, error: "Enter how much discount the coupon gives." };
  if (type === "percent" && value > 100) return { ok: false, error: "A percentage can't be more than 100." };
  const startsOn = day(b.startsOn), endsOn = day(b.endsOn);
  if (startsOn && endsOn && endsOn < startsOn) return { ok: false, error: "The last day is before the first day." };
  return {
    ok: true,
    data: {
      type, value, maxDiscount: type === "percent" ? n(b.maxDiscount) : 0, minAmount: n(b.minAmount), startsOn, endsOn, maxUses: Math.floor(n(b.maxUses)), active: b.active !== false,
      products: Array.isArray(b.products) ? b.products.map((x) => String(x).slice(0, 80)).filter(Boolean).slice(0, 200) : [], note: String(b.note ?? "").trim().slice(0, 300),
    },
  };
}
