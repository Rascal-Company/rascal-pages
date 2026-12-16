import { describe, expect, it, vi } from "vitest";
import type Stripe from "stripe";
import { settleEarlierCheckouts, type CheckoutStripe } from "./site-checkout";

const NOW = new Date("2026-12-16T12:00:00.000Z");

type FakeSession = {
  id: string;
  status: Stripe.Checkout.Session.Status;
  client_reference_id: string | null;
  subscription?: string | null;
};

function fakeStripe(sessions: FakeSession[], subscriptionStatus = "active") {
  const list = vi.fn(() =>
    (async function* () {
      yield* sessions.map((s) => ({ mode: "subscription", subscription: null, ...s }));
    })(),
  );
  const expire = vi.fn().mockResolvedValue({});
  const retrieve = vi.fn().mockResolvedValue({ status: subscriptionStatus });
  const stripe = { checkout: { sessions: { list, expire } }, subscriptions: { retrieve } };
  return { stripe: stripe as unknown as CheckoutStripe, list, expire, retrieve };
}

describe("settleEarlierCheckouts", () => {
  it("sulkee vain saman sivuston avoimet maksusivut", async () => {
    const { stripe, expire } = fakeStripe([
      { id: "cs_1", status: "open", client_reference_id: "site_a" },
      { id: "cs_2", status: "open", client_reference_id: "site_b" },
      { id: "cs_3", status: "expired", client_reference_id: "site_a" },
      { id: "cs_4", status: "open", client_reference_id: null },
    ]);
    await expect(settleEarlierCheckouts(stripe, "site_a", NOW)).resolves.toBe("clear");
    expect(expire.mock.calls).toEqual([["cs_1"]]);
  });

  it("hakee myös juuri vuorokauden ikäiset maksusivut", async () => {
    const { stripe, list } = fakeStripe([]);
    await settleEarlierCheckouts(stripe, "site_a", NOW);
    const gte = (list.mock.calls as unknown as [{ created: { gte: number } }][])[0][0].created.gte;
    expect(gte).toBeLessThan(NOW.getTime() / 1000 - 24 * 60 * 60);
  });

  it.each(["active", "past_due"])("maksettu mutta vielä synkkaamaton tilaus (%s) estää uuden oston", async (status) => {
    const { stripe, retrieve } = fakeStripe(
      [{ id: "cs_1", status: "complete", client_reference_id: "site_a", subscription: "sub_1" }],
      status,
    );
    await expect(settleEarlierCheckouts(stripe, "site_a", NOW)).resolves.toBe("already_paid");
    expect(retrieve).toHaveBeenCalledWith("sub_1");
  });

  it("samana päivänä peruttu tilaus ei estä uutta ostoa", async () => {
    const { stripe } = fakeStripe(
      [{ id: "cs_1", status: "complete", client_reference_id: "site_a", subscription: "sub_1" }],
      "canceled",
    );
    await expect(settleEarlierCheckouts(stripe, "site_a", NOW)).resolves.toBe("clear");
  });

  it("epäonnistunut sulkeminen keskeyttää, jottei toista maksusivua avata", async () => {
    const { stripe, expire } = fakeStripe([{ id: "cs_1", status: "open", client_reference_id: "site_a" }]);
    expire.mockRejectedValue(new Error("juuri maksettu"));
    await expect(settleEarlierCheckouts(stripe, "site_a", NOW)).rejects.toThrow("juuri maksettu");
  });
});
