import type Stripe from "stripe";
import { describe, expect, it } from "vitest";
import { subscriptionCancelAt, subscriptionInterval } from "./stripe";

function subscription(fields: Record<string, unknown>, interval = "month"): Stripe.Subscription {
  return {
    cancel_at: null,
    cancel_at_period_end: false,
    items: { data: [{ current_period_end: 200, price: { recurring: { interval } } }] },
    ...fields,
  } as unknown as Stripe.Subscription;
}

describe("subscriptionCancelAt", () => {
  it.each([
    ["uusiutuva", {}, null],
    ["peruttu jakson loppuun", { cancel_at_period_end: true }, 200],
    ["peruttu tiettyyn päivään", { cancel_at: 150 }, 150],
  ])("%s", (_name, fields, expected) => {
    expect(subscriptionCancelAt(subscription(fields))).toBe(expected);
  });
});

describe("subscriptionInterval", () => {
  it("lukee kuukauden ja vuoden, muut ovat null", () => {
    expect(subscriptionInterval(subscription({}, "year"))).toBe("year");
    expect(subscriptionInterval(subscription({}, "week"))).toBeNull();
  });
});
