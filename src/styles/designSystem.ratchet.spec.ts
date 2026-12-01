import { describe, it, expect } from "vitest";
import {
  METRICS,
  analyzeDesignSystem,
  readBaseline,
} from "@rascal/theme/check";

/**
 * Tyylikirjaston vahti (RAS-1623). Laskee Rascalin oman UI:n rikkomukset
 * (hex-värit, Tailwindin sävynumerot, text-[Npx], raa'at <button>-elementit,
 * style={{…}}, liukuvärit, lasi). Luvut saavat vain laskea.
 *
 * Asiakassivujen renderöinti on rajattu pois, koska se käyttää asiakkaan
 * omia värejä. Rajaukset pidettävä samoina kuin package.jsonin
 * check:design-skriptissä.
 *
 * Kun siistit koodia, aja `npm run check:design -- --update` ja commitoi
 * design-system-baseline.json samassa commitissa.
 */
const OPTIONS = {
  src: ["app", "src"],
  exclude: [
    "app/components/ui",
    "app/components/blocks",
    "app/components/renderer",
    "app/components/site",
    "app/components/overlay",
    "app/components/analytics",
    "app/sites",
    "app/home",
  ],
};

describe("tyylikirjaston vahti", () => {
  const { totals } = analyzeDesignSystem(OPTIONS);
  const baseline = readBaseline(OPTIONS);

  it.each(METRICS)("%s ei kasva", (metric) => {
    expect(totals[metric]).toBeLessThanOrEqual(baseline[metric]);
  });

  it("baseline on ajan tasalla (aja check:design -- --update)", () => {
    expect(totals).toEqual(baseline);
  });
});
