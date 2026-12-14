/**
 * Kävijän evästesuostumus asiakkaan sivustolla. Sama avain luetaan myös
 * public/overlay/o.js:ssä, joten muuta molemmat yhdessä.
 */
export const CONSENT_KEY = "rp_consent";
export const CONSENT_EVENT = "rp:consent";

export type Consent = "granted" | "denied";
/** pending = selain ei ole vielä kertonut (palvelinrenderöinti). */
export type ConsentState = Consent | "unset" | "pending";

const TRACKING_COOKIE = /^(_ga|_gid|_gat|_gcl|_fbp|_fbc|rp_overlay_)/;

export function parseConsent(raw: string | null): Consent | "unset" {
  return raw === "granted" || raw === "denied" ? raw : "unset";
}

export function isTrackingCookie(name: string): boolean {
  return TRACKING_COOKIE.test(name);
}

/** Domainit, joille seurantaeväste on voitu asettaa: oma host ja sen ylätasot. */
export function cookieDomains(hostname: string): string[] {
  const parts = hostname.split(".");
  return parts.slice(0, -1).map((_, i) => parts.slice(i).join("."));
}
