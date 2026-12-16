import { PAST_DUE_GRACE_DAYS, type SiteBillingStatus, type SitePlanTier } from "@/src/lib/entitlements";

/**
 * Stripe-tilauksen tilan muunto site_plans-riviksi (RAS-1170). Puhdas, jotta
 * webhookin logiikka on testattavissa ilman Stripeä.
 */

export type BillingInterval = "month" | "year";

/** Stripen subscription.status → oma laskutustila. */
export function billingStatusFromStripe(status: string): SiteBillingStatus {
  switch (status) {
    case "active":
    case "trialing":
      return "active";
    case "past_due":
    case "unpaid":
      return "past_due";
    case "canceled":
    case "incomplete_expired":
    case "paused":
      return "canceled";
    default:
      // incomplete: ensimmäinen maksu kesken, ei vielä julkaistavissa.
      return "none";
  }
}

export type SitePlanBillingUpdate = {
  tier: "basic";
  billing_status: SiteBillingStatus;
  stripe_customer_id: string | null;
  stripe_subscription_id: string;
  current_period_end: string | null;
  past_due_since: string | null;
  billing_interval: BillingInterval | null;
  cancel_at: string | null;
  has_discount: boolean;
  updated_at: string;
};

function isoFromUnix(seconds: number | null): string | null {
  return seconds ? new Date(seconds * 1000).toISOString() : null;
}

/**
 * Uusi site_plans-tila tilauksesta. `past_due_since` säilyy ensimmäisestä
 * epäonnistuneesta maksusta, jotta 7 päivän armonaika ei ala alusta joka
 * uudelleenyrityksellä.
 */
export function sitePlanFromSubscription(input: {
  status: string;
  subscriptionId: string;
  customerId: string | null;
  currentPeriodEnd: number | null;
  previousPastDueSince: string | null;
  interval: BillingInterval | null;
  cancelAt: number | null;
  hasDiscount: boolean;
  now: Date;
}): SitePlanBillingUpdate {
  const billingStatus = billingStatusFromStripe(input.status);
  return {
    tier: "basic",
    billing_status: billingStatus,
    stripe_customer_id: input.customerId,
    stripe_subscription_id: input.subscriptionId,
    current_period_end: isoFromUnix(input.currentPeriodEnd),
    past_due_since:
      billingStatus === "past_due" ? (input.previousPastDueSince ?? input.now.toISOString()) : null,
    billing_interval: input.interval,
    cancel_at: isoFromUnix(input.cancelAt),
    has_discount: input.hasDiscount,
    updated_at: input.now.toISOString(),
  };
}

/** Ostaminen ja laskutusportaali sitovat organisaation rahaa. */
export function canManageBilling(role: string | null): boolean {
  return role === "owner" || role === "admin";
}

export type SitePlanRow = {
  tier: SitePlanTier;
  billing_status: SiteBillingStatus;
  stripe_customer_id: string | null;
  current_period_end: string | null;
  past_due_since: string | null;
  billing_interval: BillingInterval | null;
  cancel_at: string | null;
  has_discount: boolean;
};

/** Asetusten "Tilaus"-osion sisältö. */
export type SitePlanSummary = {
  title: string;
  price: string | null;
  detail: string | null;
  canBuy: boolean;
  canOpenPortal: boolean;
  /** Tilausta hallitsee joku muu kuin katsoja. */
  managedByOthers: boolean;
};

const PRICE_LABEL: Record<BillingInterval, string> = {
  month: "19 €/kk + alv",
  year: "190 €/v + alv",
};

const DAY_MS = 24 * 60 * 60 * 1000;

function formatDate(date: Date): string {
  return date.toLocaleDateString("fi-FI", { timeZone: "Europe/Helsinki" });
}

function planText(row: SitePlanRow | null): { title: string; detail: string | null } {
  if (!row || row.tier === "draft") {
    return { title: "Ei tilausta", detail: "Sivusto on luonnos. Julkaisu vaatii tilauksen." };
  }
  if (row.tier === "rascal") return { title: "Sisältyy Rascal-pakettiin", detail: null };

  switch (row.billing_status) {
    case "comped":
      return { title: "Basic, maksuton", detail: null };
    case "active":
      if (row.cancel_at) {
        return {
          title: "Basic, peruttu",
          detail: `Sivusto näkyy kävijöille ${formatDate(new Date(row.cancel_at))} asti. Sen jälkeen ei laskuteta.`,
        };
      }
      return {
        title: "Basic, voimassa",
        detail: row.current_period_end ? `Uusiutuu ${formatDate(new Date(row.current_period_end))}.` : null,
      };
    case "past_due": {
      const graceEnd = row.past_due_since
        ? new Date(new Date(row.past_due_since).getTime() + PAST_DUE_GRACE_DAYS * DAY_MS)
        : null;
      return {
        title: "Basic, maksu epäonnistui",
        detail: graceEnd
          ? `Sivusto piilotetaan kävijöiltä ${formatDate(graceEnd)}, jos maksu ei onnistu. Tarkista kortti.`
          : "Tarkista kortti.",
      };
    }
    case "canceled":
      return { title: "Basic, tilaus päättynyt", detail: "Sivusto ei näy kävijöille. Uusi tilaus palauttaa sen." };
    default:
      return { title: "Basic, maksu kesken", detail: null };
  }
}

export function sitePlanSummary(row: SitePlanRow | null, role: string | null): SitePlanSummary {
  const manager = canManageBilling(role);
  const hasSubscription = row?.tier === "basic" && isLiveStatus(row.billing_status);
  const isDraft = !row || row.tier === "draft";
  const needsNewSubscription =
    row?.tier === "basic" && (row.billing_status === "canceled" || row.billing_status === "none");
  const listPrice = hasSubscription && row.billing_interval ? PRICE_LABEL[row.billing_interval] : null;

  return {
    ...planText(row),
    price: listPrice && row?.has_discount ? `${listPrice}, josta vähennetään alennuksesi` : listPrice,
    // Rascal-paketin vapaan paikan saa ottaa myös jäsen, joten luonnos on kaikille auki.
    canBuy: isDraft || (needsNewSubscription && manager),
    canOpenPortal: manager && Boolean(row?.stripe_customer_id),
    managedByOthers: !manager && (hasSubscription || needsNewSubscription),
  };
}

export function parseBillingInterval(raw: unknown): BillingInterval | null {
  return raw === "month" || raw === "year" ? raw : null;
}

/** Stripe-hinnan ID env-muuttujasta laskutusvälin mukaan. */
export function stripePriceId(interval: BillingInterval, env: Record<string, string | undefined>): string | null {
  const id = interval === "year" ? env.STRIPE_PRICE_BASIC_YEARLY : env.STRIPE_PRICE_BASIC_MONTHLY;
  return id || null;
}

/** Sivuston nykyinen rivi siltä osin kuin tilauksen synkkaus sitä tarvitsee. */
export type StoredSitePlan = {
  tier: string;
  billing_status: SiteBillingStatus;
  stripe_subscription_id: string | null;
};

function isLiveStatus(status: SiteBillingStatus): boolean {
  return status === "active" || status === "past_due";
}

/** Sivustolla on Stripe-tilaus, jota laskutetaan yhä. */
export function hasLiveSubscription(plan: StoredSitePlan | null): boolean {
  return plan !== null && plan.stripe_subscription_id !== null && isLiveStatus(plan.billing_status);
}

/**
 * Saako tilauksen tila korvata sivuston rivin.
 * - ignore: päättynyt tai keskeneräinen tilaus ei saa piilottaa sivustoa, jolla
 *   on toinen peruste (toinen tilaus, Rascal-paikka tai pysyvä ilmaisuus).
 * - duplicate: sivustolla on jo toinen voimassa oleva tilaus, joten asiakas
 *   maksaa kahdesti. Ihminen päättää hyvityksestä.
 */
export function subscriptionSyncDecision(
  stored: StoredSitePlan | null,
  incoming: { subscriptionId: string; status: string },
): "apply" | "ignore" | "duplicate" {
  const incomingLive = isLiveStatus(billingStatusFromStripe(incoming.status));
  if (!stored) return "apply";
  if (!incomingLive && (stored.tier === "rascal" || stored.billing_status === "comped")) return "ignore";
  if (!stored.stripe_subscription_id || stored.stripe_subscription_id === incoming.subscriptionId) return "apply";
  if (!incomingLive) return "ignore";
  return isLiveStatus(stored.billing_status) ? "duplicate" : "apply";
}
