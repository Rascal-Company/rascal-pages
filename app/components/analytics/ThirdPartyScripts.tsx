"use client";

import Script from "next/script";
import { usePathname, useSearchParams } from "next/navigation";
import { useEffect } from "react";
import ConsentBanner, { useConsent } from "./ConsentBanner";

type TrackingIds = {
  gtmId?: string;
  ga4Id?: string;
  metaPixelId?: string;
};

type ThirdPartyScriptsProps = TrackingIds & {
  /** Sivulla on overlay, joka tallentaa kävijätunnisteen suostumuksella. */
  hasOverlay?: boolean;
  privacyUrl?: string | null;
};

declare global {
  interface Window {
    fbq?: (...args: unknown[]) => void;
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
  }
}

/**
 * Asiakkaan seurantaskriptit. Ne ladataan vasta, kun kävijä on hyväksynyt
 * evästeet (RAS-1800). Ilman seurantaa tai overlayta palkkia ei näytetä.
 */
export default function ThirdPartyScripts({ hasOverlay, privacyUrl, ...ids }: ThirdPartyScriptsProps) {
  const consent = useConsent();
  const hasTracking = Boolean(ids.gtmId || ids.ga4Id || ids.metaPixelId);
  if (!hasTracking && !hasOverlay) return null;

  return (
    <>
      {hasTracking && consent === "granted" && <TrackingScripts {...ids} />}
      <ConsentBanner privacyUrl={privacyUrl} />
    </>
  );
}

function TrackingScripts({ gtmId, ga4Id, metaPixelId }: TrackingIds) {
  const pathname = usePathname();
  const searchParams = useSearchParams();

  // GTM PageView seuranta kun reitti muuttuu (SPA-navigointi)
  useEffect(() => {
    if (gtmId && typeof window !== "undefined" && window.dataLayer) {
      const url =
        pathname +
        (searchParams?.toString() ? `?${searchParams.toString()}` : "");
      window.dataLayer.push({
        event: "pageview",
        page: url,
      });
    }
  }, [pathname, searchParams, gtmId]);

  // GA4 PageView seuranta kun reitti muuttuu (SPA-navigointi)
  useEffect(() => {
    if (ga4Id && typeof window !== "undefined" && window.gtag) {
      const url =
        pathname +
        (searchParams?.toString() ? `?${searchParams.toString()}` : "");
      window.gtag("event", "page_view", {
        page_path: url,
      });
    }
  }, [pathname, searchParams, ga4Id]);

  // Meta Pixel PageView seuranta kun reitti muuttuu (SPA-navigointi)
  useEffect(() => {
    if (metaPixelId && typeof window !== "undefined" && window.fbq) {
      window.fbq("track", "PageView");
    }
  }, [pathname, searchParams, metaPixelId]);

  return (
    <>
      {/* Google Tag Manager */}
      {gtmId && (
        <>
          <Script
            id="gtm-script"
            strategy="afterInteractive"
            dangerouslySetInnerHTML={{
              __html: `
                (function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':
                new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],
                j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';j.async=true;j.src=
                'https://www.googletagmanager.com/gtm.js?id='+i+dl;f.parentNode.insertBefore(j,f);
                })(window,document,'script','dataLayer','${gtmId}');
              `,
            }}
          />
        </>
      )}

      {/* Google Analytics 4 */}
      {ga4Id && (
        <>
          <Script
            src={`https://www.googletagmanager.com/gtag/js?id=${ga4Id}`}
            strategy="afterInteractive"
          />
          <Script
            id="ga4-script"
            strategy="afterInteractive"
            dangerouslySetInnerHTML={{
              __html: `
                window.dataLayer = window.dataLayer || [];
                function gtag(){dataLayer.push(arguments);}
                gtag('js', new Date());
                gtag('config', '${ga4Id}', {
                  page_path: window.location.pathname,
                });
              `,
            }}
          />
        </>
      )}

      {/* Meta Pixel */}
      {metaPixelId && (
        <>
          <Script
            id="meta-pixel-script"
            strategy="afterInteractive"
            dangerouslySetInnerHTML={{
              __html: `
                !function(f,b,e,v,n,t,s)
                {if(f.fbq)return;n=f.fbq=function(){n.callMethod?
                n.callMethod.apply(n,arguments):n.queue.push(arguments)};
                if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';
                n.queue=[];t=b.createElement(e);t.async=!0;
                t.src=v;s=b.getElementsByTagName(e)[0];
                s.parentNode.insertBefore(t,s)}(window, document,'script',
                'https://connect.facebook.net/en_US/fbevents.js');
                fbq('init', '${metaPixelId}');
                fbq('track', 'PageView');
              `,
            }}
          />
        </>
      )}
    </>
  );
}
