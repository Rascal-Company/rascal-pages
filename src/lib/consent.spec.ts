import { describe, expect, test } from "vitest";
import { cookieDomains, isTrackingCookie, parseConsent } from "./consent";

describe("consent", () => {
  test("vain tunnettu arvo on valinta", () => {
    expect(parseConsent("granted")).toBe("granted");
    expect(parseConsent("denied")).toBe("denied");
    expect(parseConsent("kyllä")).toBe("unset");
    expect(parseConsent(null)).toBe("unset");
  });

  test("tunnistaa seurantaevästeet mutta ei kirjautumista", () => {
    expect(["_ga", "_ga_ABC", "_fbp", "rp_overlay_vid"].every(isTrackingCookie)).toBe(true);
    expect(isTrackingCookie("sb-project-auth-token")).toBe(false);
  });

  test("evästeen domainit ilman päätettä", () => {
    expect(cookieDomains("www.yritys.fi")).toEqual(["www.yritys.fi", "yritys.fi"]);
  });
});
