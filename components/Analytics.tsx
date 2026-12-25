"use client";

import Script from "next/script";
import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { useContent } from "./ContentProvider";
import { CONSENT_EVENT, readConsent } from "@/lib/consent";

// Google Analytics 4, Microsoft Clarity, Meta Pixel and Google Tag Manager.
// Each loads only when its ID is set in Admin > Site settings > Analytics and cookies.
// When the cookie banner is on, nothing loads until the visitor presses Accept.
export default function Analytics() {
  const { content } = useContent();
  const needsConsent = !!content.integrations?.cookieBanner;
  const [accepted, setAccepted] = useState(false);
  useEffect(() => {
    if (!needsConsent) return;
    setAccepted(readConsent() === "accepted");
    const onChange = (e: Event) => setAccepted((e as CustomEvent<string>).detail === "accepted");
    window.addEventListener(CONSENT_EVENT, onChange);
    return () => window.removeEventListener(CONSENT_EVENT, onChange);
  }, [needsConsent]);
  const ga = (content.integrations?.gaId || process.env.NEXT_PUBLIC_GA_ID || "").trim();
  const clarity = (content.integrations?.clarityId || process.env.NEXT_PUBLIC_CLARITY_ID || "").trim();
  const pixel = (content.integrations?.metaPixelId || "").trim();
  const gtm = (content.integrations?.gtmId || "").trim();
  const safe = (v: string) => /^[A-Za-z0-9-]+$/.test(v);
  const pixelOn = !!pixel && /^\d{6,20}$/.test(pixel) && (!needsConsent || accepted);

  // Moving between pages doesn't reload the site, so send a Meta Pixel PageView on each route change.
  // The first PageView comes from the pixel's own init script below.
  const pathname = usePathname();
  const lastPath = useRef<string | null>(null);
  useEffect(() => {
    if (!pixelOn) return;
    if (lastPath.current === null) { lastPath.current = pathname; return; }
    if (lastPath.current === pathname) return;
    lastPath.current = pathname;
    (window as unknown as { fbq?: (...a: unknown[]) => void }).fbq?.("track", "PageView");
  }, [pathname, pixelOn]);

  if (needsConsent && !accepted) return null;
  return (
    <>
      {ga && safe(ga) && (
        <>
          <Script src={`https://www.googletagmanager.com/gtag/js?id=${ga}`} strategy="afterInteractive" />
          <Script id="ga4" strategy="afterInteractive">
            {`window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}window.gtag=gtag;gtag('js',new Date());gtag('config','${ga}');`}
          </Script>
        </>
      )}
      {/* The tag's id must not be "clarity": browsers expose elements by id as window.clarity, which hid the real function. */}
      {clarity && safe(clarity) && (
        <Script id="ms-clarity" strategy="afterInteractive">
          {`(function(c,l,a,r,i,t,y){c[a]=c[a]||function(){(c[a].q=c[a].q||[]).push(arguments)};t=l.createElement(r);t.async=1;t.src="https://www.clarity.ms/tag/"+i;y=l.getElementsByTagName(r)[0];y.parentNode.insertBefore(t,y);})(window,document,"clarity","script","${clarity}");`}
        </Script>
      )}
      {pixel && /^\d{6,20}$/.test(pixel) && (
        <Script id="meta-pixel" strategy="afterInteractive">
          {`!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');fbq('init','${pixel}');fbq('track','PageView');`}
        </Script>
      )}
      {gtm && /^GTM-[A-Z0-9]+$/.test(gtm) && (
        <Script id="gtm" strategy="afterInteractive">
          {`(function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';j.async=true;j.src='https://www.googletagmanager.com/gtm.js?id='+i+dl;f.parentNode.insertBefore(j,f);})(window,document,'script','dataLayer','${gtm}');`}
        </Script>
      )}
    </>
  );
}
