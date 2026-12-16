import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  role: "owner" as string | null,
  billing: null as Record<string, unknown> | null,
  quota: null as { includedSites: number; maxPages: number | null } | null,
  settle: vi.fn(),
  createSession: vi.fn(),
  createPortal: vi.fn(),
  upsert: vi.fn(),
}));

/** Ketjutettava Supabase-kysely, joka palauttaa aina saman tuloksen. */
function query(result: unknown) {
  const chain: Record<string, unknown> = {};
  for (const method of ["select", "eq", "in", "not", "limit"]) chain[method] = () => chain;
  chain.maybeSingle = async () => result;
  chain.then = (resolve: (value: unknown) => unknown) => Promise.resolve(result).then(resolve);
  return chain;
}

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("@/src/utils/supabase/server", () => ({
  createClient: async () => ({
    auth: { getUser: async () => ({ data: { user: { id: "user", email: "a@yritys.fi" } } }) },
    from: () => query({ data: { id: "site" }, error: null }),
  }),
}));
vi.mock("@/src/utils/supabase/admin", () => ({
  createAdminClient: () => ({
    from: (table: string) => ({
      ...query(table === "sites" ? { data: [{ id: "site" }], error: null } : { data: null, count: 0, error: null }),
      upsert: mocks.upsert,
    }),
  }),
}));
vi.mock("@/src/lib/active-org", () => ({
  getActiveOrgMember: async () => ({ org_id: "org", role: mocks.role }),
}));
vi.mock("@/src/lib/site-plan-server", () => ({ loadOrgRascalQuota: async () => mocks.quota }));
vi.mock("@/src/lib/site-subscription", () => ({ loadSiteBilling: async () => mocks.billing }));
vi.mock("@/src/lib/site-checkout", () => ({ settleEarlierCheckouts: mocks.settle }));
vi.mock("@/src/lib/stripe", () => ({
  getStripe: () => ({
    checkout: { sessions: { create: mocks.createSession } },
    billingPortal: { sessions: { create: mocks.createPortal } },
  }),
}));

import { openBillingPortal, startPublishFlow } from "./billing";

const SUBSCRIBED = {
  tier: "basic",
  billing_status: "active",
  stripe_subscription_id: "sub_1",
  stripe_customer_id: "cus_1",
};

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv("STRIPE_PRICE_BASIC_MONTHLY", "price_m");
  mocks.role = "owner";
  mocks.billing = null;
  mocks.quota = null;
  mocks.settle.mockResolvedValue("clear");
  mocks.createSession.mockResolvedValue({ url: "https://checkout.test" });
  mocks.createPortal.mockResolvedValue({ url: "https://portal.test" });
  mocks.upsert.mockResolvedValue({ error: null });
});

describe("startPublishFlow", () => {
  it.each(["owner", "admin"])("%s pääsee maksusivulle", async (role) => {
    mocks.role = role;
    await expect(startPublishFlow("site", "month")).resolves.toEqual({
      status: "checkout",
      url: "https://checkout.test",
    });
  });

  it.each(["member", "moderator", null])("rooli %s ei voi ostaa", async (role) => {
    mocks.role = role;
    const result = await startPublishFlow("site", "month");
    expect(result).toMatchObject({ status: "error", error: expect.stringContaining("ylläpitäjä") });
    expect(mocks.settle).not.toHaveBeenCalled();
    expect(mocks.createSession).not.toHaveBeenCalled();
  });

  it("jäsen saa yhä käyttää Rascal-paketin maksuttoman paikan", async () => {
    mocks.role = "member";
    mocks.quota = { includedSites: 1, maxPages: 25 };
    await expect(startPublishFlow("site", "month")).resolves.toEqual({ status: "activated" });
  });

  it("voimassa oleva tilaus ei avaa uutta maksusivua", async () => {
    mocks.billing = SUBSCRIBED;
    await expect(startPublishFlow("site", "month")).resolves.toEqual({ status: "activated" });
    expect(mocks.createSession).not.toHaveBeenCalled();
  });

  it("jäsen ei pääse portaaliin maksuhäiriön kautta", async () => {
    mocks.role = "member";
    mocks.billing = { ...SUBSCRIBED, billing_status: "past_due" };
    await expect(startPublishFlow("site", "month")).resolves.toMatchObject({ status: "error" });
    expect(mocks.createPortal).not.toHaveBeenCalled();
  });

  it("juuri maksettu tilaus ei avaa toista maksusivua", async () => {
    mocks.settle.mockResolvedValue("already_paid");
    await expect(startPublishFlow("site", "month")).resolves.toMatchObject({
      status: "error",
      error: expect.stringContaining("vastaanotettu"),
    });
    expect(mocks.createSession).not.toHaveBeenCalled();
  });

  it("aiempien maksusivujen tarkistuksen virhe estää uuden avaamisen", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    mocks.settle.mockRejectedValue(new Error("verkko"));
    await expect(startPublishFlow("site", "month")).resolves.toMatchObject({ status: "error" });
    expect(mocks.createSession).not.toHaveBeenCalled();
  });
});

describe("openBillingPortal", () => {
  beforeEach(() => {
    mocks.billing = SUBSCRIBED;
  });

  it("omistaja pääsee portaaliin", async () => {
    await expect(openBillingPortal("site")).resolves.toEqual({ url: "https://portal.test" });
  });

  it("jäsen ei pääse portaaliin", async () => {
    mocks.role = "member";
    await expect(openBillingPortal("site")).resolves.toEqual({ error: expect.stringContaining("ylläpitäjä") });
    expect(mocks.createPortal).not.toHaveBeenCalled();
  });
});
