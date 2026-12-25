// Server only: coupons in the "coupons" collection (the code is the id).
import { getDb } from "./db";
import { todayIST } from "./billing";
import { cleanCode, couponState, type Coupon } from "./coupons";

type CouponDoc = Omit<Coupon, "code"> & { _id: string };
export const couponsCol = async () => (await getDb()).collection<CouponDoc>("coupons");
export const toCoupon = ({ _id, ...rest }: CouponDoc): Coupon => ({ ...rest, code: _id });

export async function findCoupon(code: unknown) {
  const c = cleanCode(code);
  const doc = c ? await (await couponsCol()).findOne({ _id: c }) : null;
  return doc ? toCoupon(doc) : null;
}

// Is there any coupon a visitor could use on this product? Decides whether "Have a coupon?" shows.
export async function hasCoupon(productId: string) {
  const today = todayIST();
  const list = await (await couponsCol()).find({ active: true }).limit(200).toArray();
  // One that starts later counts too, so the box is there on its first day without rebuilding the page.
  return list.map(toCoupon).some((c) => ["on", "soon"].includes(couponState(c, today)) && (!c.products.length || c.products.includes(productId)));
}

export const countCouponUse = async (code: string, off: number) => (await couponsCol()).updateOne({ _id: code }, { $inc: { used: 1, given: off } });
