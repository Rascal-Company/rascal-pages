import { describe, expect, it } from "vitest";
import {
  billingStatusFromStripe,
  hasLiveSubscription,
  subscriptionSyncDecision,
  type StoredSitePlan,
  canManageBilling,
  type SitePlanRow,
  sitePlanSummary,
  parseBillingInterval,
  sitePlanFromSubscription,
  stripePriceId,
} from "./billing";

const NOW = new Date("2026-11-10T12:00:00Z");

describe("billingStatusFromStripe", () => {
  it.each([
    ["active", "active"],
    ["trialing", "active"],
    ["past_due", "past_due"],
    ["unpaid", "past_due"],
    ["canceled", "canceled"],
    ["incomplete_expired", "canceled"],
    ["paused", "canceled"],
    ["incomplete", "none"],
    ["jotain_uutta", "none"],
  ])("%s → %s", (stripe, expected) => {
    expect(billingStatusFromStripe(stripe)).toBe(expected);
  });
});

describe("sitePlanFromSubscription", () => {
  const base = {
    subscriptionId: "sub_1",
    customerId: "cus_1",
    currentPeriodEnd: 1_800_000_000,
    previousPastDueSince: null,
    interval: "month" as const,
    cancelAt: null,
    hasDiscount: false,
    now: NOW,
  };

  it("aktiivinen tilaus: basic, jakson loppu ISO-aikana, ei past_due-aikaa", () => {
    expect(sitePlanFromSubscription({ ...base, status: "active" })).toEqual({
      tier: "basic",
      billing_status: "active",
      stripe_customer_id: "cus_1",
      stripe_subscription_id: "sub_1",
      current_period_end: new Date(1_800_000_000 * 1000).toISOString(),
      past_due_since: null,
      billing_interval: "month",
      cancel_at: null,
      has_discount: false,
      updated_at: NOW.toISOString(),
    });
  });

  it("ensimmäinen epäonnistunut maksu aloittaa armonajan nyt", () => {
    expect(sitePlanFromSubscription({ ...base, status: "past_due" }).past_due_since).toBe(NOW.toISOString());
  });

  it("uudelleenyritys ei nollaa armonaikaa", () => {
    const since = "2026-11-05T08:00:00.000Z";
    expect(
      sitePlanFromSubscription({ ...base, status: "past_due", previousPastDueSince: since }).past_due_since,
    ).toBe(since);
  });

  it("maksun onnistuminen tyhjentää armonajan", () => {
    expect(
      sitePlanFromSubscription({ ...base, status: "active", previousPastDueSince: "2026-11-05T08:00:00.000Z" })
        .past_due_since,
    ).toBeNull();
  });

  it("peruutus, vuosiväli ja alennus tallentuvat", () => {
    expect(
      sitePlanFromSubscription({ ...base, status: "active", interval: "year", cancelAt: 1_800_000_000, hasDiscount: true }),
    ).toMatchObject({
      billing_interval: "year",
      cancel_at: new Date(1_800_000_000 * 1000).toISOString(),
      has_discount: true,
    });
  });

  it("puuttuva jakson loppu → null", () => {
    expect(sitePlanFromSubscription({ ...base, status: "active", currentPeriodEnd: null }).current_period_end).toBeNull();
  });
});

describe("parseBillingInterval", () => {
  it("hyväksyy month ja year", () => {
    expect(parseBillingInterval("month")).toBe("month");
    expect(parseBillingInterval("year")).toBe("year");
  });

  it.each([undefined, "", "week", 1])("hylkää %j", (raw) => {
    expect(parseBillingInterval(raw)).toBeNull();
  });
});

describe("stripePriceId", () => {
  const env = { STRIPE_PRICE_BASIC_MONTHLY: "price_m", STRIPE_PRICE_BASIC_YEARLY: "price_y" };

  it("valitsee hinnan laskutusvälin mukaan", () => {
    expect(stripePriceId("month", env)).toBe("price_m");
    expect(stripePriceId("year", env)).toBe("price_y");
  });

  it("null jos hintaa ei ole asetettu", () => {
    expect(stripePriceId("year", {})).toBeNull();
  });
});

describe("sitePlanSummary", () => {
  const row = (overrides: Partial<SitePlanRow> = {}): SitePlanRow => ({
    tier: "basic",
    billing_status: "active",
    stripe_customer_id: "cus_1",
    current_period_end: "2027-01-16T10:00:00Z",
    past_due_since: null,
    billing_interval: "month",
    cancel_at: null,
    has_discount: false,
    ...overrides,
  });

  it("voimassa oleva tilaus: hinta, uusiutuminen ja portaali", () => {
    expect(sitePlanSummary(row(), "owner")).toEqual({
      title: "Basic, voimassa",
      price: "19 €/kk + alv",
      detail: "Uusiutuu 16.1.2027.",
      canBuy: false,
      canOpenPortal: true,
      managedByOthers: false,
    });
  });

  it("vuositilaus ja alennus näkyvät hinnassa", () => {
    expect(sitePlanSummary(row({ billing_interval: "year" }), "owner").price).toBe("190 €/v + alv");
    expect(sitePlanSummary(row({ has_discount: true }), "owner").price).toContain("alennuksesi");
  });

  it("peruttu tilaus kertoo, mihin asti sivusto näkyy", () => {
    const summary = sitePlanSummary(row({ cancel_at: "2027-01-16T10:00:00Z" }), "admin");
    expect(summary.title).toBe("Basic, peruttu");
    expect(summary.detail).toContain("16.1.2027 asti");
    expect(summary.canOpenPortal).toBe(true);
  });

  it("maksuhäiriö kertoo armonajan lopun", () => {
    const summary = sitePlanSummary(row({ billing_status: "past_due", past_due_since: "2027-01-01T10:00:00Z" }), "owner");
    expect(summary.detail).toContain("8.1.2027");
    expect(summary.canBuy).toBe(false);
  });

  it("päättyneen tilauksen voi ostaa uudelleen, eikä vanhaa hintaa näytetä", () => {
    expect(sitePlanSummary(row({ billing_status: "canceled" }), "owner")).toMatchObject({
      price: null,
      canBuy: true,
      canOpenPortal: true,
    });
  });

  it.each([
    ["Rascal-paketti", row({ tier: "rascal", billing_status: "none", stripe_customer_id: null })],
    ["pysyvästi ilmainen", row({ billing_status: "comped", stripe_customer_id: null })],
  ])("%s: ei tarjota ostoa", (_name, plan) => {
    expect(sitePlanSummary(plan, "owner")).toMatchObject({ price: null, canBuy: false, canOpenPortal: false });
  });

  it.each(["active", "past_due", "canceled"] as const)("jäsen ei saa painikkeita tilassa %s", (status) => {
    expect(sitePlanSummary(row({ billing_status: status }), "member")).toMatchObject({
      canBuy: false,
      canOpenPortal: false,
      managedByOthers: true,
    });
  });

  it("puuttuva rivi on luonnos", () => {
    expect(sitePlanSummary(null, "member")).toMatchObject({ title: "Ei tilausta", canBuy: true, canOpenPortal: false });
  });
});

describe("canManageBilling", () => {
  it.each([
    ["owner", true],
    ["admin", true],
    ["member", false],
    ["moderator", false],
    [null, false],
  ])("%s → %s", (role, expected) => {
    expect(canManageBilling(role)).toBe(expected);
  });
});

describe("subscriptionSyncDecision", () => {
  const stored = (overrides: Partial<StoredSitePlan> = {}): StoredSitePlan => ({
    tier: "basic",
    billing_status: "active",
    stripe_subscription_id: "sub_1",
    ...overrides,
  });

  it.each([
    ["ensimmäinen tilaus", null, "sub_1", "active", "apply"],
    ["sama tilaus päättyy", stored(), "sub_1", "canceled", "apply"],
    ["vanhan tilauksen peruutus ei piilota maksettua sivustoa", stored({ stripe_subscription_id: "sub_2" }), "sub_1", "canceled", "ignore"],
    ["kesken jäänyt toinen maksu ei vaikuta", stored(), "sub_2", "incomplete", "ignore"],
    ["toinen voimassa oleva tilaus", stored(), "sub_2", "active", "duplicate"],
    ["uusi tilaus peruutetun tilalle", stored({ billing_status: "canceled" }), "sub_2", "active", "apply"],
    ["Rascal-paikka ei piiloudu", stored({ tier: "rascal", billing_status: "none" }), "sub_1", "canceled", "ignore"],
    ["pysyvästi ilmainen ei piiloudu", stored({ billing_status: "comped", stripe_subscription_id: null }), "sub_1", "incomplete_expired", "ignore"],
  ] as const)("%s", (_name, plan, subscriptionId, status, expected) => {
    expect(subscriptionSyncDecision(plan, { subscriptionId, status })).toBe(expected);
  });

  it("laskutettava tilaus tunnistetaan myös maksuhäiriössä", () => {
    expect(hasLiveSubscription(stored({ billing_status: "past_due" }))).toBe(true);
    expect(hasLiveSubscription(stored({ billing_status: "canceled" }))).toBe(false);
    expect(hasLiveSubscription(stored({ billing_status: "comped", stripe_subscription_id: null }))).toBe(false);
    expect(hasLiveSubscription(null)).toBe(false);
  });
});
