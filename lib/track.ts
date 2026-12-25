// Sends a conversion event to Google Analytics (and Clarity tags) when they're set up. Safe to call anytime:
// a blocked or broken tracking script must never stop a form or a payment.
export function track(event: string, params: Record<string, string | number> = {}) {
  if (typeof window === "undefined") return;
  const w = window as unknown as { gtag?: unknown; clarity?: unknown };
  try {
    if (typeof w.gtag === "function") w.gtag("event", event, params);
    if (typeof w.clarity === "function") w.clarity("event", event);
  } catch (e) {
    console.warn("Tracking event not sent:", e);
  }
}
