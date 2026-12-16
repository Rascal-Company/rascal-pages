"use client";

import { useSyncExternalStore } from "react";
import {
  CONSENT_EVENT,
  CONSENT_KEY,
  cookieDomains,
  isTrackingCookie,
  parseConsent,
  type Consent,
  type ConsentState,
} from "@/src/lib/consent";

// Jos selain estää localStoragen, valinta on voimassa tämän sivulatauksen ajan.
let memoryConsent: Consent | null = null;

function readConsent(): ConsentState {
  if (memoryConsent) return memoryConsent;
  try {
    return parseConsent(window.localStorage.getItem(CONSENT_KEY));
  } catch {
    return "unset";
  }
}

function subscribe(onChange: () => void): () => void {
  window.addEventListener(CONSENT_EVENT, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(CONSENT_EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}

export function useConsent(): ConsentState {
  return useSyncExternalStore<ConsentState>(subscribe, readConsent, () => "pending");
}

function writeConsent(consent: Consent | null): void {
  memoryConsent = consent;
  try {
    if (consent) window.localStorage.setItem(CONSENT_KEY, consent);
    else window.localStorage.removeItem(CONSENT_KEY);
  } catch {
    // Valinta jää muistiin.
  }
  window.dispatchEvent(new Event(CONSENT_EVENT));
}

function clearTracking(): void {
  const names = document.cookie.split(";").map((c) => c.split("=")[0].trim());
  for (const name of names.filter(isTrackingCookie)) {
    document.cookie = `${name}=; path=/; max-age=0`;
    for (const domain of cookieDomains(window.location.hostname)) {
      document.cookie = `${name}=; path=/; domain=${domain}; max-age=0`;
    }
  }
  try {
    window.localStorage.removeItem("rp_overlay_vid");
  } catch {
    // Ei tallennustilaa, ei poistettavaa.
  }
}

/** Peruutus: poistaa evästeet ja lataa sivun uudelleen, jotta ladatut skriptit pysähtyvät. */
function withdrawConsent(): void {
  clearTracking();
  writeConsent(null);
  window.location.reload();
}

const CHOICE_CLASS =
  "min-h-11 flex-1 rounded-md border border-gray-900 bg-white px-4 py-2 text-sm font-semibold text-gray-900 hover:bg-gray-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gray-900";

export default function ConsentBanner({ privacyUrl }: { privacyUrl?: string | null }) {
  const consent = useConsent();
  if (consent === "pending") return null;

  if (consent !== "unset") {
    return (
      <div className="flex justify-center bg-white py-2">
        <button
          type="button"
          onClick={withdrawConsent}
          className="min-h-11 px-4 text-xs text-gray-600 underline underline-offset-2 hover:text-gray-900"
        >
          Evästeasetukset
        </button>
      </div>
    );
  }

  return (
    <section
      aria-label="Evästeet"
      className="fixed inset-x-3 bottom-3 z-50 mx-auto max-w-xl rounded-xl border border-gray-200 bg-white p-4 text-gray-900 shadow-2xl sm:p-5"
      style={{ marginBottom: "env(safe-area-inset-bottom)" }}
    >
      <p className="text-sm leading-relaxed">
        Käytämme evästeitä sivuston käytön ja mainonnan mittaamiseen sekä sisällön kohdentamiseen. Ne otetaan
        käyttöön vain, jos hyväksyt.{" "}
        {privacyUrl && (
          <a href={privacyUrl} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2">
            Tietosuojaseloste
          </a>
        )}
      </p>
      <div className="mt-4 flex gap-3">
        <button type="button" onClick={() => writeConsent("denied")} className={CHOICE_CLASS}>
          Hylkää
        </button>
        <button type="button" onClick={() => writeConsent("granted")} className={CHOICE_CLASS}>
          Hyväksy
        </button>
      </div>
    </section>
  );
}
