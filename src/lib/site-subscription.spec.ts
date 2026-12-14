import { describe, expect, it, vi } from "vitest";
import Stripe from "stripe";
import { cancelSiteSubscription } from "./site-subscription";
import type { StoredSitePlan } from "./billing";

const plan = (overrides: Partial<StoredSitePlan> = {}): StoredSitePlan => ({
  tier: "basic",
  billing_status: "active",
  stripe_subscription_id: "sub_1",
  ...overrides,
});

describe("cancelSiteSubscription", () => {
  it("päättää voimassa olevan tilauksen", async () => {
    const cancel = vi.fn().mockResolvedValue({});
    await cancelSiteSubscription("site", async () => plan(), cancel);
    expect(cancel).toHaveBeenCalledWith("sub_1");
  });

  it.each([null, plan({ billing_status: "canceled" }), plan({ billing_status: "comped", stripe_subscription_id: null })])(
    "ei kutsu Stripeä ilman laskutettavaa tilausta",
    async (stored) => {
      const cancel = vi.fn();
      await cancelSiteSubscription("site", async () => stored, cancel);
      expect(cancel).not.toHaveBeenCalled();
    },
  );

  it("jo poistunut tilaus ei estä sivuston poistoa, muu virhe estää", async () => {
    const gone = new Stripe.errors.StripeInvalidRequestError({
      type: "invalid_request_error",
      code: "resource_missing",
      message: "No such subscription",
    });
    await expect(cancelSiteSubscription("site", async () => plan(), vi.fn().mockRejectedValue(gone))).resolves.toBeUndefined();
    await expect(
      cancelSiteSubscription("site", async () => plan(), vi.fn().mockRejectedValue(new Error("verkko"))),
    ).rejects.toThrow("verkko");
  });
});
