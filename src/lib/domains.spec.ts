import { describe, expect, test } from "vitest";
import { hostToSiteDomain, isSiteDomain } from "./domains";

const ROOT = "rascalpages.fi";

describe(hostToSiteDomain, () => {
  test("extracts the subdomain from a root-domain host", () => {
    expect(hostToSiteDomain("sami.rascalpages.fi", ROOT)).toBe("sami");
  });

  test("strips the port before resolving", () => {
    expect(hostToSiteDomain("sami.localhost:3000", ROOT)).toBe("sami");
  });

  test("returns the full custom domain unchanged", () => {
    expect(hostToSiteDomain("samikiias.fi", ROOT)).toBe("samikiias.fi");
  });

  test("returns the host as-is when it equals the root domain", () => {
    expect(hostToSiteDomain("rascalpages.fi", ROOT)).toBe("rascalpages.fi");
  });
});

describe("isSiteDomain", () => {
  test.each(["sami", "oma-firma", "oma-firma.fi", "xn--mets-koa.fi"])("hyväksyy %s", (value) => {
    expect(isSiteDomain(value)).toBe(true);
  });

  test.each(["foo,custom_domain.not.is.null", "a.eq.b)", "a b", "%2c", "-a", "a..fi", ""])("hylkää %s", (value) => {
    expect(isSiteDomain(value)).toBe(false);
  });
});
