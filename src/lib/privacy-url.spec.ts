import { expect, test } from "vitest";
import { parsePrivacyUrl } from "./privacy-url";

test("hyväksyy osoitteen myös ilman https-alkua", () => {
  expect(parsePrivacyUrl(" yritys.fi/tietosuoja ")).toBe("https://yritys.fi/tietosuoja");
  expect(parsePrivacyUrl("https://yritys.fi/tietosuoja")).toBe("https://yritys.fi/tietosuoja");
});

test.each(["javascript:alert(1)", "data:text/html,x", "", "   ", "tietosuoja", null, 5])("hylkää %s", (raw) => {
  expect(parsePrivacyUrl(raw)).toBeNull();
});
