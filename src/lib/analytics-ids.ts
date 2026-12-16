/**
 * Seurantatunnisteiden muoto (RAS-233). Tunnisteet päätyvät inline-skriptiin,
 * joten vain tunnettu muoto hyväksytään sekä tallennettaessa että renderöitäessä.
 */
export type AnalyticsIds = {
  googleTagManagerId?: string;
  googleAnalyticsId?: string;
  metaPixelId?: string;
};

const FORMATS: Record<keyof AnalyticsIds, { pattern: RegExp; error: string }> = {
  googleTagManagerId: {
    pattern: /^GTM-[A-Z0-9]{3,12}$/,
    error: "Google Tag Manager -tunnisteen muoto on GTM-XXXXXX.",
  },
  googleAnalyticsId: {
    pattern: /^(G|AW)-[A-Z0-9]{4,20}$/,
    error: "Google Analytics -tunnisteen muoto on G-XXXXXXXXXX.",
  },
  metaPixelId: {
    pattern: /^\d{3,20}$/,
    error: "Meta Pixel -tunniste on pelkkiä numeroita.",
  },
};

const KEYS = Object.keys(FORMATS) as (keyof AnalyticsIds)[];

function normalize(key: keyof AnalyticsIds, value: string): string {
  const trimmed = value.trim();
  return key === "metaPixelId" ? trimmed : trimmed.toUpperCase();
}

/** Tallennus: virhe väärästä muodosta, muuten siistityt arvot. Tyhjä arvo poistaa tunnisteen. */
export function parseAnalyticsIds(
  input: AnalyticsIds,
): { ids: AnalyticsIds; error?: undefined } | { ids?: undefined; error: string } {
  const ids: AnalyticsIds = {};
  for (const key of KEYS) {
    if (!(key in input)) continue;
    const raw = input[key];
    if (raw !== undefined && typeof raw !== "string") return { error: FORMATS[key].error };
    const value = normalize(key, raw ?? "");
    if (value && !FORMATS[key].pattern.test(value)) return { error: FORMATS[key].error };
    ids[key] = raw === undefined ? undefined : value;
  }
  return { ids };
}

/** Renderöinti: jättää pois kaiken, mikä ei ole tunnettua muotoa (myös vanhat rivit). */
export function safeAnalyticsIds(settings: Record<string, unknown> | null | undefined): AnalyticsIds {
  const ids: AnalyticsIds = {};
  for (const key of KEYS) {
    const raw = settings?.[key];
    if (typeof raw !== "string") continue;
    const value = normalize(key, raw);
    if (FORMATS[key].pattern.test(value)) ids[key] = value;
  }
  return ids;
}
